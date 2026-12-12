import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const amounts = {
  result: { R1: 1000, R2: 0, R6: 500, R11: 500, B7: 1250, B8: 6000, B9: 4000, B10_total: 10500, B14: 125, B15: 625 },
  january: { R1: 0, R6: 6000, R11: -6000, B7: 0, B8: 0, B9: 4825, B10_total: 4700, B14: 125, B15: 0 },
  vat: { '05': 1000, '10': 250, '48': 125, '49': 125 },
}

function exact(actual, expected) {
  for (const [key, value] of Object.entries(expected)) assert.equal(Number(actual[key] ?? 0), value, key)
}

function syntheticPdf(label) {
  const stream = `BT /F1 14 Tf 40 740 Td (${label}) Tj ET\n`
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${stream.length} >>\nstream\n${stream}endstream`]
  let text = '%PDF-1.4\n'
  const offsets = objects.map((object, index) => {
    const offset = text.length
    text += `${index + 1} 0 obj\n${object}\nendobj\n`
    return offset
  })
  const xref = text.length
  return Buffer.from(text + `xref\n0 6\n0000000000 65535 f \n${offsets.map(offset => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n${xref}\n%%EOF\n`)
}

function success(reply, label) {
  if (reply.status < 200 || reply.status >= 300 || reply.data?.success === false) {
    const code = String(reply.data?.code ?? '')
    throw new Error(`${label}: HTTP ${reply.status} ${/^[a-z0-9_]{1,30}$/i.test(code) ? code : ''}`.trim())
  }
  return reply.data
}

export async function runRollover({ request, owners, run, app, deployment, revision, directory, reload }) {
  const receipt = { run, deployment, revision, ownerIds: { A: owners.get('A'), B: owners.get('B') }, checks: {}, journals: {}, amounts }
  const save = () => writeFile(new URL('receipt.json', directory), JSON.stringify(receipt, null, 2))
  const pass = (step, details = true) => {
    receipt.checks[step] = { status: 'PASS', details }
    console.log(JSON.stringify({ pass: step, details }))
  }
  const post = (role, path, body) => request(role, path, { method: 'POST', body })
  const call = (role, name, body) => post(role, `/rest/v1/rpc/${name}`, body)
  const rpc = async (name, body, role = 'A') => success(await call(role, name, body), name)
  const read = async (path, role = 'A') => success(await request(role, `/rest/v1/${path}`), path.split('?')[0])
  const table = async (name, params, role = 'A') => {
    const id = owners.get(role)
    const rows = await read(`${name}?${params}&user_id=eq.${id}`, role)
    if (!Array.isArray(rows) || rows.some(row => Object.hasOwn(row, 'user_id') && row.user_id !== id)) {
      throw new Error('ISOLATION_STOP: oväntat underlag för testägaren')
    }
    return rows
  }
  const journal = (role = 'A') => table('journal_entries', 'select=id,user_id,transaction_id,ver_nr,account_number,debit,credit,date&order=date,id', role)
  const archive = (query, role = 'A') => request(role, `${app}/api/declaration-archive?${query}`)
  const bounds = date => date.startsWith('2025-')
  const total = (rows, number) => rows.filter(row => row.account_number === number).reduce((sum, row) => sum + Number(row.debit) - Number(row.credit), 0)
  const checkJournal = async (name, id, date, expected, role = 'A') => {
    assert.ok(id)
    const rows = (await journal(role)).filter(row => row.transaction_id === id)
    if (!rows.every(row => row.user_id === owners.get(role))) throw new Error('ISOLATION_STOP: journalägare avviker')
    assert.ok(rows.every(row => row.date === date))
    const actual = rows.map(row => [row.account_number, Number(row.debit), Number(row.credit)]).sort()
    receipt.journals[name] = actual
    assert.deepEqual(actual, expected.sort())
    assert.equal(rows.reduce((sum, row) => sum + Number(row.debit) - Number(row.credit), 0), 0)
  }
  const book = (date, amount, type, label) => ({ date, amount, type, description: `${run} ${label}`, vat_rate: 0,
    file_url: null, idempotency_key: randomUUID(), input_vat_deduction_entitlement: 'profile_default' })
  const preview = async year => success(await archive(`view=preview&year=${year}`), `NE ${year}`).preview
  const reportBalances = async (name, dateArgs, expected) => {
    const balances = Object.fromEntries((await rpc(name, dateArgs)).map(row => [row.account_number, Number(row.balance)]))
    exact(balances, expected)
    return balances
  }
  async function vatReport(year) {
    const service = await build({ entryPoints: [fileURLToPath(new URL('../src/lib/vatReportService.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' })
    const { calculateVatReportFromLoadedRows } = await import(`data:text/javascript;base64,${Buffer.from(service.outputFiles[0].contents).toString('base64')}`)
    const rows = {
      transactions: await table('transactions', 'select=id,user_id,date,source,import_batch_id'),
      journalRows: await journal(),
      vatV2Snapshots: await table('vat_audit_snapshots', 'select=user_id,transaction_id,snapshot'),
      vatPeriods: await table('vat_periods', 'select=id,user_id,period_start,period_end,source,status,closing_amount'),
    }
    const result = calculateVatReportFromLoadedRows({ userId: owners.get('A'), startDate: `${year}-01-01`, endDate: `${year}-12-31`, rows })
    assert.equal(result.status, 'ready')
    assert.equal(result.report.closingReconciliationRequired, false)
    return result.report.fields
  }
  const initial = {
    schema_version: 1, income_year: 2025, expected_previous_id: null, change_kind: 'initial', reason: '',
    source: null, manual: { fields: [], note: '' },
    submission: { status: 'not_recorded', date: null, kind: null, coverage: 'partial', fields: [], note: '', receipt_reference: '', source_snapshot_id: null },
  }
  const archiveWrite = async command => success(await post('A', `${app}/api/declaration-archive`, command), 'Spara deklarationsversion').receipt
  const readVersion = async id => success(await archive(`view=version&id=${id}`), 'Läs arkivversion').version
  const paths = {}
  const accountIds = async role => {
    for (let attempt = 0; attempt < 20; attempt++) {
      const accounts = await table('accounts', 'select=id,debit_account,credit_account,default_vat_rate,hidden_from_new_booking', role)
      const deposit = accounts.find(row => row.debit_account === '1930' && row.credit_account === '2018' && row.hidden_from_new_booking === false)
      const insurance = accounts.find(row => row.debit_account === '6310' && row.credit_account === '1930' && row.hidden_from_new_booking === false)
      if (deposit) return { deposit: deposit.id, insurance: insurance?.id }
      await new Promise(resolve => setTimeout(resolve, 300))
    }
    throw new Error(`${role}: standardkontoplan saknas`)
  }
  let step = 'Förbered syntetiska underlag'
  try {
    for (const [kind, facts] of [['customer', 'Synthetic customer invoice 1250 SEK, including VAT 250 SEK'], ['supplier', 'Synthetic supplier invoice 625 SEK, including VAT 125 SEK']]) {
      const name = `${run}-${kind}.pdf`
      const bytes = syntheticPdf(facts)
      await writeFile(new URL(name, directory), bytes)
      paths[kind] = `${owners.get('A')}/${name}`
      receipt[`${kind}Attachment`] = { path: paths[kind], sha256: createHash('sha256').update(bytes).digest('hex') }
    }
    await save()

    step = 'Aktivera kontoplan och momsprofil för testkontona'
    for (const role of ['A', 'B']) await reload(role)
    let a = await accountIds('A')
    const b = await accountIds('B')
    if (!a.insurance) {
      success(await post('A', '/rest/v1/accounts', [{ id: run + '-insurance', user_id: owners.get('A'),
        name: 'Syntetisk företagsförsäkring', debit_account: '6310', credit_account: '1930',
        default_vat_rate: 0, comment: 'KAN-137, syntetiskt konto' }]), 'Skapa försäkringskategori')
      a = await accountIds('A')
      assert.equal(a.insurance, run + '-insurance')
    }
    const profile = { company_name: `${run} A`, vat_status: 'registered', vat_period_type: 'year', vat_management_from: '2025-01-01',
      domestic_sales_vat_treatment: 'taxable', foreign_purchase_reporting: 'not_required', default_deduction_entitlement: 'full' }
    success(await request('A', `/rest/v1/profiles?id=eq.${owners.get('A')}`, { method: 'PATCH', body: profile }), 'Spara testprofil')
    const actualProfile = await read(`profiles?id=eq.${owners.get('A')}&select=${Object.keys(profile).join(',')}`)
    assert.deepEqual(actualProfile, [profile])
    success(await post('A', '/rest/v1/company_payment_account_roles', { role: 'business_payment_account', account_number: '1930' }), 'Bankkonto 1930')
    assert.deepEqual(await table('company_payment_account_roles', 'select=role,account_number'), [{ role: 'business_payment_account', account_number: '1930' }])
    await rpc('ensure_vat_periods', { p_through_date: '2025-12-31' })
    const periods = await table('vat_periods', 'select=id,period_start,period_end,status&order=period_start')
    const vat = periods.find(period => period.period_start === '2025-01-01' && period.period_end === '2025-12-31')
    assert.equal(vat?.status, 'open')
    pass(step)

    step = 'Egen insättning och periodisering över nyår'
    const decemberDeposit = book('2025-12-01', 10000, a.deposit, 'initial deposit')
    const deposit = await rpc('book_transaction_atomic', { p_payload: decemberDeposit })
    await checkJournal('decemberDeposit', deposit.transaction_id, decemberDeposit.date, [['1930', 10000, 0], ['2018', 0, 10000]])
    const depositReplay = await rpc('book_transaction_atomic', { p_payload: decemberDeposit })
    assert.equal(depositReplay.transaction_id, deposit.transaction_id)
    assert.equal(depositReplay.idempotent_replay, true)
    const premium = { ...book('2025-12-31', 6000, a.insurance, 'insurance prepayment'), future_date: '2026-01-01' }
    const prepaid = await rpc('book_periodized_transaction_atomic', { p_payload: premium })
    await checkJournal('insurance', prepaid.transaction_id, '2025-12-31', [['1790', 6000, 0], ['1930', 0, 6000]])
    await checkJournal('januaryReversal', prepaid.reversal_transaction_id, '2026-01-01', [['6310', 6000, 0], ['1790', 0, 6000]])
    const replay = await rpc('book_periodized_transaction_atomic', { p_payload: premium })
    assert.equal(replay.reversal_transaction_id, prepaid.reversal_transaction_id)
    assert.equal(replay.idempotent_replay, true)
    pass(step)

    step = 'Uppladdning och decemberfakturor'
    for (const kind of ['customer', 'supplier']) {
      const { path, sha256 } = receipt[`${kind}Attachment`]
      const file = syntheticPdf(kind === 'customer' ? 'Synthetic customer invoice 1250 SEK, including VAT 250 SEK' : 'Synthetic supplier invoice 625 SEK, including VAT 125 SEK')
      success(await request('A', `/storage/v1/object/attachments/${path}`, { method: 'POST', bytes: file.toString('base64') }), `Uppladdning ${kind}`)
      assert.equal(success(await request('A', `/storage/v1/object/authenticated/attachments/${path}`), 'Ägarens bilaga'), sha256)
    }
    const customer = await rpc('create_customer_invoice_atomic', { p_payload: {
      invoice_number: `${run}-C`, customer_name: 'KAN-137 synthetic customer', customer_country: 'SE', currency: 'SEK',
      invoice_date: '2025-12-20', service_date: '2025-12-19', due_date: '2026-01-15', gross_amount: 1250,
      vat_treatment: 'taxable', vat_rate: 25, attachment_url: paths.customer,
    } })
    const customerRequest = { p_invoice_id: customer.invoice_id, p_fiscal_year: 2025, p_idempotency_key: randomUUID() }
    const receivable = await rpc('book_customer_invoice_year_end_receivable_atomic', customerRequest)
    await checkJournal('receivable', receivable.transaction_id, '2025-12-31', [['1510', 1250, 0], ['3010', 0, 1000], ['2611', 0, 250]])
    assert.equal((await rpc('book_customer_invoice_year_end_receivable_atomic', customerRequest)).transaction_id, receivable.transaction_id)
    const supplierRequest = { action: 'book', request_key: randomUUID(), supplier_name: 'KAN-137 synthetic supplier', supplier_identity: '5560000000',
      invoice_number: `${run}-S`, invoice_date: '2025-12-20', received_date: '2025-12-21', fiscal_year: 2025,
      country: 'SE', currency: 'SEK', invoice_kind: 'ordinary_expense', gross_amount: 625, vat_rate: 25, invoice_vat: 125,
      deduction: 'full', expense_account: '6110', wholly_unpaid: true, delivered_in_year: true,
      not_previously_booked: true, not_credit_or_partial: true, attachment_path: paths.supplier }
    const supplier = await rpc('manage_supplier_year_end_invoice', { p_payload: supplierRequest })
    await checkJournal('supplierDebt', supplier.transaction_id, '2025-12-31', [['6110', 500, 0], ['2641', 125, 0], ['2440', 0, 625]])
    assert.equal((await rpc('manage_supplier_year_end_invoice', { p_payload: supplierRequest })).transaction_id, supplier.transaction_id)
    pass(step)

    step = 'Januaribokning medan 2025 ännu är öppet'
    assert.deepEqual(await table('closed_years', 'select=year&year=eq.2025'), [])
    const beforeJanuary = (await journal()).filter(row => bounds(row.date))
    const januaryDeposit = await rpc('book_transaction_atomic', { p_payload: book('2026-01-04', 200, a.deposit, 'january deposit') })
    await checkJournal('januaryDeposit', januaryDeposit.transaction_id, '2026-01-04', [['1930', 200, 0], ['2018', 0, 200]])
    assert.deepEqual((await journal()).filter(row => bounds(row.date)), beforeJanuary)
    pass(step)

    step = 'Momsspärr, momsavslut och årslås'
    const blocked = await call('A', 'close_year_atomic', { p_year: 2025 })
    assert.equal(blocked.data?.code, '23514')
    assert.match(blocked.data.message, /moms/i)
    assert.deepEqual(await table('closed_years', 'select=year&year=eq.2025'), [])
    const vatFields = await vatReport(2025)
    exact(vatFields, amounts.vat)
    receipt.vat2025 = Object.fromEntries(Object.keys(amounts.vat).map(key => [key, vatFields[key]]))
    const closing = await rpc('close_vat_period_atomic', { p_vat_period_id: vat.id })
    assert.equal(Number(closing.closing_amount), 125)
    await checkJournal('vatClose', closing.closing_transaction_id, '2025-12-31', [['2611', 250, 0], ['2641', 0, 125], ['2650', 0, 125]])
    const vatReplay = await rpc('close_vat_period_atomic', { p_vat_period_id: vat.id })
    assert.equal(vatReplay.closing_transaction_id, closing.closing_transaction_id)
    assert.equal(vatReplay.already_closed, true)
    const beforeLock = await journal()
    await rpc('close_year_atomic', { p_year: 2025 })
    assert.deepEqual(await table('closed_years', 'select=year&year=eq.2025'), [{ year: 2025 }])
    assert.deepEqual(await journal(), beforeLock)
    pass(step)

    step = 'Bokslut, IB och korrekta NE-belopp'
    const expectedClosing = { '1930': 4000, '1510': 1250, '1790': 6000, '2440': -625, '2650': -125, '2018': -10000, '3010': -1000, '6110': 500, '2611': 0, '2641': 0 }
    const ending = await reportBalances('get_cumulative_account_balances', { p_through_date: '2025-12-31' }, expectedClosing)
    for (const [number, amount] of Object.entries(expectedClosing)) assert.equal(total(beforeLock.filter(row => bounds(row.date)), number), amount)
    const annual = await reportBalances('get_period_account_balances', { p_start_date: '2025-01-01', p_end_date: '2025-12-31' }, { '3010': -1000, '6110': 500 })
    assert.equal(-annual['3010'] - annual['6110'], 500)
    assert.equal(ending['1930'] + ending['1510'] + ending['1790'], 11250)
    const opening = await reportBalances('get_cumulative_account_balances', { p_through_date: '2026-01-01' }, { ...expectedClosing, '1790': 0, '6310': 6000 })
    assert.equal(opening['1790'] + opening['6310'], ending['1790'])
    const ne = await preview(2025)
    assert.equal(ne.locked, true)
    exact(ne.report, amounts.result)
    const net = ne.report.B7 + ne.report.B8 + ne.report.B9 - ne.report.B10_total - ne.report.B14 - ne.report.B15
    assert.equal(net, 0)
    receipt.ending2025 = ending
    receipt.ne2025 = Object.fromEntries(Object.keys(amounts.result).map(key => [key, ne.report[key]]))
    pass(step, { assets: 11250, result: 500, vatDebt: 125, equity: 10500, balanceDifference: net })

    step = 'Spara fryst NE och kontrollera omförsök'
    const saveCommand = { request_id: randomUUID(), command: { ...initial, source: { mode: 'capture', snapshot_id: null, expected_fingerprint: ne.source_fingerprint } } }
    const v1 = await archiveWrite(saveCommand)
    assert.equal(v1.revision_no, 1)
    assert.equal((await archiveWrite(saveCommand)).id, v1.id)
    const saved = await readVersion(v1.id)
    assert.equal(saved.source.app_revision, revision)
    exact(saved.source.report, amounts.result)
    pass(step)

    step = 'Januaribetalningar och oförändrat låst år'
    const futureYear = await call('A', 'close_year_atomic', { p_year: 2099 })
    assert.equal(futureYear.data?.code, '23514')
    assert.match(futureYear.data.message, /inte avslutat.*1 januari 2100/)
    assert.deepEqual(await table('closed_years', 'select=year&year=eq.2099'), [])
    const customerPayment = { p_invoice_id: customer.invoice_id, p_payment_date: '2026-01-15', p_idempotency_key: randomUUID() }
    const received = await rpc('settle_customer_invoice_receivable_atomic', customerPayment)
    await checkJournal('customerPayment', received.transaction_id, '2026-01-15', [['1930', 1250, 0], ['1510', 0, 1250]])
    assert.equal((await rpc('settle_customer_invoice_receivable_atomic', customerPayment)).transaction_id, received.transaction_id)
    const supplierPayment = { action: 'pay', request_key: randomUUID(), invoice_id: supplier.invoice_id, payment_date: '2026-01-20', paid_amount: 625 }
    const settled = await rpc('manage_supplier_year_end_invoice', { p_payload: supplierPayment })
    await checkJournal('supplierPayment', settled.transaction_id, '2026-01-20', [['2440', 625, 0], ['1930', 0, 625]])
    assert.equal((await rpc('manage_supplier_year_end_invoice', { p_payload: supplierPayment })).transaction_id, settled.transaction_id)
    const afterPayments = await journal()
    const backdated = await call('A', 'book_transaction_atomic', { p_payload: book('2025-12-22', 10, a.deposit, 'expected rejection') })
    const denialMessage = backdated.data?.message ?? backdated.data?.error ?? ''
    receipt.backdatedDenial = { http: backdated.status, code: /^[a-z0-9_]{1,30}$/i.test(backdated.data?.code ?? '') ? backdated.data.code : null,
      locked: /lås|låst/i.test(denialMessage),
      success: backdated.data?.success === true }
    console.log(JSON.stringify({ backdatedDenial: receipt.backdatedDenial }))
    assert.ok(backdated.status >= 400 || backdated.data?.success === false, 'Efterhandsbokning i låst år')
    assert.match(denialMessage, /lås|låst/i)
    assert.deepEqual(await journal(), afterPayments)
    const correction = await rpc('create_correction_transaction_atomic', { p_original_tx_id: deposit.transaction_id })
    const rows = (await journal()).filter(row => row.transaction_id === correction.transaction_id)
    assert.ok(rows[0]?.date > '2026-01-31')
    await checkJournal('auditableOpenYearCorrection', correction.transaction_id, rows[0].date, [['2018', 10000, 0], ['1930', 0, 10000]])
    const afterDenials = await journal()
    const closedRows = afterDenials.filter(row => bounds(row.date))
    assert.deepEqual(closedRows, beforeLock.filter(row => bounds(row.date)))
    const byTransaction = Map.groupBy(closedRows, row => row.transaction_id)
    const key = tuples => JSON.stringify(tuples.map(row => Array.from(row)).sort())
    const equivalent = [...byTransaction.values()].map(rows => key(rows.map(row => [row.account_number, Number(row.debit), Number(row.credit)]))).sort()
    const expectedJournal = ['decemberDeposit', 'insurance', 'receivable', 'supplierDebt', 'vatClose'].map(name => key(receipt.journals[name])).sort()
    assert.deepEqual(equivalent, expectedJournal)
    exact(await vatReport(2025), amounts.vat)
    exact(await vatReport(2026), { '05': 0, '10': 0, '48': 0, '49': 0 })
    const janCumulative = await reportBalances('get_cumulative_account_balances', { p_through_date: '2026-01-31' }, { '1930': 4825, '1510': 0, '1790': 0, '2440': 0, '2650': -125, '2018': -10200 })
    const janMovements = await reportBalances('get_period_account_balances', { p_start_date: '2026-01-01', p_end_date: '2026-01-31' }, { '6310': 6000, '3010': 0, '6110': 0 })
    const neBundle = await build({ entryPoints: [fileURLToPath(new URL('../src/lib/neCalculation.ts', import.meta.url))], bundle: true, write: false, format: 'esm', platform: 'node' })
    const { calculateNeReport } = await import(`data:text/javascript;base64,${Buffer.from(neBundle.outputFiles[0].contents).toString('base64')}`)
    const january = calculateNeReport({ annualBalances: janMovements, balanceSheetBalances: janCumulative, cumulativeBalances: janCumulative,
      neSalesClassification: { available: true, r2Reallocation: 0, unresolvedCount: 0, unresolvedAmount: 0, reviewRequired: false } })
    exact(january, amounts.january)
    assert.equal(january.B9 - january.B10_total - january.B14, 0)
    exact((await preview(2025)).report, amounts.result)
    receipt.ne2026 = Object.fromEntries(Object.keys(amounts.january).map(key => [key, january[key]]))
    pass(step, { bank: 4825, januaryResult: -6000, equity: 4700, balanceDifference: 0, paymentsNet: 625 })

    step = 'Återöppning, andra versionen och HTML-export'
    await reload('A')
    assert.deepEqual(await readVersion(v1.id), saved)
    const v2 = await archiveWrite({ request_id: randomUUID(), command: { ...initial,
      expected_previous_id: v1.id, change_kind: 'documentation_correction', reason: 'Synthetic KAN-137 second version',
      source: { mode: 'reuse', snapshot_id: saved.source.id, expected_fingerprint: null }, manual: { fields: [], note: run },
    } })
    assert.equal(v2.revision_no, 2)
    const v2Details = await readVersion(v2.id)
    assert.equal(v2Details.previous_revision_id, v1.id)
    assert.equal(v2Details.source_snapshot_id, saved.source_snapshot_id)
    assert.deepEqual(await readVersion(v1.id), saved)
    const logged = success(await archive('view=index'), 'Arkivindex')
    assert.deepEqual(logged.versions.map(value => value.id), [v2.id, v1.id])
    const html = success(await archive(`view=export&id=${v1.id}`), 'Export')
    assert.match(html, /Deklarationshistorik 2025 .*version 1/)
    for (const [key, raw] of Object.entries(amounts.result)) {
      const field = key === 'B10_total' ? 'B10' : key
      const value = /^R([5-9]|10)$/.test(field) ? -raw : raw
      const display = value.toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kr'
      const line = html.split('<tr>').find(row => row.startsWith(`<td>${field}</td>`))
      assert.ok(line?.includes(`<td>${display}</td>`), `Exportbelopp ${field}`)
    }
    if (/<(?:script|iframe|object|embed|form)\b|eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+|(?:sb_secret_|refresh_token|access_token)/i.test(html)) {
      throw new Error('ISOLATION_STOP: exportinnehåll avviker')
    }
    await writeFile(new URL('synthetic-ne-v1.html', directory), html)
    pass(step)

    step = 'Verklig åtkomstisolering'
    const positive = await rpc('book_transaction_atomic', { p_payload: book('2025-12-01', 10, b.deposit, 'B positive control') }, 'B')
    await checkJournal('BPositive', positive.transaction_id, '2025-12-01', [['1930', 10, 0], ['2018', 0, 10]], 'B')
    for (const name of ['transactions', 'journal_entries', 'customer_invoices', 'supplier_year_end_invoices', 'vat_periods', 'closed_years', 'declaration_revisions', 'declaration_source_snapshots']) {
      const foreign = await request('B', `/rest/v1/${name}?select=user_id&user_id=eq.${owners.get('A')}`)
      if (!(foreign.status === 200 && Array.isArray(foreign.data) && foreign.data.length === 0)) {
        throw new Error(`ISOLATION_STOP: ${name} status ${foreign.status}`)
      }
    }
    for (const path of Object.values(paths)) {
      const foreign = await request('B', `/storage/v1/object/authenticated/attachments/${path}`)
      if (![400, 403, 404].includes(foreign.status)) throw new Error(`ISOLATION_STOP: Storage status ${foreign.status}`)
    }
    for (const view of ['export', 'version']) {
      const foreign = await archive(`view=${view}&id=${v1.id}`, 'B')
      if (foreign.status !== 404) throw new Error(`ISOLATION_STOP: arkiv ${view} status ${foreign.status}`)
    }
    pass(step)
    receipt.status = 'PASS'
  } catch (error) {
    receipt.status = String(error.message).startsWith('ISOLATION_STOP') ? 'STOP' : 'FAIL'
    const location = String(error.stack).match(/kan137-staging-rollover\.mjs:(\d+)/)?.[1]
    const safe = { line: location, error: error instanceof assert.AssertionError ? 'AssertionError' : 'RequestOrIntegrityError' }
    receipt.checks[step] = { status: receipt.status, ...safe }
    console.log(JSON.stringify({ stopped: step, status: receipt.status, ...safe }))
  } finally {
    await save()
  }
  return receipt.status
}
