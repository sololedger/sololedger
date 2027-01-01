// Kör från reporoten. Endast märkta lokala 9C med local.mjs och en ny syntetisk
// ägare per fall. Varje scenario görs i en egen återställd transaktion.
// Assertions återger observationerna i KAN-157, inte önskat framtida beteende.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { loadSieTestApi, fakeDb } from '../../../scripts/sie-export-test-fixtures.mjs'
import { read, run, q, j, auth, uuid } from './local.mjs'

const api = await loadSieTestApi()
const header = ['#FLAGGA 0', '#PROGRAM "KAN157" 1', '#FORMAT UTF-8', '#SIETYP 4',
  '#VALUTA SEK', '#FNAMN "Syntetisk firma"', '#ORGNR 5561234567', '#RAR 0 20260101 20261231',
  '#KONTO 1930 "Bank"', '#KONTO 2010 "Kapital"', '#KONTO 2018 "Insattning"', '#KONTO 2611 "Moms"',
  '#KONTO 3010 "Forsaljning"', '#KONTO 6110 "Kontorsmaterial"', '#KONTO 5420 "Programvara"'].join('\n')
const sale = '#VER A 1 20261215 "Kontant"\n{\n#TRANS 1930 {} 125\n#TRANS 3010 {} -100\n#TRANS 2611 {} -25\n}'
const deposit = '#VER A 2 20261220 "Insattning"\n{\n#TRANS 1930 {} 50\n#TRANS 2018 {} -50\n}'
const file = (...blocks) => [header, ...blocks, ''].join('\n')

async function transaction(name, files, repeatFirst = false) {
  const owner = uuid(), uid = q(owner)
  let sql = `INSERT INTO auth.users(id,email) VALUES(${uid},${q('kan157-' + owner + '@example.invalid')});
    UPDATE public.profiles SET org_nr='5561234567', company_name='Syntetisk firma',
      vat_status='registered',vat_period_type='year',vat_management_from='2026-01-01',
      domestic_sales_vat_treatment='taxable',default_deduction_entitlement='full' WHERE id=${uid};`
  for (const [i, text] of files.entries()) {
    const parsed = api.parseSieFile(text, { strictImport: true })
    assert.deepEqual(parsed.errors, [])
    assert.deepEqual(parsed.warnings, [])
    const payload = await api.buildSieImportPayload(parsed, 'test-' + i + '.se')
    const period = parsed.fiscalYears.find(p => p.index === 0)
    const digest = createHash('sha256').update(text).digest('hex')
    const register = `RESET ROLE; SET LOCAL ROLE service_role;
      SET LOCAL request.jwt.claim.role='service_role';
      SELECT set_config('kan157.receipt',public.register_sie_import_input(
        ${uid},${j(payload)},${q(period.start)},${q(period.end)},${q(digest)})::text,true);
      RESET ROLE; SET LOCAL request.jwt.claim.role='authenticated'; ${auth(owner)}`
    const apply = "public.import_sie_batch(jsonb_build_object('receipt_id',current_setting('kan157.receipt')))"
    sql += register + ' SELECT ' + apply + ';'
    if (i === 0 && repeatFirst) {
      sql += register + `DO $exact$ BEGIN
        PERFORM ${apply};
        RAISE EXCEPTION 'Samma fil accepterades igen';
        EXCEPTION WHEN unique_violation THEN NULL;
      END $exact$;`
    }
  }
  sql += `SET CONSTRAINTS ALL IMMEDIATE;
    SELECT jsonb_build_object(
      'transactions',(SELECT jsonb_agg(to_jsonb(t)||jsonb_build_object('import_batch_status',b.status) ORDER BY t.date,t.id) FROM public.transactions t JOIN public.import_batches b ON b.id=t.import_batch_id AND b.user_id=t.user_id WHERE t.user_id=${uid}),
      'history',public.get_sie_vat_history_review('2026-01-01','2026-12-31'),
      'periods',(SELECT coalesce(jsonb_agg(to_jsonb(p)),'[]'::jsonb) FROM public.vat_periods p WHERE user_id=${uid}),
      'journal_entries',(SELECT jsonb_agg(to_jsonb(e) ORDER BY e.ver_nr,e.id) FROM public.journal_entries e WHERE e.user_id=${uid}),
      'profiles',(SELECT jsonb_agg(jsonb_build_object('id',p.id,'org_nr',p.org_nr,'company_name',p.company_name)) FROM public.profiles p WHERE p.id=${uid}),
      'accounts','[]'::jsonb,
      'totals',(SELECT jsonb_agg(to_jsonb(s) ORDER BY s.ver_nr) FROM
        (SELECT ver_nr,sum(debit) AS debit,sum(credit) AS credit FROM public.journal_entries WHERE user_id=${uid} GROUP BY ver_nr) s),
      'balances',(SELECT jsonb_object_agg(account_number,balance) FROM public.get_cumulative_account_balances('2026-12-31'))
    );`
  const results = run(sql)
  const tables = results.pop()
  assert.equal(results.length, files.length)
  assert(results.every(result => result.success && result.imported_count === result.verification_count))
  assert.deepEqual(read(`SELECT jsonb_build_object(
    'users',(SELECT count(*) FROM auth.users WHERE id=${uid}),
    'rows',(SELECT count(*) FROM public.journal_entries WHERE user_id=${uid}),
    'batches',(SELECT count(*) FROM public.import_batches WHERE user_id=${uid}));`),
  [{ users: 0, rows: 0, batches: 0 }])
  const exportFile = () => api.exportSIEForUserFromDb(fakeDb(tables), owner, 2026,
    async year => year === 2025 ? {} : Object.fromEntries(
      Object.entries(tables.balances).filter(([account]) => /^[12]/.test(account))),
    new Date('2026-12-31T12:00:00Z'))
  console.log(name, JSON.stringify({ imported: results.map(r => r.imported_count),
    repeatDenied: repeatFirst || undefined, totals: tables.totals, balances: tables.balances }))
  return { ...tables, exportFile }
}

// A1+A2 innebär ett enda kundköp och en insättning. Oberoende facit för 1930 är 175.
const overlap = await transaction('Överlapp utan IB', [file(sale), file(sale, deposit)], true)
assert.equal(overlap.transactions.filter(t => t.source_ver_series === 'A' && t.source_ver_number === '1').length, 2)
assert.deepEqual(overlap.balances, { 1930: 300, 2018: -50, 2611: -50, 3010: -200 })

// I tusendelar är 10005 + 10005 − 20010 = 0. Vid lagring ska obalans stoppas.
const fractions = await transaction('Bråkdelar av ören i VER', [file(
  '#VER A 1 20261231 "Delad kostnad"\n{\n#TRANS 6110 {} 10.005\n#TRANS 5420 {} 10.005\n#TRANS 1930 {} -20.01\n}')])
assert.deepEqual(fractions.totals, [{ ver_nr: 1, debit: 20.02, credit: 20.01 }])
await assert.rejects(fractions.exportFile, /balansunderlaget/)
const opening = await transaction('Bråkdelar av ören i IB', [file(
  '#IB 0 1930 100.005\n#IB 0 2018 -100\n#RES -1 8999 0', deposit)])
assert.deepEqual(opening.totals[0], { ver_nr: 1, debit: 100.01, credit: 100 })
await assert.rejects(opening.exportFile, /balansunderlaget/)

// Filen har två vanliga VER med serienummer, ingen IB. Båda ska finnas kvar.
const named = await transaction('VER med namnet Öppningsbalans', [file(
  '#VER A 1 20260101 "Öppningsbalans"\n{\n#TRANS 1930 {} 125\n#TRANS 2018 {} -125\n}', deposit)])
assert(named.transactions.every(t => t.source === 'sie_import' && t.source_ver_number))
const roundTrip = api.parseSieFile(await named.exportFile(), { strictImport: true })
assert.deepEqual(roundTrip.errors, [])
assert.equal(roundTrip.verificationCount, 1)
assert.equal(roundTrip.openingBalances.find(r => r.accountNumber === '1930').amount, 125)
console.log('Export efter två VER, ingen IB', { ver: roundTrip.verificationCount, ib1930: 125 })

// Avgränsning till SEK. En annan angiven valuta ska identifieras före import.
const currency = await transaction('EUR', [file(deposit).replace('#VALUTA SEK', '#VALUTA EUR')])
assert.equal(currency.balances['1930'], 50)
const exported = await currency.exportFile()
assert(exported.includes('#VALUTA SEK') && exported.includes('#TRANS 1930 {} 50.00 '))
console.log('50 EUR importerades utan parserfel eller varning och exporterades som 50 SEK.')

// En fil utan VER nekas. Insättningen i december ger en giltig fil utan ny
// försäljning eller momsrörelse i januari. IB innehåller föregående års moms.
const carriedVat = '#IB 0 1930 1250\n#IB 0 2010 -1000\n#IB 0 2611 -250'
assert(api.parseSieFile(file(carriedVat), { strictImport: true }).errors.length > 0)
const prior = await transaction('Moms i IB och senare egen insättning', [file(carriedVat, deposit)])
assert.equal(prior.balances['2611'], -250)
assert.equal(prior.transactions.filter(t => t.date === '2026-01-01' && t.source === 'sie_opening_balance').length, 1)

// Beräkna årsmoms från faktiska importer och underlag för historikspärren.
const { calculateVatReportFromLoadedRows } = await import('../../../src/lib/vatReportService.ts')
for (const [label, source, expected] of [['Överlapp', overlap, [200, 50, 50]], ['IB', prior, [1000, 250, 250]]]) {
  const result = calculateVatReportFromLoadedRows({
    userId: source.profiles[0].id, startDate: '2026-01-01', endDate: '2026-12-31',
    rows: { transactions: source.transactions, journalRows: source.journal_entries,
      vatV2Snapshots: [], vatPeriods: source.periods, sieCorrectionHistoryReviewRequired: source.history },
  })
  assert.equal(result.status, 'ready')
  const { fields, historicalReviewRequired, closingReconciliationRequired } = result.report
  const values = [fields['05'], fields['10'], fields['49']]
  assert.deepEqual(values, expected)
  assert.equal(historicalReviewRequired || closingReconciliationRequired, false)
  console.log(label, 'ruta 05/10/49', values, { historicalReviewRequired, closingReconciliationRequired })
}
