// One approved, exact synthetic attempt only. No bookkeeping, schema or product change.
import assert from'node:assert/strict'
import fs from'node:fs'
import{randomUUID}from'node:crypto'
import{loadTarget,q,j,auth,call,identitySql}from'./kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_5N2_GO,'preview-scope-repair')
const{m,read,query}=loadTarget()
assert.equal(m.database,'sololedger_kan153_5d_20261223_9eb8acbc');assert.equal(m.oid,'111848')
const a=JSON.parse(fs.readFileSync('coverage/kan153-5N2/start/pending-before.json'))
assert.equal(a.userId,'45c18dfe-a1a4-4d8b-88d0-3edec17fe5bd');assert.equal(a.key,'84a15b34-1c28-45b4-9e3d-196e9a8fd0b8');assert.equal(a.request.action,'book_customer_invoice_year_end_receivable_atomic');assert.deepEqual(a.request.args,{p_invoice_id:'6e6437ce-287d-4418-a75f-97265d72d5b9',p_fiscal_year:2026,p_idempotency_key:a.key})
const req={action:a.request.action,...a.request.args},u=a.userId,k=a.key,i=a.request.args.p_invoice_id,dir='coverage/kan153-5N2/close-'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const snapshot=`SELECT jsonb_build_object('invoice',(SELECT to_jsonb(x) FROM customer_invoices x WHERE id=${q(i)} AND user_id=${q(u)}),'bookings',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY id),'[]') FROM customer_invoice_bookings x WHERE user_id=${q(u)}),'journal',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY id),'[]') FROM journal_entries x WHERE user_id=${q(u)}),'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY id),'[]') FROM transactions x WHERE user_id=${q(u)}),'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(u)}));`
const before=read(snapshot)[0];assert.equal(before.bookings.length,2);assert.equal(before.transactions.length,2);assert.equal(before.sequence,2);assert(before.bookings.every(b=>b.booking_kind!=='year_end_receivable'));assert.equal(before.invoice.payment_status,'unpaid')
fs.writeFileSync(dir+'/before.json',JSON.stringify({identity:read(identitySql)[0],attempt:a,snapshot:before},null,2))
const sql=`BEGIN;
 SELECT public.lock_accounting_year_boundary(${q(u)},true);
 SELECT pg_advisory_xact_lock(hashtextextended('standard_booking:'||${q(u)}||':'||${q(k)},0));
 DO $guard$ DECLARE saved public.standard_booking_idempotency%ROWTYPE; BEGIN
 IF NOT EXISTS(SELECT 1 FROM profiles WHERE id=${q(u)} AND company_name='KAN153 5N synthetic only') THEN RAISE EXCEPTION 'Not the approved synthetic owner'; END IF;
 IF EXISTS(SELECT 1 FROM customer_invoice_bookings WHERE user_id=${q(u)} AND idempotency_key=${q(k)}) OR EXISTS(SELECT 1 FROM customer_invoice_bookings WHERE user_id=${q(u)} AND invoice_id=${q(i)} AND booking_kind='year_end_receivable') THEN RAISE EXCEPTION 'Unexpected booking; stop recovery'; END IF;
 SELECT * INTO saved FROM standard_booking_idempotency WHERE user_id=${q(u)} AND idempotency_key=${q(k)};
 IF FOUND THEN
  IF saved.booking_kind<>'customer_invoice' OR saved.request_payload IS DISTINCT FROM ${j(req)} OR saved.result->>'success'<>'false' OR saved.result->>'attempt_closed'<>'true' OR saved.result->>'resolution'<>'kan153-5n2-preview-out-of-scope' THEN RAISE EXCEPTION 'Unexpected receipt; stop recovery'; END IF;
 ELSE
 INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(${q(u)},${q(k)},'customer_invoice',${j(req)},jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'attempt_user',${q(u)}::uuid,'attempt_key',${q(k)}::uuid,'attempt_request',${j(req)},'resolution','kan153-5n2-preview-out-of-scope','message','Försöket är säkert avslutat utan bokföring. Bokför kundfordran ingår inte i denna lokala provvy.'));
 END IF;END $guard$;
 SELECT result FROM standard_booking_idempotency WHERE user_id=${q(u)} AND idempotency_key=${q(k)};
 COMMIT;`
const receipt=query(sql).at(-1);assert.equal(receipt.success,false);assert.equal(receipt.attempt_closed,true);assert.deepEqual(receipt.attempt_request,req)
const after=read(snapshot)[0];assert.deepEqual(after,before,'No changed invoices/journal/bookings/transactions/numbers')
// Replaying the original public wrapper in READ ONLY cannot create bookkeeping.
const replay=read('BEGIN READ ONLY;'+auth(u)+call(a.request.action,a.request.args)+'COMMIT;')[0]
assert.equal(replay.success,false);assert.equal(replay.idempotent_replay,true);assert.equal(replay.attempt_key,k);assert.deepEqual(replay.attempt_request,req);assert.deepEqual(read(snapshot)[0],before)
fs.writeFileSync(dir+'/result.json',JSON.stringify({status:'PASS',identity:m,receipt,replay,noEconomicChanges:true,lateSendProtection:'Original wrapper returns bound terminal receipt under the same key lock; existing booking-insert guard rejects older core writers. Existing 3E/5N concurrency evidence reused.'},null,2));console.log(JSON.stringify({status:'PASS',evidence:dir,key:k,noEconomicChanges:true}))
