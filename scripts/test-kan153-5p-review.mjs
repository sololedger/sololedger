import assert from'node:assert/strict'
import{m,read,query,evidence,fixture,payload,create,preview,reviewed,confirm,rpc,census,q,j,auth,call,randomUUID,saveNew}from'./kan153-5p-db.mjs'
const dir=evidence('review'),action='book_customer_invoice_year_end_receivable_atomic',plans=[],checks=[]
const batch=(u,ids,year=2026)=>read('BEGIN READ ONLY;'+auth(u)+`SELECT public.preview_customer_invoice_receivables(ARRAY[${ids.map(q).join(',')}]::uuid[],${year});COMMIT;`)[0]
const journal=(u,id)=>read(`SELECT jsonb_agg(jsonb_build_object('account_number',account_number,'debit',debit,'credit',credit,'description',description) ORDER BY account_number) FROM journal_entries WHERE user_id=${q(u)} AND transaction_id=${q(id)};`)[0]
for(const rate of[6,12,25,0]){
 const u=fixture(),i=create(u,payload(u,{vat_rate:rate,vat_treatment:rate===0?'exempt':'taxable',gross_amount:rate===6?106:rate===12?112:1250})),args={p_invoice_id:i.invoice_id,p_fiscal_year:2026},before=census(u),plan=preview(u,action,args)
 assert.deepEqual(census(u),before);assert.equal(plan.date,'2026-12-31');assert.equal(plan.journal_rows[0].account_number,'1510');const a=reviewed(action,args,plan),r=confirm(u,action,a);assert(r.success,JSON.stringify(r));assert.deepEqual(journal(u,r.transaction_id),[...plan.journal_rows].sort((a,b)=>a.account_number.localeCompare(b.account_number)));assert.equal(confirm(u,action,a).transaction_id,r.transaction_id);assert.equal(census(u).tx,1)
 const receipt=rpc(u,'get_customer_invoice_review_receipt',{p_action:action,p_args:a},true);assert.equal(receipt.transaction_id,r.transaction_id);assert.equal(rpc(u,'get_customer_invoice_review_receipt',{p_action:action,p_args:{...a,p_idempotency_key:randomUUID()}},true)??null,null)
 assert.throws(()=>preview(u,action,args),/redan/);plans.push({plan,result:r});checks.push(rate+':readonly/rows/date/replay/readonly-receipt/no-duplicate')
}
{
 const u=fixture(),ids=[create(u).invoice_id,create(u,payload(u,{vat_treatment:'exempt',vat_rate:0,gross_amount:2000})).invoice_id,create(u,payload(u,{vat_rate:6,gross_amount:106})).invoice_id],before=census(u),b=batch(u,ids)
 assert.deepEqual(census(u),before);assert.deepEqual(b.input.p_invoice_ids,ids);assert.deepEqual(b.totals,{gross:3356,net:3100,vat:256,debit:3356,credit:3356});assert.equal(b.items.length,3);plans.push({batch:b})
 for(const bad of[[],[ids[0],ids[0]],[randomUUID()]])assert.throws(()=>batch(u,bad))
 query(`UPDATE customer_invoices SET customer_name='Ändrad andra faktura' WHERE id=${q(ids[1])};`)
 const first=confirm(u,action,reviewed(action,b.items[0].input,b.items[0]));assert(first.success);const second=confirm(u,action,reviewed(action,b.items[1].input,b.items[1]));assert.equal(second.success,false);assert(second.attempt_closed);assert.equal(census(u).tx,1);assert.equal(read(`SELECT jsonb_build_object('count',count(*)) FROM customer_invoice_bookings WHERE user_id=${q(u)} AND invoice_id=${q(ids[2])};`)[0].count,0);checks.push('exact-batch/totals/duplicates/stale-second/first-retained/third-untouched')
}
for(const change of['amount','profile','year','period','tamper','year-input','unknown','paid','cross-year','vat-snapshot']){
 const u=fixture(),i=create(u),args={p_invoice_id:i.invoice_id,p_fiscal_year:2026},p=preview(u,action,args),a=reviewed(action,args,p)
 if(change==='amount')query(`UPDATE customer_invoices SET gross_amount=2500,net_amount=2000,vat_amount=500 WHERE id=${q(i.invoice_id)};`)
 if(change==='profile')query(`UPDATE profiles SET vat_period_type='quarter' WHERE id=${q(u)};`)
 if(change==='year')query(`INSERT INTO closed_years(user_id,year) VALUES(${q(u)},2026);`)
 if(change==='period')query(`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount,declared_at) VALUES(${q(u)},'2026-01-01','2026-12-31','year','declared','sololedger',0,now());`)
 if(change==='tamper')a.p_expected_review.journal_rows[0].debit=1
 if(change==='year-input')a.p_fiscal_year=2025
 if(change==='unknown')query(`UPDATE customer_invoices SET vat_treatment='unknown',vat_rate=NULL,net_amount=NULL,vat_amount=NULL WHERE id=${q(i.invoice_id)};`)
 if(change==='paid')rpc(u,'record_customer_invoice_payment_atomic',{p_invoice_id:i.invoice_id,p_payment_date:'2026-03-10',p_idempotency_key:randomUUID()})
 if(change==='cross-year')query(`UPDATE customer_invoices SET service_date='2027-01-01' WHERE id=${q(i.invoice_id)};`)
 if(change==='vat-snapshot')query(`UPDATE customer_invoices SET vat_policy_snapshot_status='missing',vat_policy_vat_status=NULL,vat_policy_domestic_sales_vat_treatment=NULL,vat_policy_captured_at=NULL,vat_policy_source='legacy' WHERE id=${q(i.invoice_id)};`)
 const before=census(u),r=confirm(u,action,a);assert.equal(r.success,false,change+JSON.stringify(r));assert(r.attempt_closed);assert.deepEqual({...census(u),receipts:before.receipts},before);assert.equal(confirm(u,action,a).success,false);checks.push(change+':terminal/no-economy')
}
{
 const u=fixture(),i=create(u,payload(u,{invoice_date:'2025-12-01',service_date:'2026-01-01'}));assert.equal(preview(u,action,{p_invoice_id:i.invoice_id,p_fiscal_year:2026}).date,'2026-12-31');assert.throws(()=>preview(u,action,{p_invoice_id:i.invoice_id,p_fiscal_year:2025}));
 const exempt=create(u,payload(u,{vat_treatment:'exempt',vat_rate:0}));query(`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount) VALUES(${q(u)},'2026-01-01','2026-12-31','year','closed','sololedger',0);`);assert.equal(preview(u,action,{p_invoice_id:exempt.invoice_id,p_fiscal_year:2026}).invoice.vat_amount,0);checks.push('later-invoice/service-year preserved; exempt zero-VAT period rule unchanged')
}
{
 const u=fixture(),i=create(u),args={p_invoice_id:i.invoice_id,p_fiscal_year:2026},a=reviewed(action,args,preview(u,action,args)),before=census(u)
 const r=query(`BEGIN;CREATE FUNCTION pg_temp.fail_5p() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.user_id=${q(u)}::uuid AND NEW.booking_kind='year_end_receivable' THEN RAISE EXCEPTION 'synthetic late failure' USING ERRCODE='23514';END IF;RETURN NEW;END $f$;CREATE TRIGGER z_fail_5p BEFORE INSERT ON customer_invoice_bookings FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_5p();${auth(u)}${call('confirm_customer_invoice_review',{p_action:action,p_args:a})}ROLLBACK;`)[0];assert.equal(r.success,false);assert.deepEqual(census(u),before);checks.push('late-journal/link-failure full rollback including number')
}
{
 const u=fixture(),other=fixture(),i=create(u);assert.throws(()=>preview(other,action,{p_invoice_id:i.invoice_id,p_fiscal_year:2026}),/saknas|tillhör/)
 const args={p_invoice_id:i.invoice_id,p_fiscal_year:2026},a=reviewed(action,args,preview(u,action,args)),r=confirm(u,action,a);assert(r.success);const before=census(u);query(`INSERT INTO closed_years(user_id,year) VALUES(${q(u)},2026);`);assert.equal(confirm(u,action,a).transaction_id,r.transaction_id);assert.deepEqual(census(u),before)
 const d=query(`BEGIN;SELECT public.delete_user_data_atomic(${q(u)});SELECT jsonb_build_object('receipts',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(u)}));ROLLBACK;`).at(-1);assert.equal(d.receipts,0);checks.push('isolation/replay-after-lock/existing-delete-lifecycle')
}
saveNew(dir+'/plans.json',plans);saveNew(dir+'/result.json',{status:'PASS',checks,identity:m});console.log(JSON.stringify({status:'PASS',groups:checks.length,evidence:dir}))
