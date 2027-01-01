// Explicitly approved Staging-only synthetic cohort. Persistent evidence;
// never deletes/resets data or uses a real customer identity.
import assert from'node:assert/strict';import fs from'node:fs';import{randomUUID}from'node:crypto';import{build}from'esbuild';
import{resolve}from'node:path';import{pathToFileURL}from'node:url';
import{root,ref,raw,parse,read,verifyConnection,snapshotSql,q,j,auth}from'./db.mjs';
import{calculateDashboard}from'../../src/lib/calculations.ts';import{calculateVatReportFromLoadedRows}from'../../src/lib/vatReportService.ts';
// Reuse the existing annual-model test's isolated SDK boundary. These pure
// parsers do not use Auth/transport; any accidental SDK access must fail.
const bundle=await build({stdin:{contents:"export {validateNeSourceSnapshot} from './src/lib/neSourceSnapshot.ts';export {parseAnnualDepreciationPlan} from './src/lib/annualDepreciationReview.ts'",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm',plugins:[{name:'no-sdk-transport',setup(b){b.onResolve({filter:/supabaseClient$/},()=>({path:'sdk',namespace:'blocked'}));b.onLoad({filter:/.*/,namespace:'blocked'},()=>({contents:"export const supabase=new Proxy({},{get(){throw Error('Unexpected SDK access in scoped psql test')}})",loader:'js'}))}}]});
const parserPath=root+'/economic-parsers.mjs';if(fs.existsSync(parserPath))assert.deepEqual(fs.readFileSync(parserPath),bundle.outputFiles[0].contents);else fs.writeFileSync(parserPath,bundle.outputFiles[0].contents,{flag:'wx'});
const{validateNeSourceSnapshot,parseAnnualDepreciationPlan}=await import(pathToFileURL(resolve(parserPath)).href);
const deployed=JSON.parse(fs.readFileSync(root+'/deployment-verification.json'));assert.equal(deployed.status,'PASS');assert.equal(deployed.stagingSupabase,ref);assert.equal(deployed.sha,'7c1314b48891df124d501731fb4914682ea30522');
verifyConnection();const installed=JSON.parse(fs.readFileSync(root+'/cli-install.json'));assert.deepEqual(read(snapshotSql)[0],installed.after,'Schema/rules changed before scoped test');
const run='kan158-20270101-'+randomUUID().slice(0,8),cases=[];
// Hand-calculated oracle. Supplier VAT 7 450 in all six invoices.
for(const deduction of['full','none'])for(const [edge,gross,net,capital,annual]of[
 ['under',37249.99,29799.99,false,0],['at',37250,29800,true,deduction==='full'?29800:11175],['above',37250.01,29800.01,true,deduction==='full'?8940:11175],
])cases.push({label:deduction+'-'+edge,owner:randomUUID(),email:run+'-'+deduction+'-'+edge+'@example.invalid',deduction,gross,net,capital,annual,cost:deduction==='full'?net:gross,vat:deduction==='full'?7450:0,key:randomUUID()});
assert(!fs.existsSync(root+'/cohort.json'),'Cohort already exists; preserve evidence and stop');fs.writeFileSync(root+'/cohort.json',JSON.stringify({ref,run,revision:deployed.sha,cases},null,2)+'\n',{flag:'wx'});
const ids=cases.map(c=>q(c.owner)).join(',');assert.equal(read(`SELECT jsonb_build_object('n',count(*)) FROM auth.users WHERE id IN (${ids}) OR email LIKE ${q(run+'-%')};`)[0].n,0);
const seed=cases.map(c=>`INSERT INTO auth.users(id,email) VALUES(${q(c.owner)},${q(c.email)});
 UPDATE profiles SET company_name=${q(run+' '+c.label)},vat_status=${q(c.deduction==='full'?'registered':'not_registered')},domestic_sales_vat_treatment=${q(c.deduction==='full'?'taxable':'small_business_exempt')},default_deduction_entitlement=${q(c.deduction)},vat_period_type=${c.deduction==='full'?"'year'":'NULL'},vat_management_from=${c.deduction==='full'?"'2027-01-01'":'NULL'},foreign_purchase_reporting='not_required' WHERE id=${q(c.owner)};
 INSERT INTO company_payment_account_roles(user_id,role,account_number) VALUES(${q(c.owner)},'business_payment_account','1930');`).join('\n');
raw('BEGIN;'+seed+'SET CONSTRAINTS ALL IMMEDIATE;COMMIT;',false);
for(const c of cases){const s=read(`SELECT jsonb_build_object('id',p.id,'email',u.email,'company',p.company_name,'role',p.role,'deduction',p.default_deduction_entitlement,'assets',(SELECT count(*) FROM fixed_assets WHERE user_id=p.id),'transactions',(SELECT count(*) FROM transactions WHERE user_id=p.id)) FROM profiles p JOIN auth.users u ON u.id=p.id WHERE p.id=${q(c.owner)};`)[0];assert.deepEqual(s,{id:c.owner,email:c.email,company:run+' '+c.label,role:'user',deduction:c.deduction,assets:0,transactions:0})}
const rpc=(c,name,value,arg='p_payload')=>parse(raw(`BEGIN;${auth(c.owner)}SELECT public.${name}(${arg}=>${typeof value==='number'?value:j(value)});SET CONSTRAINTS ALL IMMEDIATE;COMMIT;`,false))[0];
function report(c){const[ledger,snapshot,asset]=parse(raw(`BEGIN READ ONLY;${auth(c.owner)}
 SELECT jsonb_build_object('journalRows',(SELECT jsonb_agg(a) FROM journal_entries a WHERE user_id=auth.uid()),'transactions',(SELECT jsonb_agg(a) FROM transactions a WHERE user_id=auth.uid()),'vatV2Snapshots','[]'::jsonb);
 SELECT get_ne_source_snapshot(2027);
 SELECT jsonb_agg(a) FROM fixed_assets a WHERE user_id=auth.uid();COMMIT;`,true));
 const ne=validateNeSourceSnapshot(snapshot,c.owner,2027),vat=calculateVatReportFromLoadedRows({userId:c.owner,startDate:'2027-01-01',endDate:'2027-12-31',rows:ledger});assert.equal(vat.status,'ready');
 const dashboard=calculateDashboard(ne.calculationSources.annualBalances,30,{utgaendeMoms:0,ingaendeMoms:c.vat,momsNetto:-c.vat,manualReviewRequired:false,manualReviewMessage:null});
 for(const t of ledger.transactions){const rows=ledger.journalRows.filter(r=>r.transaction_id===t.id);assert.equal(rows.reduce((n,r)=>n+Math.round(r.debit*100)-Math.round(r.credit*100),0),0)}
 return{ledger,ne:ne.report,vat:vat.report.fields,dashboard,asset};
}
const results=[];
for(const c of cases){
 const p={idempotency_key:c.key,date:'2027-01-01',description:run+' '+c.label,supplier_country:'SE',payment_account_role:'business_payment_account',vat_deduction_entitlement:c.deduction,booking_contract_version:'kan62-rule-contract-v1',gross_amount:c.gross,vat_rate:25,expected_threshold_basis_amount:c.net,expected_prior_asset_ids:[],expected_reclassification_amount:0,connection_assessment:'standalone',useful_life_answer:c.capital?'more_than_three_years_or_unknown':null};
 const previewInput={...p};delete previewInput.idempotency_key;const preview=rpc(c,'preview_fixed_asset_acquisition',previewInput),request={...p,review_version:1,expected_review:preview};
 const purchase=rpc(c,'book_fixed_asset_acquisition_atomic',request);assert.equal(purchase.success,true,JSON.stringify(purchase));const replay=rpc(c,'book_fixed_asset_acquisition_atomic',request);assert.equal(replay.transaction_id,purchase.transaction_id);assert.equal(replay.idempotent_replay,true);
 const before=report(c);assert.equal(before.ledger.transactions.length,1);assert.equal(before.asset.length,1);const a=before.asset[0];assert.equal(a.rule_year,2027);assert.equal(a.half_price_base_amount,29800);assert.equal(a.rule_version,'k1-fixed-assets-pbb-v1-2027');assert.equal(a.capitalized_amount,c.capital?c.cost:0);assert.equal(a.expensed_amount,c.capital?0:c.cost);assert.equal(a.deductible_vat_amount,c.vat);
 const journal=Object.fromEntries(before.ledger.journalRows.map(r=>[r.account_number,r.debit-r.credit]));assert.deepEqual(journal,{[c.capital?'1220':'5410']:c.cost,...(c.vat?{'2641':c.vat}:{}),'1930':-c.gross});
 assert.equal(before.ne.B4,c.capital?c.cost:0);assert.equal(before.ne.R6,c.capital?0:c.cost);assert.equal(before.vat['48'],c.vat);assert.equal(before.dashboard.bankSaldo,-c.gross);
 const annualPreview=rpc(c,'get_fixed_asset_depreciation_preview',2027,'p_fiscal_year');let annual=null;
 if(c.capital){assert.equal(annualPreview.status,'ready');assert.equal(annualPreview.depreciation_amount,c.annual);parseAnnualDepreciationPlan(annualPreview.review,c.owner,2027);
  const ar={fiscal_year:2027,year_start:'2027-01-01',year_end:'2027-12-31',normal_calendar_year_confirmed:true,all_purchases_complete:true,expected_signature:annualPreview.signature,expected_amount:c.annual,review_version:1,expected_review:annualPreview.review};
  annual=rpc(c,'book_fixed_asset_depreciation_checked',ar);assert.equal(annual.success,true);const again=rpc(c,'book_fixed_asset_depreciation_checked',ar);assert.equal(again.transaction_id,annual.transaction_id);
 }else assert.equal(annualPreview.status,'empty');
 const after=report(c);assert.equal(after.ledger.transactions.length,c.capital?2:1);assert.equal(after.ne.B4,c.capital?Math.round((c.cost-c.annual)*100)/100:0);assert.equal(after.ne.R6,c.capital?0:c.cost);assert.equal(after.ne.R10,c.annual);assert.equal(after.ne.R11,-(c.capital?c.annual:c.cost));assert.deepEqual(after.vat,before.vat);assert.equal(after.dashboard.bankSaldo,before.dashboard.bankSaldo);assert.equal(after.dashboard.kostnader,c.capital?c.annual:c.cost);
 if(c.capital){const rows=after.ledger.journalRows.filter(r=>r.transaction_id===annual.transaction_id);assert.deepEqual(Object.fromEntries(rows.map(r=>[r.account_number,r.debit-r.credit])),{'7830':c.annual,'1220':-c.annual})}
 const entry={label:c.label,owner:c.owner,oracle:{gross:c.gross,net:c.net,cost:c.cost,vat:c.vat,capital:c.capital,annual:c.annual},purchase,annual,before,after,status:'PASS'};results.push(entry);fs.writeFileSync(root+'/economic-progress.json',JSON.stringify({ref,run,results},null,2)+'\n');console.log('PASS '+c.label+' journal/VAT/NE/dashboard/replay'+(c.capital?' + reviewed annual confirmation in separate transactions':''));
}
const other=cases.slice(1).map(c=>q(c.owner)).join(',');const isolation=parse(raw(`BEGIN READ ONLY;${auth(cases[0].owner)}SELECT jsonb_build_object('assets',(SELECT count(*) FROM fixed_assets WHERE user_id IN (${other})),'journal',(SELECT count(*) FROM journal_entries WHERE user_id IN (${other})),'runs',(SELECT count(*) FROM fixed_asset_depreciation_runs WHERE user_id IN (${other})));COMMIT;`,true))[0];assert.deepEqual(isolation,{assets:0,journal:0,runs:0});
assert.deepEqual(read(snapshotSql)[0],installed.after,'Rules/schema/history changed during scoped economic test');
const out={status:'PASS',ref,run,revision:deployed.sha,deployment:deployed.deployment.id,results,isolation,syntheticUsers:6,persistentSyntheticEvidence:true,realCustomerRowsReadOrChanged:false,limitations:'RPCs executed as authenticated synthetic owners via verified psql; no new hosted Auth/browser session lifecycle proof'};fs.writeFileSync(root+'/economic-result.json',JSON.stringify(out,null,2)+'\n',{flag:'wx'});console.log(JSON.stringify({status:'PASS',groups:6,reviewedAnnualWrites:4,isolation:'PASS',run,syntheticCohortPreserved:true}));
