// Reproduktion av revisionsfynd, inte ett facit för framtida godkännande.
// En ny syntetisk användare per förlopp. local.mjs kontrollerar mål och gör ROLLBACK.
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { run, auth, q, j, uuid } from './local.mjs'
import { calculateVatReportFromLoadedRows } from '../../../src/lib/vatReportService.ts'

async function pure(file) {
  const { outputFiles } = await build({ entryPoints: ['src/lib/' + file + '.ts'], bundle: true, write: false, platform: 'node', format: 'esm' })
  return import('data:text/javascript;base64,' + Buffer.from(outputFiles[0].contents).toString('base64'))
}
const { calculateNeReport } = await pure('neCalculation')
const { parseNeSalesSummary } = await pure('neSalesClassification')
const [[today]] = run('SELECT jsonb_build_array(current_date);')
const prior = Math.min(2026, Number(today.slice(0, 4)) - 1)
assert(prior >= 2025)
console.log('Databasdatum', today, 'senaste avslutade kalenderår som provas', prior)

const direct = 'record_customer_invoice_payment_atomic'
const settle = 'settle_customer_invoice_receivable_atomic'
const undo = 'undo_customer_invoice_payment_atomic'
const book = 'book_customer_invoice_year_end_receivable_atomic'
const create = 'create_customer_invoice_atomic'

function step(action, values, error = null) {
  const args = action === create ? j(values) : `${j(values)} || jsonb_build_object('p_invoice_id',(SELECT id FROM customer_invoices WHERE user_id = auth.uid()))`
  const review = `plan := public.preview_customer_invoice_review(a, args);`
  const operation = error ? `
    BEGIN
      ${review}
      RAISE EXCEPTION 'Väntad spärr saknades för %', a;
    EXCEPTION WHEN SQLSTATE '23514' THEN
      IF position(${q(error)} in SQLERRM) = 0 THEN RAISE; END IF;
    END;` : `
    ${review}
    IF a = 'create_customer_invoice_atomic' THEN
      args := jsonb_build_object('p_payload', (args->'p_payload') || jsonb_build_object('idempotency_key', gen_random_uuid(), 'review_version', 1, 'expected_review', plan));
    ELSE
      args := args || jsonb_build_object('p_idempotency_key', gen_random_uuid(), 'p_review_version', 1, 'p_expected_review', plan);
    END IF;
    receipt := public.confirm_customer_invoice_review(a, args);
    IF receipt->>'success' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Faktura % %', a, receipt->>'message'; END IF;`
  return `DO $step$ DECLARE a text := ${q(action)}; args jsonb := ${args}; plan jsonb; receipt jsonb;
    BEGIN ${operation} END $step$;`
}

function fixture(u, year, advance = false) {
  const file = u + '/synthetic.pdf'
  const payload = {
    invoice_number: 'F-' + uuid().slice(0, 8), customer_name: 'Syntetisk kund', customer_country: 'SE', currency: 'SEK',
    invoice_date: year + '-12-10', service_date: advance ? (year + 1) + '-01-15' : year + '-12-10',
    due_date: (year + 1) + '-01-20', gross_amount: advance ? 7500 : 1250,
    vat_treatment: 'taxable', vat_rate: 25, attachment_url: file,
  }
  return `
    INSERT INTO auth.users(id,email) VALUES(${q(u)},${q(u+'@example.invalid')});
    UPDATE profiles SET company_name='KAN157 syntetisk', vat_status='registered', domestic_sales_vat_treatment='taxable',
      default_deduction_entitlement='full', vat_period_type='year', vat_management_from='${year}-01-01' WHERE id=${q(u)};
    INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('attachments',${q(file)},${q(u)},'{"synthetic":true}');
    INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source)
      VALUES(${q(u)},'${year}-01-01','${year}-12-31','year','open','sololedger');
    ${auth(u)}${step(create, { p_payload: payload })}`
}

function reports(year) {
  return `SELECT jsonb_build_object(
    'transactions',coalesce((SELECT jsonb_agg(jsonb_build_object('id',id,'user_id',user_id,'date',date,'source',source))
      FROM transactions WHERE user_id=auth.uid() AND date BETWEEN '${year}-01-01' AND '${year}-12-31'),'[]'),
    'journalRows',coalesce((SELECT jsonb_agg(jsonb_build_object('transaction_id',transaction_id,'user_id',user_id,'account_number',account_number,'debit',debit,'credit',credit,'date',date))
      FROM journal_entries WHERE user_id=auth.uid() AND date BETWEEN '${year}-01-01' AND '${year}-12-31'),'[]'),
    'summary',get_ne_sales_summary(${year}),
    'annual',(SELECT jsonb_object_agg(account_number,balance) FROM get_period_account_balances('${year}-01-01','${year}-12-31')),
    'cumulative',(SELECT jsonb_object_agg(account_number,balance) FROM get_cumulative_account_balances('${year}-12-31'))
  );`
}

function totals(u, year, s) {
  const result = calculateVatReportFromLoadedRows({
    userId: u, startDate: year + '-01-01', endDate: year + '-12-31',
    rows: { transactions: s.transactions, journalRows: s.journalRows, vatV2Snapshots: [] },
  })
  assert.equal(result.status, 'ready')
  const ne = calculateNeReport({
    annualBalances: s.annual ?? {}, cumulativeBalances: s.cumulative ?? {},
    balanceSheetBalances: Object.fromEntries(Object.entries(s.cumulative ?? {}).filter(([a]) => /^[12]/.test(a))),
    neSalesClassification: parseNeSalesSummary(s.summary),
  })
  return { R1: ne.R1, R11: ne.R11, B7: ne.B7, B9: ne.B9, B16: ne.B16, moms10: result.report.fields['10'] ?? 0 }
}

const closeVat = `DO $vat$ DECLARE args jsonb; plan jsonb; r jsonb;
BEGIN
  SELECT jsonb_build_object('p_vat_period_id',id) INTO STRICT args FROM vat_periods WHERE user_id=auth.uid();
  plan := public.preview_vat_action_review('close',args);
  r := public.confirm_vat_action_review('close',args,gen_random_uuid(),1,plan);
  IF r->>'success' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'Moms %', r->>'message'; END IF;
END $vat$;
SELECT jsonb_build_array(status,closing_amount) FROM vat_periods WHERE user_id=auth.uid();`
const lock = year => `SELECT public.perform_correction_year_attempt_kan153(gen_random_uuid(),'yearLock',${j({ kind: 'yearLock', year })});`

// 1. Faktura och förskottsbetalning före årsskiftet, helt opåbörjad tjänst efteråt.
{
  const u = uuid()
  const [s] = run(fixture(u, 2026, true) + step(direct, { p_payment_date: '2026-12-20' }) + reports(2026))
  const observed = totals(u, 2026, s)
  console.log('Förskott, förväntat R1/R11 0 och B16 6000. Utfall', observed)
  assert.deepEqual(observed, { R1: 6000, R11: 6000, B7: 0, B9: 7500, B16: 0, moms10: 1500 })
}
// 1b. Alternativ betalning i januari. Båda vägarna för betalning prövas.
{
  const u = uuid()
  const pay = { p_payment_date: '2027-01-20' }
  const [dates] = run(fixture(u, 2026, true) +
    step(direct, pay, 'utanför fakturaåret') + step(book, { p_fiscal_year: 2026 }, '2027') +
    step(book, { p_fiscal_year: 2027 }) + step(settle, pay, 'efter bokslutsbokningen') +
    'SELECT jsonb_agg(booking_date) FROM customer_invoice_bookings WHERE user_id=auth.uid();')
  assert.deepEqual(dates, ['2027-12-31'])
  console.log('Betalning 20/1 2027 spärrad. Enda bokningen', dates)
}
// 2. Felmarkerad direktbetalning ångras efter nyår, innan år eller moms har stängts.
{
  const u = uuid()
  const [s, reversal, vat] = run(fixture(u, prior) +
    step(direct, { p_payment_date: prior + '-12-28' }) + step(undo, {}) +
    step(book, { p_fiscal_year: prior }) + reports(prior) +
    "SELECT jsonb_build_array(date) FROM transactions WHERE user_id=auth.uid() AND is_correction;" +
    closeVat + 'SET CONSTRAINTS ALL IMMEDIATE;')
  const observed = totals(u, prior, s)
  console.log('Ångring, förväntat R1 1000, B9 0, moms 250. Utfall', observed, reversal, vat)
  assert.deepEqual(reversal, [today])
  assert.deepEqual(observed, { R1: 2000, R11: 2000, B7: 1250, B9: 1250, B16: 0, moms10: 500 })
  assert.deepEqual(vat, ['closed', 500])
}
// 3. Sista momsperioden stängs före bokslutsfordran på den kända obetalda fakturan.
{
  const u = uuid()
  const [s, vat] = run(fixture(u, 2026) + reports(2026) + closeVat +
    step(book, { p_fiscal_year: 2026 }, 'redan stängd') +
    step(direct, { p_payment_date: '2027-01-20' }, 'utanför fakturaåret') + 'SET CONSTRAINTS ALL IMMEDIATE;')
  assert.equal(totals(u, 2026, s).moms10, 0)
  assert.deepEqual(vat, ['closed', 0])
  console.log('Moms stängd före fordran. Förväntad moms 250. Utfall', vat, 'fordran och januaribetalning spärrade')
}
// 3b. KAN-75 kräver separat transaktion för årslås. Ny fixtur isolerar enbart
// fakturaspärren för avslutat kalenderår. Momshanteringen startar nästa år,
// eftersom även en syntetisk momsperiod i samma transaktion tar delat årslås.
// Detta provar inte 3 och 3b som en sammanhängande databastransaktion.
{
  const u = uuid()
  const [receipt] = run(`
    INSERT INTO auth.users(id,email) VALUES(${q(u)},${q(u+'@example.invalid')});
    UPDATE profiles SET company_name='KAN157 syntetisk', vat_status='registered', domestic_sales_vat_treatment='taxable',
      default_deduction_entitlement='full', vat_period_type='year', vat_management_from='${prior+1}-01-01' WHERE id=${q(u)};
    INSERT INTO customer_invoices(user_id,invoice_number,customer_name,invoice_date,service_date,due_date,
      gross_amount,net_amount,vat_amount,vat_rate,vat_treatment,payment_status)
      VALUES(${q(u)},'SYN-157','Syntetisk kund','${prior}-12-10','${prior}-12-10','${prior+1}-01-20',
        1250,1000,250,25,'taxable','unpaid');
    ${auth(u)}${lock(prior)}SET CONSTRAINTS ALL IMMEDIATE;`)
  assert.equal(receipt.success, false)
  assert.match(receipt.message, /obetald.*kundfordran/)
  console.log('Separat låsprov', receipt.message)
}
