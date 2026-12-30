import assert from 'node:assert/strict'
import{query,read,fixture,payload,create,preview,reviewed,confirm,rpc,census,q,j,auth,call,evidence,saveNew,randomUUID,m}from'./kan153-5n-db.mjs'
const dir=evidence('review'),checks=[],plans=[]
const rows=(u,id)=>read(`SELECT coalesce(jsonb_agg(jsonb_build_object('account_number',account_number,'debit',debit,'credit',credit,'description',description) ORDER BY account_number,debit,credit),'[]') FROM journal_entries WHERE user_id=${q(u)} AND transaction_id=${q(id)};`)[0]
const sort=r=>[...r].sort((a,b)=>a.account_number.localeCompare(b.account_number)||a.debit-b.debit||a.credit-b.credit)
for(const rate of [6,12,25,0,null]){
 const u=fixture(),p=payload(u,{vat_treatment:rate===null?'unknown':rate===0?'exempt':'taxable',vat_rate:rate,gross_amount:rate===6?106:rate===12?112:1250})
 const action='create_customer_invoice_atomic',args={p_payload:p},before=census(u),plan=preview(u,action,args)
 assert.deepEqual(census(u),before);assert.equal(plan.journal_rows.length,0);assert.equal(plan.invoice.net_amount,rate===null?null:rate===6?100:rate===12?100:rate===25?1000:1250)
 const a=reviewed(action,args,plan),created=confirm(u,action,a);assert.equal(created.success,true,JSON.stringify(created));assert.equal(census(u).tx,0)
 assert.equal(confirm(u,action,a).invoice_id,created.invoice_id);plans.push({action,rate,plan})
 if(rate===null){assert.throws(()=>preview(u,'record_customer_invoice_payment_atomic',{p_invoice_id:created.invoice_id,p_payment_date:'2026-03-10'}),/Momsstatus/);continue}
 for(const flow of ['direct','receivable']){
  const invoice=flow==='direct'?created:create(u,payload(u,{...p,invoice_number:p.invoice_number+'-REC'}))
  if(flow==='receivable')rpc(u,'book_customer_invoice_year_end_receivable_atomic',{p_invoice_id:invoice.invoice_id,p_fiscal_year:2026,p_idempotency_key:randomUUID()})
  const act=flow==='direct'?'record_customer_invoice_payment_atomic':'settle_customer_invoice_receivable_atomic',args={p_invoice_id:invoice.invoice_id,p_payment_date:flow==='direct'?'2026-03-10':'2027-01-10'},before=census(u),plan=preview(u,act,args)
  assert.deepEqual(census(u),before);const a=reviewed(act,args,plan),paid=confirm(u,act,a);assert.equal(paid.success,true,JSON.stringify(paid));assert.deepEqual(rows(u,paid.transaction_id),sort(plan.journal_rows));assert.equal(confirm(u,act,a).transaction_id,paid.transaction_id)
  if(flow==='receivable')assert.deepEqual(plan.journal_rows.map(r=>r.account_number),['1930','1510'])
  const undo='undo_customer_invoice_payment_atomic',ua={p_invoice_id:invoice.invoice_id},ub=census(u),up=preview(u,undo,ua);assert.deepEqual(census(u),ub)
  const uargs=reviewed(undo,ua,up),undone=confirm(u,undo,uargs);assert.equal(undone.success,true,JSON.stringify(undone));assert.deepEqual(rows(u,undone.transaction_id),sort(up.journal_rows));assert.equal(confirm(u,undo,uargs).transaction_id,undone.transaction_id);assert(rows(u,paid.transaction_id).length>0)
  plans.push({action:act,rate,plan},{action:undo,rate,plan:up});checks.push(rate+':'+flow+':read-only/parity/replay/original-preserved')
 }
}
// Every relevant context or input change must fail closed, then stay terminal.
for(const change of ['amount','customer','profile','payment-date','period','year','tamper','version','invoice-status','undo-original']){
 const u=fixture(),p=payload(u),created=create(u,p),action=change==='undo-original'?'undo_customer_invoice_payment_atomic':'record_customer_invoice_payment_atomic'
 if(change==='undo-original')rpc(u,'record_customer_invoice_payment_atomic',{p_invoice_id:created.invoice_id,p_payment_date:'2026-03-10',p_idempotency_key:randomUUID()})
 const args={p_invoice_id:created.invoice_id,...(action.startsWith('record')?{p_payment_date:'2026-03-10'}:{})},plan=preview(u,action,args),a=reviewed(action,args,plan)
 if(change==='amount')query(`UPDATE customer_invoices SET gross_amount=2500,net_amount=2000,vat_amount=500 WHERE id=${q(created.invoice_id)};`)
 if(change==='customer')query(`UPDATE customer_invoices SET customer_name='Ändrad' WHERE id=${q(created.invoice_id)};`)
 if(change==='profile')query(`UPDATE profiles SET vat_period_type='quarter' WHERE id=${q(u)};`)
 if(change==='payment-date')a.p_payment_date='2026-03-11'
 if(change==='period')query(`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,closing_amount) VALUES(${q(u)},'2026-01-01','2026-12-31','year','closed','sololedger',0);`)
 if(change==='year')query(`INSERT INTO closed_years(user_id,year) VALUES(${q(u)},2026);`)
 if(change==='tamper')a.p_expected_review.journal_rows[0].debit+=1
 if(change==='version')a.p_review_version=2
 if(change==='invoice-status')rpc(u,'record_customer_invoice_payment_atomic',{...args,p_idempotency_key:randomUUID()})
 if(change==='undo-original')rpc(u,'undo_customer_invoice_payment_atomic',{p_invoice_id:created.invoice_id,p_idempotency_key:randomUUID()})
 const before=census(u),result=confirm(u,action,a);assert.equal(result.success,false,change+JSON.stringify(result));assert.equal(result.attempt_closed,true);const after=census(u);assert.deepEqual({...after,receipts:before.receipts},before);assert.equal(after.receipts,before.receipts+1);assert.equal(confirm(u,action,a).success,false);checks.push(change+':terminal/replay/no-economic-write')
}
// Late failure after number/journal creation rolls back the complete economic action.
{
 const u=fixture(),c=create(u),action='record_customer_invoice_payment_atomic',args={p_invoice_id:c.invoice_id,p_payment_date:'2026-03-10'},plan=preview(u,action,args),a=reviewed(action,args,plan),before=census(u)
 const result=query(`BEGIN;CREATE FUNCTION public.kan153_5n_fail_late() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.user_id=${q(u)}::uuid AND NEW.payment_status='paid' THEN RAISE EXCEPTION 'synthetic late failure' USING ERRCODE='23514'; END IF;RETURN NEW;END $f$;CREATE TRIGGER kan153_5n_fail_late BEFORE UPDATE ON customer_invoices FOR EACH ROW EXECUTE FUNCTION public.kan153_5n_fail_late();${auth(u)}${call('confirm_customer_invoice_review',{p_action:action,p_args:a})}ROLLBACK;`)[0]
 assert.equal(result.success,false);assert.deepEqual(census(u),before);checks.push('late-journal-failure:full-rollback')
}
{
 const u=fixture(),other=fixture(),c=create(u);assert.throws(()=>preview(other,'record_customer_invoice_payment_atomic',{p_invoice_id:c.invoice_id,p_payment_date:'2026-03-10'}),/saknas|tillhör/)
 const grants=read(`SELECT jsonb_agg(jsonb_build_object('fn',p.oid::regprocedure::text,'anon',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service',has_function_privilege('service_role',p.oid,'EXECUTE'))) FROM pg_proc p WHERE p.pronamespace='public'::regnamespace AND (proname LIKE 'customer_invoice_%_v1' OR proname IN('preview_customer_invoice_review','confirm_customer_invoice_review'));`)[0]
 for(const g of grants){assert.equal(g.anon,false);assert.equal(g.authenticated,/^(preview|confirm)_/.test(g.fn));assert.equal(g.service,g.authenticated)}
 const created=create(u),del=query(`BEGIN;SELECT public.delete_user_data_atomic(${q(u)});SELECT jsonb_build_object('remaining',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(u)}));ROLLBACK;`).at(-1);assert.equal(del.remaining,0);checks.push('isolation/private-grants/existing-deletion-lifecycle');saveNew(dir+'/grants.json',grants)
}
saveNew(dir+'/plans.json',plans);saveNew(dir+'/result.json',{status:'PASS',checks,plans:plans.length,identity:m});console.log(JSON.stringify({status:'PASS',checks:checks.length,plans:plans.length,evidence:dir}))
