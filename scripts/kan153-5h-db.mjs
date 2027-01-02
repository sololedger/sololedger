// Historical KAN-153 5H fixtures (including 1250 kr and year-end booking).
// KAN-162 current independent oracle: test-kan162-db/safety/yearlock/locks.mjs.
// Do not use this frozen pre-KAN162 parity harness as current accounting approval.
// Only the approved disposable 5D database. No credential contents are accessed.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import { loadTarget, q, j, auth, call, saveNew } from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_5H_GO,'periodized-review-implementation')
const target=loadTarget()
assert.equal(target.m.database,'sololedger_kan153_5d_20261223_9eb8acbc');assert.equal(target.m.oid,'111848')
assert.equal(target.m.marker,'KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d')
export const {m,read,query}=target
export {q,j,auth,call,saveNew,randomUUID}
export function evidence(kind){const d='coverage/kan153-5H/'+kind+'-'+randomUUID();fs.mkdirSync(d,{recursive:true});return d}
export function fixture(o={}) {
 const u=randomUUID(),type='5h-'+u,email='5h-'+u+'@example.invalid'
 const p={idempotency_key:randomUUID(),date:'2026-09-15',future_date:'2027-01-01',description:'KAN153 5H syntetisk periodisering',amount:1250,type,vat_rate:25,input_vat_deduction_entitlement:'profile_default',file_url:null,...o.payload}
 if(o.attachment)p.file_url=o.attachment==='foreign'?'00000000-0000-4000-8000-000000000000/foreign.pdf':u+'/reference.pdf'
 query(`BEGIN;INSERT INTO auth.users(id,email) VALUES(${q(u)},${q(email)});INSERT INTO profiles(id,email,company_name,vat_status,domestic_sales_vat_treatment,default_deduction_entitlement,vat_period_type,vat_management_from,foreign_purchase_reporting) VALUES(${q(u)},${q(email)},'KAN153 5H synthetic only',${q(o.vatStatus??'registered')},'taxable',${q(o.deduction??'full')},${o.vatStatus==='not_registered'?'NULL,NULL':"'year','2025-01-01'"},'not_required') ON CONFLICT(id) DO UPDATE SET company_name=excluded.company_name,vat_status=excluded.vat_status,domestic_sales_vat_treatment=excluded.domestic_sales_vat_treatment,default_deduction_entitlement=excluded.default_deduction_entitlement,vat_period_type=excluded.vat_period_type,vat_management_from=excluded.vat_management_from,foreign_purchase_reporting='not_required';
 INSERT INTO accounts(id,user_id,name,debit_account,credit_account,hidden_from_new_booking) VALUES(${q(type)},${q(u)},'Syntetisk periodiserad kostnad',${q(o.debit??'5420')},${q(o.credit??'1930')},${!!o.hidden});
 ${o.noPeriod?'':`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount,declared_at) VALUES(${q(u)},'2026-01-01','2026-12-31','year',${q(o.period??'open')},'sololedger',${o.period&&o.period!=='open'?'0':'NULL'},${o.period==='declared'?'now()':'NULL'});`}
 ${o.overlap?`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${q(u)},'2026-10-01','2026-12-31','quarter','open','sololedger');`:''}
 ${o.lockedYear?`INSERT INTO closed_years(user_id,year) VALUES(${q(u)},${o.lockedYear});`:''}
 ${o.attachment==='valid'?`INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('attachments',${q(p.file_url)},${q(u)},'{"syntheticOnly":true}');`:''}COMMIT;`)
 return {u,type,p,o}
}
export const withoutAttempt=p=>Object.fromEntries(Object.entries(p).filter(([k])=>!['idempotency_key','review_version','expected_review'].includes(k)))
export const preview=(p,u)=>read('BEGIN READ ONLY;'+auth(u)+call('preview_periodized_booking',{p_payload:withoutAttempt(p)})+'COMMIT;')[0]
export const reviewed=(p,r,key=p.idempotency_key)=>({...p,idempotency_key:key,review_version:1,expected_review:r})
export const confirm=(p,u)=>query('BEGIN;'+auth(u)+call('book_periodized_transaction_atomic',{p_payload:p})+'COMMIT;')[0]
export function snapshotSql(u){return `SELECT jsonb_build_object(
 'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t)-'created_at' ORDER BY date,description),'[]') FROM transactions t WHERE user_id=${q(u)}),
 'journal',(SELECT coalesce(jsonb_agg(to_jsonb(e)-'id'-'created_at' ORDER BY date,account_number,debit,credit,description),'[]') FROM journal_entries e WHERE user_id=${q(u)}),
 'history',(SELECT coalesce(jsonb_agg(to_jsonb(h)-'id'-'recorded_at'-'created_at' ORDER BY id),'[]') FROM accounting_attachment_history h WHERE user_id=${q(u)}),
 'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(u)}),
 'neClassifications',(SELECT coalesce(jsonb_agg(to_jsonb(n)-'id'-'created_at'-'updated_at'),'[]') FROM ne_sales_classifications n WHERE user_id=${q(u)}),
 'years',(SELECT jsonb_agg(jsonb_build_object('year',y,'annual',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_period_account_balances(make_date(y,1,1),make_date(y,12,31))),'cumulative',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_cumulative_account_balances(make_date(y,12,31))),'ne',get_ne_sales_summary(y)) ORDER BY y) FROM generate_series(2026,2028) y));`}
export const snapshot=u=>read('BEGIN READ ONLY;'+auth(u)+snapshotSql(u)+'COMMIT;')[0]
export function canonical(value,s){let str=JSON.stringify(value);for(const [i,t] of (s?.transactions??[]).entries()){str=str.replaceAll(t.id,'transaction-'+i);if(t.periodization_group_id)str=str.replaceAll(t.periodization_group_id,'periodization-group')};return JSON.parse(str)}
export function census(u){return read(`SELECT jsonb_build_object('transactions',(SELECT count(*) FROM transactions WHERE user_id=${q(u)}),'journal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(u)}),'history',(SELECT count(*) FROM accounting_attachment_history WHERE user_id=${q(u)}),'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(u)}),'receipts',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(u)}));`)[0]}
