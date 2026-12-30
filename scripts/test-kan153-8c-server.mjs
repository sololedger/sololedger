import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {fixture,context,request,execute,rpc,query,read,auth,call,q,j,randomUUID,evidence,saveNew,m} from './kan153-8c-db.mjs'
const dir=evidence('server'),checks=[],users=[]
const purchasePlan=(u,p)=>{const a={...p};delete a.idempotency_key;return rpc(u,'preview_fixed_asset_acquisition',{p_payload:a},true)}
const pass=(name,value=true)=>{checks.push({name,value});saveNew(dir+'/group-'+checks.length+'.json',{name,value});console.log('PASS '+name)}
function economic(u){return read(`SELECT jsonb_build_object('tx',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM transactions x WHERE user_id=${q(u)}),'journal',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM journal_entries x WHERE user_id=${q(u)}),'vat',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM vat_periods x WHERE user_id=${q(u)}),'sequence',(SELECT jsonb_agg(to_jsonb(x)) FROM ver_nr_sequences x WHERE user_id=${q(u)}),'invoices',(SELECT count(*) FROM customer_invoices WHERE user_id=${q(u)}),'supplier',(SELECT count(*) FROM supplier_year_end_invoices WHERE user_id=${q(u)}));`)[0]}
const capture=(u,sql)=>query(`BEGIN;${auth(u)}DO $t$ DECLARE r jsonb;BEGIN BEGIN ${sql}r:=jsonb_build_object('ok',true);EXCEPTION WHEN OTHERS THEN r:=jsonb_build_object('ok',false,'code',SQLSTATE,'message',SQLERRM);END;PERFORM set_config('kan153.status_test',r::text,true);END $t$;SELECT current_setting('kan153.status_test')::jsonb;ROLLBACK;`)[0]
const deny=(u,p)=>{const r=capture(u,'PERFORM public.'+(p.operation==='reactivate'?'reactivate_fixed_asset_atomic':'retire_fixed_asset_checked')+'('+j(p)+');');assert.equal(r.ok,false);return r}
const make=opts=>{const f=fixture(opts);f.id=f.purchases[0].result.asset_id;users.push(f.u);return f}
function retired(opts={},legacy=false){const f=make(opts);if(legacy)rpc(f.u,'retire_fixed_asset_atomic',{p_asset_id:f.id,p_retirement_date:'2026-12-31',p_reason:'Äldre felmarkering'});else execute(f.u,request(context(f.u,f.id),'retire','Felaktigt avslut'));return f}
for(const deduction of ['full','none']){const short=false;
 const f=retired({net:short?40000:10000,deduction,...(short?{}:{})},true)
 // Use a real short-life purchase for that branch, not mutation of a capitalized row.
 if(short){assert.equal(context(f.u,f.id).allowed,false);continue}
 const before=economic(f.u),c=context(f.u,f.id),p=request(c),r=execute(f.u,p)
 assert(r.success);assert.deepEqual(economic(f.u),before);assert.equal(context(f.u,f.id).basis.asset.retired_at,null)
 assert.deepEqual(execute(f.u,p),r);assert.deepEqual(rpc(f.u,'get_fixed_asset_status_receipt',{p_payload:p},true),r)
 const second=request(context(f.u,f.id),'retire','Nytt avsiktligt avslut');execute(f.u,second)
 assert.deepEqual(execute(f.u,p),r,'old receipt remains exact after a later cycle')
 const p2=request(context(f.u,f.id));execute(f.u,p2)
 assert.deepEqual(economic(f.u),before)
 const old=capture(f.u,`PERFORM public.retire_fixed_asset_atomic(${q(f.id)},'2026-12-31','sent old request');`);assert.equal(old.ok,false)
 assert.match(old.message,/återaktiverats/)
 assert.equal(deny(f.u,{...p,request_key:randomUUID()}).ok,false)
 assert.equal(deny(f.u,{...p,reason:'Annat underlag'}).ok,false)
 pass(deduction+': legacy retirement, two cycles, exact receipt/replay, old-call fence and unchanged economics',{owner:f.u,receipt:r})
}
// Dedicated real short-life purchase using the original purchase RPC.
{
 const f=make(),p={...f.purchases[0].p,idempotency_key:randomUUID(),description:'Kort livslängd',gross_amount:50000,expected_threshold_basis_amount:40000,useful_life_answer:'max_three_years'}
 const a=rpc(f.u,'book_fixed_asset_acquisition_atomic',{p_payload:p});assert.equal(a.decision_type,'immediate_expense_short_life')
 execute(f.u,request(context(f.u,a.asset_id),'retire','Felaktigt avslut korttidsinventarie'));const before=economic(f.u)
 execute(f.u,request(context(f.u,a.asset_id)));assert.deepEqual(economic(f.u),before);pass('Short-life decision supported without changed journal')
}
const f=retired(),other=make(),p=request(context(f.u,f.id)),original=economic(f.u)
for(const change of [p=>p.reason='',p=>p.reason=' ',p=>p.reason='a'.repeat(501),p=>p.date='2026-01-01',p=>p.date='2026-02-31',p=>p.contract='unknown',p=>p.extra=true,p=>p.expected_cycle=randomUUID(),p=>p.expected_basis.asset.name='changed',p=>p.asset_id=other.id]){const bad=structuredClone(p);change(bad);deny(f.u,bad);assert.deepEqual(economic(f.u),original)}
assert.equal(deny(other.u,p).ok,false)
const stranger=capture(other.u,`PERFORM public.get_fixed_asset_status_context(${q(f.id)});`);assert.equal(stranger.ok,false)
assert.deepEqual(rpc(other.u,'get_fixed_asset_status_receipt',{p_payload:p},true),{found:false})
pass('Malformed request, required reason, dates, wrong version/fields, stale basis and owner isolation')
for(const year of [2025,2026,2027,2028]){
 const x=retired({year:2025});const p=request(context(x.u,x.id),'reactivate','Rätta felaktig markering','2027-12-31')
 query(`INSERT INTO closed_years(user_id,year) VALUES(${q(x.u)},${year});`)
 assert.equal(context(x.u,x.id).allowed,false);deny(x.u,p)
}
pass('Acquisition, intervening, action and later closed years deny')
{
 const before=context(f.u,f.id),fail=query(`BEGIN;CREATE FUNCTION pg_temp.fail_8c() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.user_id=${q(f.u)}::uuid AND NEW.event_type='reactivation' THEN RAISE EXCEPTION '8C injected event failure'; END IF;RETURN NEW;END $f$;CREATE TRIGGER z_fail_8c BEFORE INSERT ON fixed_asset_events FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_8c();${auth(f.u)}DO $t$ BEGIN BEGIN PERFORM public.reactivate_fixed_asset_atomic(${j(p)});RAISE EXCEPTION 'Unexpected success' USING ERRCODE='XX999';EXCEPTION WHEN raise_exception THEN NULL;END;END $t$;RESET ROLE;SELECT jsonb_build_object('status',(SELECT status FROM fixed_assets WHERE id=${q(f.id)}),'events',(SELECT count(*) FROM fixed_asset_events WHERE asset_id=${q(f.id)}));ROLLBACK;`)[0]
 assert.equal(fail.status,'retired');assert.equal(fail.events,before.basis.events.length);assert.deepEqual(context(f.u,f.id),before);pass('Late event failure rolls back status and history atomically')
}
execute(f.u,p)
for(const sql of [`UPDATE public.fixed_assets SET status='retired' WHERE id=${q(f.id)};`,`UPDATE public.fixed_asset_events SET amount=1 WHERE asset_id=${q(f.id)};`,`DELETE FROM public.fixed_asset_events WHERE asset_id=${q(f.id)};`])assert.equal(capture(f.u,sql).ok,false)
const defs=JSON.parse(fs.readFileSync('coverage/kan153-8C/prepare-39c865d9-c325-49da-a38a-209fae587c4f/functions-before.json')),now=read("SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'acl',proacl::text) ORDER BY oid::regprocedure::text) FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f';")[0]
for(const d of defs){const a=now.find(f=>f.signature===d.signature);assert.equal(a.acl,d.acl);if(d.signature!=='retire_fixed_asset_atomic(uuid,date,text)')assert.equal(a.definition,d.definition)}
for(const d of now.filter(f=>!defs.some(o=>o.signature===f.signature))){const api=/^(get_fixed_asset_status_|reactivate_fixed_asset_atomic|retire_fixed_asset_checked)/.test(d.signature);const r=read(`SELECT jsonb_build_object('anon',has_function_privilege('anon',${q(d.signature)},'EXECUTE'),'authenticated',has_function_privilege('authenticated',${q(d.signature)},'EXECUTE'),'service_role',has_function_privilege('service_role',${q(d.signature)},'EXECUTE'),'public',EXISTS(SELECT 1 FROM aclexplode((SELECT proacl FROM pg_proc WHERE oid=${q(d.signature)}::regprocedure)) WHERE grantee=0 AND privilege_type='EXECUTE'));`)[0];assert.deepEqual(r,{anon:false,authenticated:api,service_role:api,public:false})}
pass('Effective API/helper ACLs, direct writes, immutable events and all old unrelated definitions preserved')
const beforeDelete=context(f.u,f.id),deletion=query(`BEGIN;SELECT public.delete_user_data_atomic(${q(f.u)});SELECT jsonb_build_object('assets',(SELECT count(*) FROM fixed_assets WHERE user_id=${q(f.u)}),'events',(SELECT count(*) FROM fixed_asset_events WHERE user_id=${q(f.u)}),'tx',(SELECT count(*) FROM transactions WHERE user_id=${q(f.u)}),'journal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(f.u)}));ROLLBACK;`).at(-1)
assert.deepEqual(deletion,{assets:0,events:0,tx:0,journal:0});assert.deepEqual(context(f.u,f.id),beforeDelete)
const dry=fs.readFileSync('src/lib/adminDeleteDryRun.ts','utf8');assert(dry.includes("'fixed_asset_events'"));assert(dry.includes("'fixed_assets'"));pass('Existing atomic deletion removes new event domain; rollback restores original state; dry-run domain unchanged')
// Exercise the real report modules on the actual journal and database balances.
async function pure(path){const b=await build({entryPoints:[path],bundle:true,write:false,platform:'node',format:'esm'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))}
const[{calculateNeReport},{parseNeSalesSummary},{calculateDashboard},{aggregateVatReport}]=await Promise.all(['src/lib/neCalculation.ts','src/lib/neSalesClassification.ts','src/lib/calculations.ts','src/lib/vatReportAggregation.ts'].map(pure))
function reports(u){const data=read('BEGIN READ ONLY;'+auth(u)+`SELECT jsonb_build_object('annual',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_period_account_balances('2026-01-01','2026-12-31')),'cumulative',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_cumulative_account_balances('2026-12-31')),'ne',get_ne_sales_summary(2026),'tx',(SELECT jsonb_agg(to_jsonb(t)) FROM transactions t WHERE user_id=${q(u)}),'journal',(SELECT jsonb_agg(to_jsonb(t)) FROM journal_entries t WHERE user_id=${q(u)}));COMMIT;`)[0];const vat=aggregateVatReport({transactions:data.tx.map(t=>({...t,inReportPeriod:true})),journalRows:data.journal.map(r=>({transactionId:r.transaction_id,accountNumber:r.account_number,debit:Number(r.debit),credit:Number(r.credit),date:r.date,inReportPeriod:true})),vatV2Snapshots:[]});assert.equal(vat.status,'ready');return{vat,ne:calculateNeReport({annualBalances:data.annual,cumulativeBalances:data.cumulative,balanceSheetBalances:Object.fromEntries(Object.entries(data.cumulative).filter(([a])=>/^[12]/.test(a))),neSalesClassification:parseNeSalesSummary(data.ne)}),dashboard:calculateDashboard(data.annual,30,{utgaendeMoms:0,ingaendeMoms:vat.report.fields['48'],momsNetto:vat.report.fields['49'],manualReviewRequired:false,manualReviewMessage:null})}}
for(const deduction of ['full','none']){const x=retired({deduction}),before=reports(x.u),basis=read(`BEGIN READ ONLY;SELECT set_config('request.jwt.claim.sub',${q(x.u)},true);SELECT public.kan112_checklist_basis(2026);COMMIT;`)[0];execute(x.u,request(context(x.u,x.id)));assert.deepEqual(reports(x.u),before);assert.notDeepEqual(read(`BEGIN READ ONLY;SELECT set_config('request.jwt.claim.sub',${q(x.u)},true);SELECT public.kan112_checklist_basis(2026);COMMIT;`)[0],basis)}
pass('Actual VAT/NE/dashboard reports unchanged with full/no deduction; checklist basis changes')
// The old purchase plan must fail once the formerly retired asset is restored.
{
 const x=retired(),source=x.purchases[0].p,purchase={...source,idempotency_key:randomUUID(),date:'2026-12-31',description:'Paket efter återaktivering',gross_amount:37500,expected_threshold_basis_amount:40000,expected_prior_asset_ids:[x.id],expected_reclassification_amount:10000,connection_assessment:'connected',connected_asset_ids:[x.id],useful_life_answer:'more_than_three_years_or_unknown'}
 assert.equal(capture(x.u,`PERFORM public.preview_fixed_asset_acquisition(${j(purchase)});`).ok,false,'retired asset not selectable')
 execute(x.u,request(context(x.u,x.id)))
 const stale=purchasePlan(x.u,purchase);
 execute(x.u,request(context(x.u,x.id),'retire','Ny felmarkering'));
 const deniedPlan=rpc(x.u,'book_fixed_asset_acquisition_atomic',{p_payload:{...purchase,review_version:1,expected_review:stale}});assert.equal(deniedPlan.success,false);assert(deniedPlan.attempt_closed);
 execute(x.u,request(context(x.u,x.id)));purchase.idempotency_key=randomUUID();const plan=purchasePlan(x.u,purchase),r=rpc(x.u,'book_fixed_asset_acquisition_atomic',{p_payload:{...purchase,review_version:1,expected_review:plan}})
 assert(r.success);assert.equal(r.reclassification_amount,10000);assert.equal(context(x.u,x.id).allowed,false)
 const x2=retired(),solo={...x2.purchases[0].p,idempotency_key:randomUUID(),date:'2026-12-31',gross_amount:1250,expected_threshold_basis_amount:1000},old=purchasePlan(x2.u,solo)
 // This plan deliberately includes no affected asset: unrelated standalone facts remain valid.
 execute(x2.u,request(context(x2.u,x2.id)));assert(rpc(x2.u,'book_fixed_asset_acquisition_atomic',{p_payload:{...solo,review_version:1,expected_review:old}}).success)
 pass('Restored asset can be included in reviewed same-year package; existing reclassification books separately; unrelated plans remain valid',{package:r})
}
saveNew(dir+'/result.json',{status:'PASS',identity:m,checks,users});console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
