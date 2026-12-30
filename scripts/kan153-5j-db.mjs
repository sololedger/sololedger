// Explicitly authorized 5J; only the preserved disposable 5D database.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {randomUUID} from 'node:crypto'
import {loadTarget,q,j,auth,call,saveNew,identitySql} from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_5J_GO,'foreign-review-implementation')
const target=loadTarget()
assert.equal(target.m.database,'sololedger_kan153_5d_20261223_9eb8acbc');assert.equal(target.m.oid,'111848')
assert.equal(target.m.marker,'KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d')
export const {m,read,query}=target
export {q,j,auth,call,saveNew,identitySql,randomUUID}
export function evidence(kind){const d='coverage/kan153-5J/'+kind+'-'+randomUUID();fs.mkdirSync(d,{recursive:true});return d}
export const withoutAttempt=p=>Object.fromEntries(Object.entries(p).filter(([k])=>!['idempotency_key','review_version','expected_review'].includes(k)))
export function fixture(o={}) {
 const u=randomUUID(),type='5j-'+u,email=type+'@example.invalid',base=o.base??1000,deduction=o.deduction??'full',role=o.role??'business_payment_account'
 const p={date:'2026-09-15',description:'KAN153 5J syntetisk EU-tjänst',treatment_code:'EU_SERVICE_REVERSE_CHARGE',calculation_rate:25,deduction_entitlement:deduction,taxable_base:base,output_vat_amount:Math.round(base*25)/100,deductible_input_vat_amount:deduction==='full'?Math.round(base*25)/100:0,acquisition_base_field:'21',output_vat_report_field:'30',deductible_input_vat_report_field:deduction==='full'?'48':null,payment_account_role:role,rule_version:'vat-rules-v1',facts_version:'vat-facts-v1',business_facts:{schemaVersion:'vat-v2-business-facts-v1',supplierCountry:'IE',customerCountry:'SE',purchaseClassification:'software_subscription_service',goodsOrService:'service',supplierVatCharged:'no',calculationRate:25,taxableBase:base,currency:'SEK',deductionEntitlement:deduction,deductionEntitlementSource:'company_profile_default'},idempotency_key:randomUUID(),file_url:o.attachment?u+'/synthetic.pdf':null,...o.payload}
 query(`BEGIN;INSERT INTO auth.users(id,email) VALUES(${q(u)},${q(email)});UPDATE profiles SET email=${q(email)},company_name='KAN153 5J synthetic only',vat_status='registered',domestic_sales_vat_treatment='taxable',default_deduction_entitlement=${q(o.profileDeduction??deduction)},vat_period_type='year',vat_management_from='2025-01-01',foreign_purchase_reporting='required' WHERE id=${q(u)};
 INSERT INTO accounts(id,user_id,name,debit_account,credit_account) VALUES(${q(type)},${q(u)},'Syntetisk kategori','5420','1930'),(${q(type+'-private')},${q(u)},'Egen insättning','1930','2018');
 INSERT INTO company_payment_account_roles(user_id,role,account_number) VALUES(${q(u)},'business_payment_account','1930'),(${q(u)},'owner_private_payment','2018');
 ${o.noPeriod?'':`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount,declared_at) VALUES(${q(u)},'2026-01-01','2026-12-31','year',${q(o.period??'open')},'sololedger',${o.period&&o.period!=='open'?'0':'NULL'},${o.period==='declared'?'now()':'NULL'});`}
 ${o.overlap?`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${q(u)},'2026-07-01','2026-09-30','quarter','open','sololedger');`:''}
 ${o.lockedYear?`INSERT INTO closed_years(user_id,year) VALUES(${q(u)},${o.lockedYear});`:''}
 ${o.attachment==='valid'?`INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('attachments',${q(p.file_url)},${q(u)},'{"syntheticOnly":true}');`:''}COMMIT;`)
 return {u,type,p,o}
}
export const preview=(p,u)=>read('BEGIN READ ONLY;'+auth(u)+call('preview_foreign_booking',{p_payload:withoutAttempt(p)})+'COMMIT;')[0]
export const reviewed=(p,r,key=p.idempotency_key)=>({...p,idempotency_key:key,review_version:1,expected_review:r})
export const confirm=(p,u)=>query('BEGIN;'+auth(u)+call('book_vat_v2_eu_service_reverse_charge_atomic',{p_payload:p})+'COMMIT;')[0]
export function snapshotSql(u){return `SELECT jsonb_build_object(
 'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t)-'id'-'created_at' ORDER BY date,description),'[]') FROM transactions t WHERE user_id=${q(u)}),
 'journal',(SELECT coalesce(jsonb_agg(to_jsonb(e)-'id'-'transaction_id'-'created_at' ORDER BY date,account_number,debit,credit,description),'[]') FROM journal_entries e WHERE user_id=${q(u)}),
 'snapshots',(SELECT coalesce(jsonb_agg(snapshot ORDER BY snapshot::text),'[]') FROM vat_audit_snapshots WHERE user_id=${q(u)}),
 'history',(SELECT coalesce(jsonb_agg(to_jsonb(h)-'id'-'transaction_id'-'recorded_at'-'created_at' ORDER BY to_jsonb(h)::text),'[]') FROM accounting_attachment_history h WHERE user_id=${q(u)}),
 'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(u)}),
 'annual',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_period_account_balances('2026-01-01','2026-12-31')),
 'cumulative',(SELECT coalesce(jsonb_object_agg(account_number,balance),'{}') FROM get_cumulative_account_balances('2026-12-31')),
 'ne',get_ne_sales_summary(2026));`}
export const snapshot=u=>read('BEGIN READ ONLY;'+auth(u)+snapshotSql(u)+'COMMIT;')[0]
export const census=u=>read(`SELECT jsonb_build_object('tx',(SELECT count(*) FROM transactions WHERE user_id=${q(u)}),'journal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(u)}),'native',(SELECT count(*) FROM vat_v2_booking_idempotency WHERE user_id=${q(u)}),'closed',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(u)}),'audit',(SELECT count(*) FROM vat_audit_snapshots WHERE user_id=${q(u)}),'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(u)}),'objects',(SELECT count(*) FROM storage.objects WHERE name LIKE ${q(u+'/%')}));`)[0]
