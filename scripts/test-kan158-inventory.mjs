// KAN-158: hand-calculated economic oracle, actual RPCs, rollback-only KAN-153 9C.
// No hosted connection, persistent installation, clock override or candidate approval.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {read,run,q,j,auth,uuid} from '../docs/reviews/KAN-157/local.mjs'
import {calculateFixedAssetDecision,calculateK1CollectiveDepreciation,fixedAssetPanelLoadError} from '../src/lib/fixedAssets.ts'
import {calculateDashboard} from '../src/lib/calculations.ts'
import {calculateVatReportFromLoadedRows} from '../src/lib/vatReportService.ts'
import {build} from 'esbuild'

const bundle=await build({entryPoints:['src/lib/neSourceSnapshot.ts'],bundle:true,write:false,platform:'node',format:'esm'})
const {validateNeSourceSnapshot}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'))

const migration='supabase/migrations/20270101103000_kan158_fixed_asset_rules_2027.sql'
const sql=fs.readFileSync(migration,'utf8').replace(/^BEGIN;\s*/, '').replace(/COMMIT;\s*$/, '')
assert(!/\b(?:UPDATE|DELETE|ALTER|DROP|GRANT|REVOKE|COMMIT|ROLLBACK)\b/i.test(sql.replace(/--[^\n]*/g,'')))
// Existing local audit DB has no rule rows: seed ONLY the historical INSERT,
// inside the test transaction. Never replay a historical migration.
const historical=fs.readFileSync('supabase/migrations/20261007160000_kan36_fixed_assets.sql','utf8')
const seedRules=historical.match(/INSERT INTO public\.tax_rule_parameters \([\s\S]*?\n  \);/)[0]
const before=read("SELECT jsonb_build_object('rules',(SELECT count(*) FROM tax_rule_parameters),'assets',(SELECT count(*) FROM fixed_assets),'journals',(SELECT count(*) FROM journal_entries),'functions',(SELECT jsonb_object_agg(oid::regprocedure::text,md5(pg_get_functiondef(oid))) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('fixed_asset_acquisition_plan_v1','book_fixed_asset_acquisition_atomic','book_fixed_asset_acquisition_atomic_unchecked_kan54','inventory_depreciation_state','get_fixed_asset_depreciation_preview','book_fixed_asset_depreciation_checked','close_year_atomic')));")[0]
assert.equal(before.rules,0,'Stop if the preserved audit database has changed rule data')
function seed(u,deduction='full') {
  return `INSERT INTO auth.users(id,email) VALUES('${u}','${u}@example.invalid');
  UPDATE profiles SET company_name='KAN158 synthetic',vat_status='${deduction==='full'?'registered':'not_registered'}',
    domestic_sales_vat_treatment='${deduction==='full'?'taxable':'small_business_exempt'}',default_deduction_entitlement='${deduction}',
    vat_period_type=${deduction==='full'?"'year'":'NULL'},vat_management_from=${deduction==='full'?"'2025-01-01'":'NULL'},foreign_purchase_reporting='not_required' WHERE id='${u}';
  INSERT INTO company_payment_account_roles(user_id,role,account_number) VALUES('${u}','business_payment_account','1930');`
}
const payload=(gross,rate,deduction,year=2027,life=null)=>({
  idempotency_key:uuid(),date:`${year}-01-01`,description:'KAN158 synthetic equipment',supplier_country:'SE',
  payment_account_role:'business_payment_account',vat_deduction_entitlement:deduction,
  booking_contract_version:'kan62-rule-contract-v1',gross_amount:gross,vat_rate:rate,
  expected_threshold_basis_amount:Math.round(gross/(1+rate/100)*100)/100,
  expected_prior_asset_ids:[],expected_reclassification_amount:0,connection_assessment:'standalone',useful_life_answer:life,
})
const book=p=>`p:=${j(p)}; p:=p||jsonb_build_object('review_version',1,'expected_review',preview_fixed_asset_acquisition(p-'idempotency_key'));
  r:=book_fixed_asset_acquisition_atomic(p); IF r->>'success'<>'true' THEN RAISE EXCEPTION 'purchase rejected %',r; END IF;`
const u=uuid()
const missing=run(seed(u)+auth(u)+`DO $test$ BEGIN
  BEGIN PERFORM get_tax_rule_parameters_for_year(2027); RAISE EXCEPTION 'expected missing rule';
  EXCEPTION WHEN check_violation THEN IF SQLERRM NOT LIKE '%skatteregler för år 2027.%' THEN RAISE; END IF; END;
  BEGIN PERFORM book_fixed_asset_acquisition_atomic(${j(payload(37250,25,'full',2027,'more_than_three_years_or_unknown'))}); RAISE EXCEPTION 'expected purchase rejection';
  EXCEPTION WHEN check_violation THEN IF SQLERRM NOT LIKE '%skatteregler för år 2027.%' THEN RAISE; END IF; END;
  IF EXISTS(SELECT 1 FROM journal_entries WHERE user_id=auth.uid()) OR EXISTS(SELECT 1 FROM fixed_assets WHERE user_id=auth.uid()) THEN RAISE EXCEPTION 'missing rule wrote economic data'; END IF;
  END $test$; SELECT get_fixed_asset_depreciation_preview(2027);`)[0]
assert.equal(missing.status,'blocked');assert.match(missing.reason,/2027/)
const rules={taxYear:2027,priceBaseAmount:59600,halfPriceBaseAmount:29800,ruleVersion:'k1-fixed-assets-pbb-v1-2027',
  rules:{fixedAssetsK1:{smallValueComparison:'lt',collectiveFullWriteoffComparison:'lte',ordinaryDecliningBalancePercent:30}}}
assert.match(fixedAssetPanelLoadError(new Error('Skatteregeln för året saknas eller kunde inte hämtas: '+missing.reason),2027),/saknar verifierade inventarieregler för 2027/)
assert.match(fixedAssetPanelLoadError(new Error('network'),2027),/Försök igen/)
assert.match(fixedAssetPanelLoadError(new Error(missing.reason),2026),/Försök igen/)

// Independent amounts: full-deduction book cost = net; none = gross.
// BFN 6.30 permits adding non-deductible invoice VAT to the small-value limit.
const invoices=[
  [0,29799.99,29799.99,0,false],[0,29800,29800,0,true],[0,29800.01,29800.01,0,true],
  [6,31587.99,29799.99,1788,false],[6,31588,29800,1788,true],[6,31588.01,29800.01,1788,true],
  [12,33375.99,29799.99,3576,false],[12,33376,29800,3576,true],[12,33376.01,29800.01,3576,true],
  [25,37249.99,29799.99,7450,false],[25,37250,29800,7450,true],[25,37250.01,29800.01,7450,true],
]
const result=[]
for(const deduction of ['full','none']) for(const [rate,gross,net,vat,capital] of invoices) {
  const owner=uuid(), p=payload(gross,rate,deduction,2027,capital?'more_than_three_years_or_unknown':null)
  const expectedCost=deduction==='full'?net:gross, expectedVat=deduction==='full'?vat:0
  const undecided=calculateFixedAssetDecision({...{grossAmount:gross,vatRate:rate,vatDeductionEntitlement:deduction}},rules)
  assert.equal(undecided.status,capital?'needs_useful_life':'ready')
  const [actual,ledger,snapshot]=run(seedRules+sql+seed(owner,deduction)+auth(owner)+`
  DO $buy$ DECLARE p jsonb;r jsonb; again jsonb; BEGIN ${book(p)}
    again:=book_fixed_asset_acquisition_atomic(p);
    IF again->>'transaction_id' IS DISTINCT FROM r->>'transaction_id' OR again->>'idempotent_replay'<>'true' THEN RAISE EXCEPTION 'replay mismatch'; END IF;
  END $buy$;
  SELECT jsonb_build_object('asset',(SELECT to_jsonb(a) FROM fixed_assets a WHERE user_id=auth.uid()),
    'journal',(SELECT jsonb_object_agg(account_number,debit-credit) FROM journal_entries WHERE user_id=auth.uid()),
    'transactions',(SELECT count(*) FROM transactions WHERE user_id=auth.uid()));
  SELECT jsonb_build_object('journalRows',(SELECT jsonb_agg(a) FROM journal_entries a WHERE user_id=auth.uid()),
    'transactions',(SELECT jsonb_agg(a) FROM transactions a WHERE user_id=auth.uid()),'vatV2Snapshots','[]'::jsonb);
  SELECT get_ne_source_snapshot(2027);
  SET CONSTRAINTS ALL IMMEDIATE;`)
  assert.equal(actual.transactions,1)
  assert.equal(actual.asset.rule_year,2027);assert.equal(actual.asset.price_base_amount,59600)
  assert.equal(actual.asset.half_price_base_amount,29800);assert.equal(actual.asset.threshold_basis_amount,net)
  assert.equal(actual.asset.decision_type,capital?'capitalized':'immediate_expense_small_value')
  assert.equal(actual.asset.capitalized_amount,capital?expectedCost:0)
  assert.equal(actual.asset.expensed_amount,capital?0:expectedCost)
  assert.equal(actual.asset.deductible_vat_amount,expectedVat)
  assert.deepEqual(actual.journal,{[capital?'1220':'5410']:expectedCost,...(expectedVat?{'2641':expectedVat}:{}),'1930':-gross})
  const ne=validateNeSourceSnapshot(snapshot,owner,2027)
  assert.equal(ne.report.B4,capital?expectedCost:0);assert.equal(ne.report.R6,capital?0:expectedCost)
  assert.equal(ne.report.R11,capital?0:-expectedCost)
  const vatReport=calculateVatReportFromLoadedRows({userId:owner,startDate:'2027-01-01',endDate:'2027-12-31',rows:ledger})
  assert.equal(vatReport.status,'ready');assert.equal(vatReport.report.fields['48'],expectedVat)
  const dashboard=calculateDashboard(ne.calculationSources.annualBalances,30,
    {utgaendeMoms:0,ingaendeMoms:expectedVat,momsNetto:-expectedVat,manualReviewRequired:false,manualReviewMessage:null})
  assert.equal(dashboard.kostnader,capital?0:expectedCost);assert.equal(dashboard.bankSaldo,-gross)
  result.push({deduction,rate,gross,net,expectedCost,expectedVat,capital,ne:ne.report,vat:vatReport.report.fields,dashboard,pass:true})
}

// Annual plan + supported signature/amount-checked writes in one rollback
// transaction. Reviewed confirmation's exclusive gate requires its own transaction;
// its unchanged lifecycle/concurrency evidence is reused, not bypassed here.
// At 29 800 full writeoff; 29 800.01 * 30% = 8 940.00, remaining 20 860.01.
const depreciation=[]
for(const [gross,rate,deduction,basis,amount] of [
  [29800,0,'none',29800,29800],[29800.01,0,'none',29800.01,8940],
  [37250,25,'full',29800,29800],[37250,25,'none',37250,11175],
]) {
  const owner=uuid(),p=payload(gross,rate,deduction,2027,'more_than_three_years_or_unknown')
  assert.equal(calculateK1CollectiveDepreciation({depreciationBasis:basis,taxRules:rules}).depreciationAmount,amount)
  const [out,ledger,snapshot]=run(seedRules+sql+seed(owner,deduction)+auth(owner)+`
    DO $annual$ DECLARE p jsonb;r jsonb;s jsonb;a jsonb;again jsonb;BEGIN ${book(p)}
    s:=get_fixed_asset_depreciation_preview(2027);
    a:=jsonb_build_object('fiscal_year',2027,'year_start','2027-01-01','year_end','2027-12-31',
      'normal_calendar_year_confirmed',true,'all_purchases_complete',true,'expected_signature',s->>'signature',
      'expected_amount',s->'depreciation_amount');
    IF s#>>'{review,contract}' IS DISTINCT FROM 'annual-depreciation-review-v1' THEN RAISE EXCEPTION 'missing annual review'; END IF;
    r:=book_fixed_asset_depreciation_checked(a); again:=book_fixed_asset_depreciation_checked(a);
    IF r->>'success'<>'true' OR again->>'transaction_id' IS DISTINCT FROM r->>'transaction_id' THEN RAISE EXCEPTION 'annual/replay %',r; END IF;
    END $annual$;
    SELECT jsonb_build_object('run',(SELECT to_jsonb(a) FROM fixed_asset_depreciation_runs a WHERE user_id=auth.uid()),
      'journal',(SELECT jsonb_object_agg(account_number,debit-credit) FROM journal_entries WHERE user_id=auth.uid() AND account_number='7830'));
    SELECT jsonb_build_object('journalRows',(SELECT jsonb_agg(a) FROM journal_entries a WHERE user_id=auth.uid()),
      'transactions',(SELECT jsonb_agg(a) FROM transactions a WHERE user_id=auth.uid()),'vatV2Snapshots','[]'::jsonb);
    SELECT get_ne_source_snapshot(2027); SET CONSTRAINTS ALL IMMEDIATE;`)
  assert.equal(out.run.basis_amount,basis);assert.equal(out.run.depreciation_amount,amount)
  assert.equal(out.run.rule_year,2027);assert.deepEqual(out.journal,{'7830':amount})
  const vatReport=calculateVatReportFromLoadedRows({userId:owner,startDate:'2027-01-01',endDate:'2027-12-31',rows:ledger})
  assert.equal(vatReport.status,'ready');assert.equal(vatReport.report.fields['48'],deduction==='full'?7450:0)
  const ne=validateNeSourceSnapshot(snapshot,owner,2027)
  assert.equal(ne.report.B4,basis-amount);assert.equal(ne.report.R10,amount);assert.equal(ne.report.R11,-amount)
  const dashboard=calculateDashboard(ne.calculationSources.annualBalances,30,
    {utgaendeMoms:0,ingaendeMoms:deduction==='full'?7450:0,momsNetto:deduction==='full'?-7450:0,manualReviewRequired:false,manualReviewMessage:null})
  assert.equal(dashboard.kostnader,amount);assert.equal(dashboard.bokfortResultat,-amount);assert.equal(dashboard.bankSaldo,-gross)
  depreciation.push({gross,rate,deduction,basis,amount,out,vatReport:vatReport.report.fields,dashboard,ne:ne.report})
}

const regressions=[]
// Previous years retain their own rule: 29 700 is capitalized in 2026 but is
// small value in 2027. Existing 2026 asset: 42 500 - 12 750 = 29 750;
// in 2027 this qualifies for full collective writeoff, without rewriting 2026.
{
  const owner=uuid(),other=uuid(),p=payload(53125,25,'full',2026,'more_than_three_years_or_unknown')
  const [oldRules,newRules,carry,isolation]=run(seedRules+`
    SELECT jsonb_agg(t ORDER BY tax_year) FROM tax_rule_parameters t;`+sql+`
    SELECT jsonb_agg(t ORDER BY tax_year) FROM tax_rule_parameters t WHERE tax_year<2027;
    DO $conflict$ BEGIN
      BEGIN ${sql} RAISE EXCEPTION 'expected duplicate-year rejection';
      EXCEPTION WHEN unique_violation THEN NULL; END;
    END $conflict$;`+seed(owner)+seed(other)+auth(owner)+`
    DO $carry$ DECLARE p jsonb;r jsonb;s jsonb;a jsonb;old_asset jsonb;old_run jsonb;BEGIN
      ${book(p)}
      s:=get_fixed_asset_depreciation_preview(2026);
      a:=jsonb_build_object('fiscal_year',2026,'year_start','2026-01-01','year_end','2026-12-31',
        'normal_calendar_year_confirmed',true,'all_purchases_complete',true,'expected_signature',s->>'signature','expected_amount',s->'depreciation_amount');
      r:=book_fixed_asset_depreciation_checked(a);
      IF (r->>'depreciation_amount')::numeric<>12750 THEN RAISE EXCEPTION '2026 oracle %',r; END IF;
      SELECT to_jsonb(t) INTO old_asset FROM fixed_assets t WHERE user_id=auth.uid();
      SELECT to_jsonb(t) INTO old_run FROM fixed_asset_depreciation_runs t WHERE user_id=auth.uid() AND fiscal_year=2026;
      s:=get_fixed_asset_depreciation_preview(2027);
      IF (s->>'basis_amount')::numeric<>29750 OR (s->>'depreciation_amount')::numeric<>29750 THEN RAISE EXCEPTION '2027 carry %',s; END IF;
      a:=jsonb_build_object('fiscal_year',2027,'year_start','2027-01-01','year_end','2027-12-31',
        'normal_calendar_year_confirmed',true,'all_purchases_complete',true,'expected_signature',s->>'signature','expected_amount',s->'depreciation_amount');
      r:=book_fixed_asset_depreciation_checked(a);
      IF old_asset IS DISTINCT FROM (SELECT to_jsonb(t) FROM fixed_assets t WHERE user_id=auth.uid()) OR
         old_run IS DISTINCT FROM (SELECT to_jsonb(t) FROM fixed_asset_depreciation_runs t WHERE user_id=auth.uid() AND fiscal_year=2026)
      THEN RAISE EXCEPTION 'historical asset or depreciation changed'; END IF;
      BEGIN PERFORM get_tax_rule_parameters_for_year(2028); RAISE EXCEPTION 'unexpected fallback';
      EXCEPTION WHEN check_violation THEN IF SQLERRM NOT LIKE '%2028%' THEN RAISE; END IF; END;
    END $carry$;
    SELECT jsonb_build_object('runs',(SELECT jsonb_agg(t ORDER BY fiscal_year) FROM fixed_asset_depreciation_runs t WHERE user_id=auth.uid()),
      'asset',(SELECT to_jsonb(t) FROM fixed_assets t WHERE user_id=auth.uid()));
    RESET ROLE; ${auth(other)}
    SELECT jsonb_build_object('assets',(SELECT count(*) FROM fixed_assets WHERE user_id='${owner}'),
      'runs',(SELECT count(*) FROM fixed_asset_depreciation_runs WHERE user_id='${owner}'),
      'journal',(SELECT count(*) FROM journal_entries WHERE user_id='${owner}'));
    SET CONSTRAINTS ALL IMMEDIATE;`)
  assert.deepEqual(newRules,oldRules)
  assert.deepEqual(isolation,{assets:0,runs:0,journal:0})
  assert.equal(carry.asset.rule_year,2026);assert.equal(carry.asset.half_price_base_amount,29600)
  assert.deepEqual(carry.runs.map(r=>[r.fiscal_year,r.depreciation_amount,r.half_price_base_amount]),[[2026,12750,29600],[2027,29750,29800]])
  for(const [year,pbb,half] of [[2025,58800,29400],[2026,59200,29600]]) {
    const old={...rules,taxYear:year,priceBaseAmount:pbb,halfPriceBaseAmount:half}
    assert.equal(calculateFixedAssetDecision({grossAmount:29700,vatRate:0,vatDeductionEntitlement:'none'},old).status,'needs_useful_life')
  }
  assert.equal(calculateFixedAssetDecision({grossAmount:29700,vatRate:0,vatDeductionEntitlement:'none'},rules).status,'ready')
  regressions.push({name:'old rules, collision rejection, 2026 asset carry, 2028 fail closed, owner isolation',carry,isolation})
}
for(const deduction of ['full','none']) {
  const owner=uuid(),first=payload(18625,25,deduction),second=payload(18625,25,deduction,2027,'more_than_three_years_or_unknown'),short=payload(50000,25,deduction,2027,'max_three_years')
  const cost=deduction==='full'?14900:18625
  const [group,shortLife]=run(seedRules+sql+seed(owner,deduction)+auth(owner)+`
    DO $group$ DECLARE p jsonb;r jsonb;id uuid;BEGIN ${book(first)}
      id:=(r->>'asset_id')::uuid;p:=${j(second)}||jsonb_build_object('connection_assessment','connected','connected_asset_ids',jsonb_build_array(id),
        'acquisition_group_name','KAN158 package','expected_prior_asset_ids',jsonb_build_array(id),
        'expected_threshold_basis_amount',29800,'expected_reclassification_amount',${cost});
      p:=p||jsonb_build_object('review_version',1,'expected_review',preview_fixed_asset_acquisition(p-'idempotency_key'));
      r:=book_fixed_asset_acquisition_atomic(p);
      IF r->>'success'<>'true' THEN RAISE EXCEPTION 'group rejection %',r; END IF;
    END $group$;
    SELECT jsonb_build_object('capitalized',(SELECT sum(capitalized_amount) FROM fixed_assets WHERE user_id=auth.uid()),
      'reclass',(SELECT jsonb_object_agg(e.account_number,e.debit-e.credit) FROM journal_entries e JOIN transactions t ON t.id=e.transaction_id WHERE e.user_id=auth.uid() AND t.source='fixed_asset_reclassification'));
    DO $short$ DECLARE p jsonb;r jsonb;BEGIN ${book(short)} END $short$;
    SELECT jsonb_build_object('decision',decision_type,'cost',expensed_amount,'vat',deductible_vat_amount)
      FROM fixed_assets WHERE user_id=auth.uid() AND name='KAN158 synthetic equipment' AND taxable_base_amount=40000;
    SET CONSTRAINTS ALL IMMEDIATE;`)
  assert.deepEqual(group,{capitalized:2*cost,reclass:{'1220':cost,'5410':-cost}})
  assert.deepEqual(shortLife,{decision:'immediate_expense_short_life',cost:deduction==='full'?40000:50000,vat:deduction==='full'?10000:0})
  regressions.push({deduction,group,shortLife})
}
const after=read("SELECT jsonb_build_object('rules',(SELECT count(*) FROM tax_rule_parameters),'assets',(SELECT count(*) FROM fixed_assets),'journals',(SELECT count(*) FROM journal_entries),'functions',(SELECT jsonb_object_agg(oid::regprocedure::text,md5(pg_get_functiondef(oid))) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('fixed_asset_acquisition_plan_v1','book_fixed_asset_acquisition_atomic','book_fixed_asset_acquisition_atomic_unchecked_kan54','inventory_depreciation_state','get_fixed_asset_depreciation_preview','book_fixed_asset_depreciation_checked','close_year_atomic')));")[0]
assert.deepEqual(after,before,'All tests must roll back and retain original function definitions')
fs.mkdirSync('coverage/kan158',{recursive:true})
fs.writeFileSync('coverage/kan158/economic.json',JSON.stringify({before,missing,result,depreciation,regressions,after},null,2)+'\n')
console.log(`KAN-158 PASS: missing rule, ${result.length} purchase boundaries, ${depreciation.length} annual plans + checked writes, replay, VAT/NE/dashboard and rollback. Evidence coverage/kan158/economic.json`)
