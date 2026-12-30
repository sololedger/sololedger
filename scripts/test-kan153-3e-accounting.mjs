// Reuses only the explicitly identified 3E disposable DB; new cohort, no resets.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { spawnSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
assert.equal(process.env.SOLOLEDGER_KAN153_3E_GO,'isolated-synthetic')
const manifest=JSON.parse(fs.readFileSync('coverage/kan153-3E/db-8297d240-d5ed-4f5c-91a5-664412daa79e/identity.json','utf8'))
assert.equal(manifest.database,'sololedger_kan153_3e_20261222_8297d240');assert.equal(manifest.oid,'93796');assert.equal(manifest.syntheticOnly,true)
const q=x=>"'"+String(x).replaceAll("'","''")+"'", j=x=>q(JSON.stringify(x))+'::jsonb'
const env=Object.fromEntries(['SystemRoot','WINDIR','PATH','TEMP','TMP','COMSPEC'].filter(k=>process.env[k]).map(k=>[k,process.env[k]]))
Object.assign(env,{PGPASSFILE:'C:/SoloLedger/LocalTest/pgpass.conf',PGHOSTADDR:'127.0.0.1',PGSSLMODE:'disable',PGCONNECT_TIMEOUT:'5',PGCLIENTENCODING:'UTF8'})
const guard=`DO $$ BEGIN IF current_database()<>${q(manifest.database)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port()<>5432 OR session_user<>'postgres' OR (SELECT oid::text FROM pg_database WHERE datname=current_database())<>${q(manifest.oid)} OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(manifest.marker)} OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION '3E identity mismatch'; END IF; END $$;`
function query(sql){const r=spawnSync('C:/Program Files/PostgreSQL/17/bin/psql.exe',['-X','-w','-h','localhost','-p','5432','-U','postgres','-d',manifest.database,'-Atq','-v','ON_ERROR_STOP=1'],{env,input:guard+sql,encoding:'utf8',windowsHide:true,timeout:30000,maxBuffer:25e6});assert.equal(r.status,0,r.stderr);return r.stdout.split(/\r?\n/).filter(x=>x.startsWith('{')||x.startsWith('[')).map(x=>JSON.parse(x))}
// Reapply the final local migration, including the protocol preflight; preserve every fixture.
query(fs.readFileSync(manifest.migration,'utf8'))
const token=randomUUID(),u=randomUUID(),dir='coverage/kan153-3E/accounting-'+token;fs.mkdirSync(dir,{recursive:true})
query(`INSERT INTO auth.users(id) VALUES(${q(u)});UPDATE profiles SET vat_status='registered',domestic_sales_vat_treatment='taxable',vat_period_type='year',vat_management_from='2025-01-01',foreign_purchase_reporting='required',default_deduction_entitlement='full' WHERE id=${q(u)};
INSERT INTO accounts(id,user_id,name,debit_account,credit_account) VALUES('kan153-3e-parity',${q(u)},'Synthetic','5420','1930');
INSERT INTO company_payment_account_roles(user_id,role,account_number) VALUES(${q(u)},'business_payment_account','1930');`)
const auth=`SET LOCAL request.jwt.claim.sub=${q(u)};SET LOCAL ROLE authenticated;`
const call=(name,args)=>'SELECT public.'+name+'('+Object.entries(args).map(([k,v])=>k+'=>'+(v&&typeof v==='object'?j(v):q(v))).join(',')+');'
const rpc=(name,args)=>query('BEGIN;'+auth+call(name,args)+'COMMIT;')[0]
assert.equal(query('BEGIN;'+auth+"SELECT jsonb_build_object('protocol',public.get_kan153_attempt_protocol());ROLLBACK;")[0].protocol,'kan153-3e-v1')
const defs=JSON.parse(fs.readFileSync('docs/reviews/KAN-153-3E/live-rpc-before.json','utf8'))
const p={invoice_number:'PARITY-'+token,customer_name:'Synthetic',customer_country:'SE',currency:'SEK',invoice_date:'2026-03-01',service_date:'2026-03-01',due_date:'2026-03-31',gross_amount:1250,vat_treatment:'taxable',vat_rate:25,attachment_url:u+'/synthetic.pdf',idempotency_key:randomUUID()}
const snapshot=`RESET ROLE;SELECT jsonb_build_object(
 'invoices',(SELECT jsonb_agg(jsonb_build_object('number',invoice_number,'gross',gross_amount,'net',net_amount,'vat',vat_amount,'rate',vat_rate,'status',payment_status,'paidAt',paid_at) ORDER BY invoice_number) FROM customer_invoices WHERE user_id=${q(u)}),
 'journal',(SELECT jsonb_agg(jsonb_build_object('account',account_number,'debit',debit,'credit',credit,'date',date,'description',description,'ver',ver_nr) ORDER BY ver_nr,account_number) FROM journal_entries WHERE user_id=${q(u)}),
 'tx',(SELECT jsonb_agg(jsonb_build_object('date',date,'amount',amount,'type',type,'source',source,'vatRate',vat_rate,'correction',is_correction,'corrects',corrects_ver_nr) ORDER BY date,description) FROM transactions WHERE user_id=${q(u)}));`
const checks=[]
function parity(name,args){const baseline=defs.find(x=>x.proname===name).definition;const before=query('BEGIN;'+baseline+';'+auth+call(name,args)+snapshot+'ROLLBACK;').at(-1);const after=query('BEGIN;'+auth+call(name,args)+snapshot+'ROLLBACK;').at(-1);assert.deepEqual(after,before,name+' economic outputs unchanged');checks.push(name+':unchanged-invoice/journal/source/VAT/VER')}
parity('create_customer_invoice_atomic',{p_payload:p})
const invoiceId=rpc('create_customer_invoice_atomic',{p_payload:p}).invoice_id
parity('update_customer_invoice_unbooked_atomic',{p_invoice_id:invoiceId,p_payload:{...p,gross_amount:2500,idempotency_key:randomUUID()}})
const pay={p_invoice_id:invoiceId,p_payment_date:'2026-03-10',p_idempotency_key:randomUUID()}
parity('record_customer_invoice_payment_atomic',pay);rpc('record_customer_invoice_payment_atomic',pay)
const undo={p_invoice_id:invoiceId,p_idempotency_key:randomUUID()};parity('undo_customer_invoice_payment_atomic',undo);rpc('undo_customer_invoice_payment_atomic',undo)
const rec={p_invoice_id:invoiceId,p_fiscal_year:2026,p_idempotency_key:randomUUID()};parity('book_customer_invoice_year_end_receivable_atomic',rec);rpc('book_customer_invoice_year_end_receivable_atomic',rec)
parity('settle_customer_invoice_receivable_atomic',{p_invoice_id:invoiceId,p_payment_date:'2027-01-10',p_idempotency_key:randomUUID()})
const fixture=JSON.parse(fs.readFileSync('coverage/kan153-3D/browser-2026-12-22T19-31-46.872Z/result.json','utf8')).calls
for(const name of ['book_vat_v2_eu_service_reverse_charge_atomic','book_fixed_asset_acquisition_atomic']) {
 const payload={...fixture.find(c=>c.name===name).args.p_payload,idempotency_key:randomUUID()}
 parity(name,{p_payload:payload})
}
// Old receipt predates the 3E exact binding; prove an existing purchase still wins close/retry.
for(const [kind,name] of [['foreign','book_vat_v2_eu_service_reverse_charge_atomic'],['asset','book_fixed_asset_acquisition_atomic']]){
 const payload={...fixture.find(c=>c.name===name).args.p_payload,idempotency_key:randomUUID()}
 const old=query('BEGIN;'+defs.find(d=>d.proname===name).definition+';'+auth+call(name,{p_payload:payload})+'COMMIT;')[0]
 // Restore only the public definition changed in that test transaction; migration reapplication is local.
 query(fs.readFileSync(manifest.migration,'utf8'))
 const result=rpc('close_purchase_attempt_kan153',{p_kind:kind,p_payload:payload});assert.equal(result.transaction_id,old.transaction_id);assert.equal(result.success,true)
 checks.push(kind+':pre-3E-native-receipt/close/replay-no-new-booking')
}
// Old cached/core purchase calls must also honor a close that already committed.
for(const [kind,name] of [['foreign','book_vat_v2_eu_service_reverse_charge_atomic'],['asset','book_fixed_asset_acquisition_atomic']]) {
 const payload={...fixture.find(c=>c.name===name).args.p_payload,idempotency_key:randomUUID()}
 assert.equal(rpc('close_purchase_attempt_kan153',{p_kind:kind,p_payload:payload}).attempt_closed,true)
 const previous=query('BEGIN;'+snapshot+'ROLLBACK;').at(-1)
 const sql=`BEGIN;${defs.find(d=>d.proname===name).definition};SET LOCAL request.jwt.claim.sub=${q(u)};
 DO $test$ BEGIN BEGIN PERFORM public.${name}(${j(payload)});RAISE EXCEPTION 'Expected protected refusal';EXCEPTION WHEN check_violation THEN NULL; END; END $test$;
 ${snapshot}ROLLBACK;`
 assert.deepEqual(query(sql).at(-1),previous,'old code must roll back every late economic write')
 query(fs.readFileSync(manifest.migration,'utf8'))
 checks.push(kind+':old-core-after-close/receipt-trigger-rolls-back-late-journal')
}
const legacyTarget=rpc('create_customer_invoice_atomic',{p_payload:{...p,invoice_number:'LEGACY-'+token,idempotency_key:randomUUID()}}).invoice_id
const legacyPayment={p_invoice_id:legacyTarget,p_payment_date:'2025-03-10',p_idempotency_key:randomUUID()}
assert.equal(rpc('record_customer_invoice_payment_atomic',legacyPayment).attempt_closed,true)
const prev=query('BEGIN;'+snapshot+'ROLLBACK;').at(-1)
assert.deepEqual(query(`BEGIN;${defs.find(d=>d.proname==='record_customer_invoice_payment_atomic').definition};SET LOCAL request.jwt.claim.sub=${q(u)};
 DO $test$ BEGIN BEGIN PERFORM public.record_customer_invoice_payment_atomic(${q(legacyTarget)},'2026-03-10',${q(legacyPayment.p_idempotency_key)});RAISE EXCEPTION 'Expected refusal';EXCEPTION WHEN check_violation THEN NULL; END; END $test$;${snapshot}ROLLBACK;`).at(-1),prev)
query(fs.readFileSync(manifest.migration,'utf8'))
checks.push('invoice:old-core-after-confirmed-rejection/no-late-journal')
// Preserve all economic locks: new invoice request in closed year is rolled back and durably rejected.
query(`INSERT INTO closed_years(user_id,year) VALUES(${q(u)},2026);`)
const locked=rpc('create_customer_invoice_atomic',{p_payload:{...p,invoice_number:'LOCKED-'+token,idempotency_key:randomUUID()}});assert.equal(locked.success,false);assert.equal(locked.attempt_closed,true);assert.match(locked.message,/låst/)
checks.push('closed-year/rejected-no-invoice')
const beforeDelete=query(`SELECT jsonb_build_object('count',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(u)}),'public',has_function_privilege('anon','public.get_kan153_attempt_protocol()','EXECUTE'));`)[0];assert(beforeDelete.count>0);assert.equal(beforeDelete.public,false)
// Existing deletion boundary must already count/delete the reused receipt rows; rollback only.
const deletion=query(`BEGIN;SELECT public.delete_user_data_atomic(${q(u)});SELECT jsonb_build_object('receipts',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(u)}));ROLLBACK;`).at(-1);assert.equal(deletion.receipts,0)
assert.equal(query(`SELECT jsonb_build_object('count',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(u)}));`)[0].count,beforeDelete.count)
checks.push('existing-deletion-lifecycle/reused-receipts/rollback-preserves-fixture')
fs.writeFileSync(dir+'/result.json',JSON.stringify({checks,identity:manifest,newCohort:u,syntheticOnly:true,finalMigrationApplied:true},null,2));console.log('PASS '+checks.length+' accounting/legacy/lifecycle groups; '+dir)
