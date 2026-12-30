// Generate only from the inspected isolated database preimage; no connection.
import fs from 'node:fs';import assert from 'node:assert/strict';
const prepFile=process.argv[2],file=process.argv[3],prep=JSON.parse(fs.readFileSync(prepFile)),funcs=JSON.parse(fs.readFileSync(prep.functionsBefore)),f=funcs.find(f=>f.signature==='manage_supplier_year_end_invoice(jsonb)'),src=f.definition.replaceAll('\r\n','\n');
assert.match(file??'',/^supabase\/migrations\/\d+_kan153_supplier_review.sql$/);
const part=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert(x>=0&&y>x,a);return s.slice(x,y)};
const declaration=part(src,'DECLARE','BEGIN\n');
let rules=part(src,"  action:=p_payload->>'action';",'  ver:=public.get_next_ver_nr(u);');
rules=rules.replace('deduction:=public.resolve_purchase_input_vat_deduction(u,p_payload->>\'deduction\');',"deduction:=public.ordinary_purchase_vat_facts_v1(p_payload->>'deduction',(SELECT default_deduction_entitlement FROM profiles WHERE id=u),'vanligt inköp');")
 .replaceAll(' FOR UPDATE','').replaceAll(' FOR SHARE','')
 .replace(/    IF NOT EXISTS\(SELECT 1 FROM storage.objects[\s\S]*?END IF;\n/,'')
 .replace(/    PERFORM pg_advisory_xact_lock\(hashtextextended\('supplier_identity:[^\n]+\n/,'')
 .replace('invoice_id:=gen_random_uuid();','invoice_id:=NULL;')
 .replace('    PERFORM public.lock_vat_months(u,ARRAY[d]);\n','');
const catalog=JSON.parse(fs.readFileSync(prep.catalogBefore)),constraint=n=>catalog.constraints.find(c=>c.table==='standard_booking_idempotency'&&c.name===n).definition;
let sql=`BEGIN;
DO $pre$ BEGIN IF md5(pg_get_functiondef('public.manage_supplier_year_end_invoice(jsonb)'::regprocedure))<>'${f.md5}' THEN RAISE EXCEPTION 'Stale supplier preimage'; END IF; END $pre$;
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_booking_kind_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_booking_kind_check ${constraint('standard_booking_idempotency_booking_kind_check').replace("'correction_year_legacy'::text","'correction_year_legacy'::text, 'supplier_year_end'::text")};
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_result_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_result_check CHECK (
 ${constraint('standard_booking_idempotency_result_check').slice(7,-1)} OR coalesce(booking_kind='supplier_year_end' AND result->>'success'='false' AND result->>'outcome'='rejected' AND result->>'attempt_closed'='true' AND result->>'review_contract'='supplier-year-end-review-v1' AND result->>'attempt_user'=user_id::text AND result->>'attempt_key'=idempotency_key::text AND result->'attempt_request'=request_payload,false));
CREATE FUNCTION public.supplier_year_end_facts_v1(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
${declaration}v_rows jsonb;v_invoice jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Du måste vara inloggad.' USING ERRCODE='28000'; END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_payload ?| ARRAY['request_key','review_version','expected_review'] THEN RAISE EXCEPTION 'Ogiltigt granskningsunderlag.' USING ERRCODE='22023'; END IF;
${rules}
 IF action='book' THEN
  v_invoice:=jsonb_build_object('supplier_name',supplier,'supplier_identity',supplier_id,'invoice_number',invoice_no,'invoice_date',(p_payload->>'invoice_date')::date,'received_date',(p_payload->>'received_date')::date,'fiscal_year',yr,'gross_amount',gross,'vat_rate',rate,'invoice_vat',vat,'deductible_vat',deductible,'deduction',deduction,'expense_account',cost,'attachment_path',attachment);
 ELSE v_invoice:=to_jsonb(inv); END IF;
 IF reverse_id IS NOT NULL THEN
  SELECT coalesce(jsonb_agg(jsonb_build_object('account_number',account_number,'debit',credit,'credit',debit,'description',v_description) ORDER BY id),'[]') INTO v_rows FROM journal_entries WHERE transaction_id=original.transaction_id AND user_id=u;
  SELECT min(ver_nr) INTO original_ver FROM journal_entries WHERE transaction_id=original.transaction_id AND user_id=u;
 ELSIF event_kind='year_end' THEN
  v_rows:=jsonb_build_array(jsonb_build_object('account_number',cost,'debit',gross-deductible,'credit',0,'description',v_description),jsonb_build_object('account_number','2440','debit',0,'credit',gross,'description',v_description));
  IF deductible>0 THEN v_rows:=v_rows||jsonb_build_array(jsonb_build_object('account_number','2641','debit',deductible,'credit',0,'description',v_description)); END IF;
 ELSE v_rows:=jsonb_build_array(jsonb_build_object('account_number','2440','debit',gross,'credit',0,'description',v_description),jsonb_build_object('account_number',bank,'debit',0,'credit',gross,'description',v_description)); END IF;
 IF jsonb_array_length(v_rows)<2 OR (SELECT sum((x->>'debit')::numeric-(x->>'credit')::numeric) FROM jsonb_array_elements(v_rows)x) IS DISTINCT FROM 0::numeric THEN RAISE EXCEPTION 'Journalen balanserar inte. Hela försöket avbröts.' USING ERRCODE='23514'; END IF;
 RETURN jsonb_build_object('invoice',v_invoice,'invoice_id',invoice_id,'date',d,'event_kind',event_kind,'description',v_description,'rows',v_rows,'reverse_id',reverse_id,'original_ver_nr',original_ver);
END $f$;
CREATE FUNCTION public.supplier_year_end_review_plan_v1(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();f jsonb;dt date;i uuid;ctx jsonb;rows jsonb;
BEGIN
 f:=public.supplier_year_end_facts_v1(p_payload);dt:=(f->>'date')::date;i:=(f->>'invoice_id')::uuid;
 SELECT jsonb_build_object('user_id',u,
 'profile',(SELECT jsonb_build_object('vat_status',vat_status,'default_deduction_entitlement',default_deduction_entitlement,'vat_period_type',vat_period_type,'vat_management_from',vat_management_from,'domestic_sales_vat_treatment',domestic_sales_vat_treatment) FROM profiles WHERE id=u),
 'closed_years',(SELECT coalesce(jsonb_agg(year ORDER BY year),'[]') FROM closed_years WHERE user_id=u),
 'payment_account',(SELECT to_jsonb(r) FROM company_payment_account_roles r WHERE user_id=u AND role='business_payment_account'),
 'events',(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id),'[]') FROM supplier_year_end_events e WHERE user_id=u AND invoice_id=i),
 'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id),'[]') FROM transactions t WHERE t.user_id=u AND t.id IN(SELECT transaction_id FROM supplier_year_end_events WHERE user_id=u AND invoice_id=i)),
 'journal',(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id),'[]') FROM journal_entries e WHERE e.user_id=u AND e.transaction_id IN(SELECT transaction_id FROM supplier_year_end_events WHERE user_id=u AND invoice_id=i)),
 'attachment_history',(SELECT coalesce(jsonb_agg(to_jsonb(h) ORDER BY h.id),'[]') FROM accounting_attachment_history h WHERE h.user_id=u AND h.supplier_invoice_id=i),
 'vat_periods',CASE WHEN f->>'event_kind' IN ('year_end','year_end_reversal') THEN (SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.id),'[]') FROM vat_periods p WHERE user_id=u AND source='sololedger' AND dt BETWEEN period_start AND period_end) ELSE '[]'::jsonb END) INTO ctx;
 SELECT jsonb_agg(x||jsonb_build_object('account_name',CASE x->>'account_number' WHEN '2440' THEN 'Leverantörsskulder' WHEN '2641' THEN 'Debiterad ingående moms' WHEN '1930' THEN 'Företagskonto' WHEN '6110' THEN 'Kontorsmaterial' WHEN '6212' THEN 'Mobiltelefon' WHEN '6310' THEN 'Företagsförsäkring' WHEN '6540' THEN 'IT-tjänster' WHEN '5910' THEN 'Annonsering' WHEN '5420' THEN 'Programvara' ELSE 'Originalets konto' END) ORDER BY ord) INTO rows FROM jsonb_array_elements(f->'rows') WITH ORDINALITY a(x,ord);
 RETURN jsonb_build_object('contract','supplier-year-end-review-v1','version',1,'action',p_payload->>'action','input',p_payload,'context',ctx,'invoice',f->'invoice','date',dt,'original_ver_nr',f->'original_ver_nr','journal_rows',rows,'total_debit',(SELECT sum((x->>'debit')::numeric) FROM jsonb_array_elements(rows)x),'total_credit',(SELECT sum((x->>'credit')::numeric) FROM jsonb_array_elements(rows)x));
END $f$;
CREATE FUNCTION public.preview_supplier_year_end_review(p_payload jsonb) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$ SELECT public.supplier_year_end_review_plan_v1(p_payload); $f$;
`;
// Keep the original persistence tail and exact legacy event payloads; rows come from the same pure facts.
let tail=part(src,'  ver:=public.get_next_ver_nr(u);','  IF (SELECT sum(debit-credit)');
const rowsStart=tail.indexOf('  IF reverse_id IS NOT NULL THEN');assert(rowsStart>0);
tail=tail.slice(0,rowsStart)+`  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id)
 SELECT tx,ver,x.account_number,x.debit,x.credit,x.description,d,u FROM jsonb_to_recordset(f->'rows') x(account_number text,debit numeric,credit numeric,description text);
`;
tail+=src.slice(src.indexOf('  IF (SELECT sum(debit-credit)'));
sql+=`CREATE FUNCTION public.supplier_year_end_execute_v1(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $f$
${declaration}f jsonb;
BEGIN
 k:=(p_payload->>'request_key')::uuid;action:=p_payload->>'action';
 f:=public.supplier_year_end_facts_v1(p_payload-'request_key'-'review_version'-'expected_review');
 inv:=jsonb_populate_record(NULL::public.supplier_year_end_invoices,f->'invoice');
 invoice_id:=coalesce((f->>'invoice_id')::uuid,gen_random_uuid());d:=(f->>'date')::date;event_kind:=f->>'event_kind';v_description:=f->>'description';reverse_id:=(f->>'reverse_id')::uuid;
 supplier:=inv.supplier_name;supplier_id:=inv.supplier_identity;invoice_no:=inv.invoice_number;yr:=inv.fiscal_year;gross:=inv.gross_amount;rate:=inv.vat_rate;vat:=inv.invoice_vat;deductible:=inv.deductible_vat;deduction:=inv.deduction;cost:=inv.expense_account;attachment:=inv.attachment_path;
 IF action='book' AND NOT EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='attachments' AND name=attachment) THEN RAISE EXCEPTION 'Fakturabilagan kunde inte verifieras. Ladda upp underlaget först.' USING ERRCODE='23514'; END IF;
${tail.replace('END $function$','END $f$')};
CREATE OR REPLACE FUNCTION public.manage_supplier_year_end_invoice(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();k uuid;old public.standard_booking_idempotency;existing public.supplier_year_end_events;ver integer;r jsonb;args jsonb;actual jsonb;i uuid;dt date;has_review boolean;
BEGIN
 PERFORM public.lock_accounting_year_boundary(u,false);
 IF u IS NULL THEN RAISE EXCEPTION 'Du måste vara inloggad.' USING ERRCODE='28000'; END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Ofullständigt underlag.' USING ERRCODE='22023'; END IF;
 k:=(p_payload->>'request_key')::uuid;IF k IS NULL THEN RAISE EXCEPTION 'Bokningsnyckel saknas.' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended('supplier_year_end:'||u::text||':'||k::text,0));
 SELECT * INTO old FROM standard_booking_idempotency WHERE user_id=u AND idempotency_key=k;
 IF FOUND THEN
  IF old.booking_kind<>'supplier_year_end' OR old.request_payload IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'Bokningsnyckeln har annat underlag. Återuppta det ursprungliga försöket.' USING ERRCODE='22023'; END IF;
  RETURN old.result||jsonb_build_object('idempotent_replay',true);
 END IF;
 SELECT * INTO existing FROM supplier_year_end_events WHERE user_id=u AND request_key=k;
 IF FOUND THEN
  IF existing.request_payload IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'Bokningsnyckeln har annat underlag. Återuppta det ursprungliga försöket.' USING ERRCODE='22023'; END IF;
  SELECT je.ver_nr INTO ver FROM journal_entries je WHERE transaction_id=existing.transaction_id AND user_id=u LIMIT 1;
  RETURN jsonb_build_object('success',true,'invoice_id',existing.invoice_id,'transaction_id',existing.transaction_id,'ver_nr',ver,'idempotent_replay',true);
 END IF;
 has_review:=p_payload ?| ARRAY['review_version','expected_review'];args:=p_payload-'request_key'-'review_version'-'expected_review';
 -- Key/year locks survive the rejection subtransaction. No economic writes or number survives rejection.
 BEGIN
  IF has_review AND (p_payload->'review_version' IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(p_payload->'expected_review') IS DISTINCT FROM 'object') THEN RAISE EXCEPTION 'Granskningsversionen stöds inte. Granska igen.' USING ERRCODE='22023'; END IF;
  IF args->>'action'='book' THEN
   PERFORM pg_advisory_xact_lock(hashtextextended('supplier_identity:'||u::text||':'||regexp_replace(coalesce(args->>'supplier_identity',''),'[ -]','','g')||':'||lower(btrim(args->>'invoice_number')),0));
   dt:=make_date((args->>'fiscal_year')::integer,12,31);
  ELSE
   i:=(args->>'invoice_id')::uuid;
   PERFORM 1 FROM supplier_year_end_invoices WHERE user_id=u AND id=i FOR UPDATE;
   PERFORM 1 FROM supplier_year_end_events WHERE user_id=u AND invoice_id=i ORDER BY id FOR SHARE;
   PERFORM 1 FROM transactions WHERE user_id=u AND id IN(SELECT transaction_id FROM supplier_year_end_events WHERE user_id=u AND invoice_id=i) ORDER BY id FOR SHARE;
   PERFORM 1 FROM journal_entries WHERE user_id=u AND transaction_id IN(SELECT transaction_id FROM supplier_year_end_events WHERE user_id=u AND invoice_id=i) ORDER BY id FOR SHARE;
   PERFORM 1 FROM accounting_attachment_history WHERE user_id=u AND supplier_invoice_id=i ORDER BY id FOR SHARE;
   IF args->>'action'='pay' THEN dt:=(args->>'payment_date')::date;
   ELSE SELECT event_date INTO dt FROM supplier_year_end_events e WHERE e.user_id=u AND e.invoice_id=i AND e.kind=CASE WHEN args->>'action'='cancel' THEN 'year_end' ELSE 'payment' END AND NOT EXISTS(SELECT 1 FROM supplier_year_end_events x WHERE x.reverses_event_id=e.id) ORDER BY created_at DESC LIMIT 1; END IF;
  END IF;
  PERFORM 1 FROM profiles WHERE id=u FOR SHARE;
  PERFORM 1 FROM company_payment_account_roles WHERE user_id=u AND role='business_payment_account' FOR SHARE;
  IF args->>'action' IN ('book','cancel') AND dt IS NOT NULL THEN
   PERFORM public.lock_vat_months(u,ARRAY[dt]);
   PERFORM 1 FROM vat_periods WHERE user_id=u AND source='sololedger' AND dt BETWEEN period_start AND period_end ORDER BY id FOR SHARE;
  END IF;
  actual:=public.supplier_year_end_review_plan_v1(args);
  IF has_review AND actual IS DISTINCT FROM p_payload->'expected_review' THEN RAISE EXCEPTION 'Skuldunderlaget har ändrats. Uppdatera och granska igen.' USING ERRCODE='23514'; END IF;
  r:=public.supplier_year_end_execute_v1(p_payload);
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' THEN
  IF NOT has_review THEN RAISE; END IF;
  r:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'message',SQLERRM,'error_code',SQLSTATE);
 END;
 IF has_review THEN
  r:=r||jsonb_build_object('review_contract','supplier-year-end-review-v1','attempt_user',u,'attempt_key',k,'attempt_request',p_payload);
  INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(u,k,'supplier_year_end',p_payload,r);
 END IF;
 RETURN r;
END $f$;
`;
for(const name of ['supplier_year_end_facts_v1','supplier_year_end_review_plan_v1','supplier_year_end_execute_v1','preview_supplier_year_end_review'])sql+=`REVOKE ALL ON FUNCTION public.${name}(jsonb) FROM PUBLIC,anon,authenticated,service_role;\n`;
sql+='GRANT EXECUTE ON FUNCTION public.preview_supplier_year_end_review(jsonb) TO authenticated,service_role;\nCOMMIT;\n';
if(fs.existsSync(file))assert.equal(fs.statSync(file).size,0);fs.writeFileSync(file,sql);prep.migration=file;fs.writeFileSync(prepFile,JSON.stringify(prep,null,2));console.log(file);
