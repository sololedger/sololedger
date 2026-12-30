// Explicitly authorized 5L; only the preserved disposable 5D database.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {loadTarget,q,j,auth,call,saveNew,identitySql} from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_5L_GO,'asset-review-implementation')
const target=loadTarget()
assert.equal(target.m.database,'sololedger_kan153_5d_20261223_9eb8acbc');assert.equal(target.m.oid,'111848')
assert.equal(target.m.marker,'KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d')
export const {m,read,query}=target
export {q,j,auth,call,saveNew,identitySql,randomUUID}
export function evidence(kind){const d='coverage/kan153-5L/'+kind+'-'+randomUUID();fs.mkdirSync(d,{recursive:true});return d}
export const withoutAttempt=p=>Object.fromEntries(Object.entries(p).filter(([k])=>!['idempotency_key','review_version','expected_review'].includes(k)))
export function fixture(o={}) {
 const u=randomUUID(),type='5l-'+u,email=type+'@example.invalid',deduction=o.deduction??'full'
 query(`BEGIN;INSERT INTO auth.users(id,email) VALUES(${q(u)},${q(email)});UPDATE profiles SET email=${q(email)},company_name='KAN153 5L synthetic only',vat_status='registered',domestic_sales_vat_treatment='taxable',default_deduction_entitlement=${q(o.profileDeduction??deduction)},vat_period_type='year',vat_management_from='2025-01-01' WHERE id=${q(u)};
 INSERT INTO accounts(id,user_id,name,debit_account,credit_account) VALUES(${q(type)},${q(u)},'Syntetiskt företagskonto','5410','1930'),(${q(type+'-private')},${q(u)},'Egen insättning','1930','2018');
 INSERT INTO company_payment_account_roles(user_id,role,account_number) VALUES(${q(u)},'business_payment_account','1930'),(${q(u)},'owner_private_payment','2018');
 ${o.noPeriod?'':`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount,declared_at) VALUES(${q(u)},'2026-01-01','2026-12-31','year',${q(o.period??'open')},'sololedger',${o.period&&o.period!=='open'?'0':'NULL'},${o.period==='declared'?'now()':'NULL'});`}COMMIT;`)
 const p={date:'2026-09-15',description:'KAN153 5L syntetisk utrustning',supplier_country:'SE',idempotency_key:randomUUID(),payment_account_role:o.role??'business_payment_account',vat_deduction_entitlement:deduction,booking_contract_version:'kan62-rule-contract-v1',expected_threshold_basis_amount:o.net??1000,expected_prior_asset_ids:[],expected_reclassification_amount:0,gross_amount:o.gross??Math.round((o.net??1000)*(1+(o.rate??25)/100)*100)/100,vat_rate:o.rate??25,connection_assessment:'standalone',acquisition_group_id:null,acquisition_group_name:null,connected_asset_ids:[],planned_group_basis_amount:null,useful_life_answer:o.life??null,...o.payload}
 if(o.group){
  const first={...p,date:'2026-08-01',description:'Tidigare del',idempotency_key:randomUUID(),gross_amount:12500,vat_rate:25,expected_threshold_basis_amount:10000,useful_life_answer:o.shortPrior?'max_three_years':null,connection_assessment:'standalone'}
  const prior=query('BEGIN;'+auth(u)+call('book_fixed_asset_acquisition_atomic',{p_payload:first})+'COMMIT;')[0]
  p.connection_assessment='connected';p.acquisition_group_name='Syntetiskt paket';p.connected_asset_ids=[prior.asset_id];p.expected_prior_asset_ids=[prior.asset_id];p.expected_threshold_basis_amount=(o.net??30000)+(o.shortPrior?0:10000);p.gross_amount=o.gross??(o.net??30000)*1.25;p.useful_life_answer=o.life??'more_than_three_years_or_unknown';p.expected_reclassification_amount=o.shortPrior?0:deduction==='full'?10000:12500
 }
 if(o.lockedYear)query(`INSERT INTO closed_years(user_id,year) VALUES(${q(u)},${o.lockedYear});`)
 return {u,type,p,o}
}
export const preview=(p,u)=>read('BEGIN READ ONLY;'+auth(u)+call('preview_fixed_asset_acquisition',{p_payload:withoutAttempt(p)})+'COMMIT;')[0]
export const reviewed=(p,r,key=p.idempotency_key)=>({...p,idempotency_key:key,review_version:1,expected_review:r})
export const confirm=(p,u)=>query('BEGIN;'+auth(u)+call('book_fixed_asset_acquisition_atomic',{p_payload:p})+'COMMIT;')[0]
export function snapshotSql(u){return `SELECT jsonb_build_object(
 'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t)-'id'-'created_at' ORDER BY date,description),'[]') FROM transactions t WHERE user_id=${q(u)}),
 'journal',(SELECT coalesce(jsonb_agg(to_jsonb(e)-'id'-'transaction_id'-'created_at' ORDER BY date,account_number,debit,credit,description),'[]') FROM journal_entries e WHERE user_id=${q(u)}),
 'assets',(SELECT coalesce(jsonb_agg(to_jsonb(a)-'id'-'created_at'-'acquisition_transaction_id'-'audit_snapshot'-'acquisition_group_id'-'connected_acquisition_key' ORDER BY acquisition_date,name),'[]') FROM fixed_assets a WHERE user_id=${q(u)}),
 'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(u)}),
 'annual',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_period_account_balances('2026-01-01','2026-12-31')),
 'cumulative',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_cumulative_account_balances('2026-12-31')),
 'ne',get_ne_sales_summary(2026));`}
export const snapshot=u=>read('BEGIN READ ONLY;'+auth(u)+snapshotSql(u)+'COMMIT;')[0]
export const census=u=>read(`SELECT jsonb_build_object('tx',(SELECT count(*) FROM transactions WHERE user_id=${q(u)}),'journal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(u)}),'native',(SELECT count(*) FROM fixed_asset_acquisition_idempotency WHERE user_id=${q(u)}),'closed',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(u)}),'assets',(SELECT count(*) FROM fixed_assets WHERE user_id=${q(u)}),'groups',(SELECT count(*) FROM fixed_asset_acquisition_groups WHERE user_id=${q(u)}),'events',(SELECT count(*) FROM fixed_asset_events WHERE user_id=${q(u)}),'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(u)}),'objects',(SELECT count(*) FROM storage.objects WHERE name LIKE ${q(u+'/%')}));`)[0]
