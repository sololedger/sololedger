// Generate from inspected local preimages. No database connection or installation.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const prep=JSON.parse(fs.readFileSync(process.argv[2])),file=process.argv[3]
assert.match(file??'',/^supabase\/migrations\/\d+_kan153_invoice_review.sql$/)
const funcs=JSON.parse(fs.readFileSync(prep.functionsBefore)),get=n=>funcs.find(f=>f.signature.startsWith(n+'(')).definition.replaceAll('\r\n','\n')
const names=['create_customer_invoice_atomic','record_customer_invoice_payment_atomic','settle_customer_invoice_receivable_atomic','undo_customer_invoice_payment_atomic']
const part=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert(x>=0&&y>x,a);return s.slice(x,y)}
const sub=(s,a,b)=>{assert(s.includes(a),a);return s.replace(a,()=>b)}
const cores=names.map(n=>get(n+'_core_kan153_3e'))
let sql='BEGIN;\n'
// Refuse a stale installation. Includes wrappers and relevant helper definitions.
sql+='DO $pre$ BEGIN\n'+[...names,...names.map(n=>n+'_core_kan153_3e'),'insert_customer_invoice_transaction','lock_accounting_year_boundary'].map(n=>{
 const f=funcs.find(f=>f.signature.startsWith(n+'('));return `IF md5(pg_get_functiondef(${JSON.stringify(f.signature).replace(/^"|"$/g,"'")}::regprocedure))<> '${f.md5}' THEN RAISE EXCEPTION 'Stale preimage: ${n}'; END IF;`
}).join('\n')+'\nEND $pre$;\n'
// Single source for creation normalization/amounts/policy and payment journal construction.
const create=cores[0],createRules=part(create,"  v_invoice_number :=",'  INSERT INTO public.customer_invoices (')
const createDecl=part(create,'DECLARE','BEGIN\n')
sql+=`CREATE FUNCTION public.customer_invoice_registration_plan_v1(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$\n${createDecl}BEGIN
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 ${createRules}
 RETURN jsonb_build_object('invoice_number',v_invoice_number,'customer_name',v_customer_name,'customer_country','SE','currency','SEK','invoice_date',v_invoice_date,'service_date',v_service_date,'due_date',v_due_date,'gross_amount',v_gross_amount,'net_amount',v_net_amount,'vat_amount',v_vat_amount,'vat_rate',v_vat_rate,'vat_treatment',v_vat_treatment,'attachment_url',v_attachment_url,'vat_policy',v_vat_policy-'captured_at');
END $f$;\n`
// Timestamp is audit metadata, not an economic fact. Capture it only at write time.
let createWriter=sub(create,createRules,`  v_plan:=public.customer_invoice_registration_plan_v1(p_payload);
  SELECT invoice_number,customer_name,invoice_date,service_date,due_date,gross_amount,net_amount,vat_amount,vat_rate,vat_treatment,attachment_url INTO v_invoice_number,v_customer_name,v_invoice_date,v_service_date,v_due_date,v_gross_amount,v_net_amount,v_vat_amount,v_vat_rate,v_vat_treatment,v_attachment_url FROM jsonb_populate_record(NULL::public.customer_invoices,v_plan);
  v_vat_policy:=v_plan->'vat_policy'||jsonb_build_object('captured_at',now());
`)
createWriter=sub(createWriter,'  v_vat_policy jsonb;','  v_vat_policy jsonb; v_plan jsonb;')
sql+=createWriter+';\n'
const rowExpr=cores.slice(1,3).map(s=>part(s,'    jsonb_build_array(', '\n  );\n'))
sql+=`CREATE FUNCTION public.customer_invoice_payment_rows_v1(v_invoice public.customer_invoices,p_action text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE v_output_vat_account text:=public.customer_invoice_output_vat_account(v_invoice.vat_rate);
BEGIN
 IF p_action='record_customer_invoice_payment_atomic' THEN RETURN ${rowExpr[0]};
 ELSIF p_action='settle_customer_invoice_receivable_atomic' THEN RETURN ${rowExpr[1]};
 ELSE RAISE EXCEPTION 'Ogiltig betalningsåtgärd.' USING ERRCODE='22023'; END IF;
END $f$;\n`
for(let i=1;i<3;i++)sql+=sub(cores[i],rowExpr[i-1],`    public.customer_invoice_payment_rows_v1(v_invoice,'${names[i]}')`)+';\n'
// A single reversal-row function is used by preview and the existing reversal writer.
sql+=`CREATE FUNCTION public.customer_invoice_reversal_rows_v1(p_invoice public.customer_invoices,p_transaction uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
 SELECT coalesce(jsonb_agg(jsonb_build_object('account_number',je.account_number,'debit',je.credit,'credit',je.debit,'description','Ångrad betalning kundfaktura '||p_invoice.invoice_number||': '||coalesce(je.description,'')) ORDER BY je.id),'[]') FROM public.journal_entries je WHERE je.user_id=auth.uid() AND je.user_id=p_invoice.user_id AND je.transaction_id=p_transaction;
$f$;\n`
const reversal=part(cores[3],'  SELECT\n    v_reversal_tx_id,','\n  v_reversal_kind :=')
sql+=sub(cores[3],reversal,`  SELECT v_reversal_tx_id,v_reversal_ver_nr,x.account_number,x.debit,x.credit,x.description,v_reversal_date,v_user_id
  FROM jsonb_to_recordset(public.customer_invoice_reversal_rows_v1(v_invoice,v_payment.transaction_id)) x(account_number text,debit numeric,credit numeric,description text);
`)+';\n'
// Original prewrite validations are reused verbatim, removing writes/locks only.
let branches=''
for(let i=1;i<4;i++){
 let rules=part(cores[i],'  SELECT *\n    INTO v_invoice',i===3?'  SELECT public.get_next_ver_nr':'  v_result := public.insert_customer_invoice_transaction(')
 rules=rules.replace(/\s+FOR UPDATE(?=;)/g,'').replace(/  PERFORM public.lock_vat_months\([\s\S]*?\);/g,'')
 const decl=part(cores[i],'DECLARE','BEGIN\n').replace('  v_result jsonb;','  v_result jsonb;')
 sql+=`CREATE FUNCTION public.customer_invoice_action_facts_${i}_v1(p_invoice_id uuid,p_payment_date date DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
 ${decl}BEGIN
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 ${rules}
 ${i===1?"PERFORM public.assert_customer_invoice_booking_vat_policy_snapshot(v_invoice,'payment_same_year');":''}
 RETURN jsonb_build_object('invoice',to_jsonb(v_invoice),'date',${i===3?'v_reversal_date':'p_payment_date'},'rows',${i===3?'public.customer_invoice_reversal_rows_v1(v_invoice,v_payment.transaction_id)':`public.customer_invoice_payment_rows_v1(v_invoice,'${names[i]}')`},'original_ver_nr',${i===3?'v_original_ver_nr':'NULL'},'original_booking',${i===3?'to_jsonb(v_payment)':'NULL'});
 END $f$;\n`
 branches+=` WHEN '${names[i]}' THEN v_facts:=public.customer_invoice_action_facts_${i}_v1((p_args->>'p_invoice_id')::uuid,(p_args->>'p_payment_date')::date);\n`
}
sql+=`CREATE FUNCTION public.customer_invoice_review_plan_v1(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();v_facts jsonb;v_invoice jsonb;v_date date;v_rows jsonb;v_context jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF jsonb_typeof(p_args) IS DISTINCT FROM 'object' OR p_args ?| ARRAY['p_idempotency_key','p_expected_review','p_review_version'] OR coalesce(p_args->'p_payload','{}') ?| ARRAY['idempotency_key','review_version','expected_review'] THEN RAISE EXCEPTION 'Ogiltigt granskningsunderlag.' USING ERRCODE='22023'; END IF;
 CASE p_action
 WHEN 'create_customer_invoice_atomic' THEN v_facts:=jsonb_build_object('invoice',public.customer_invoice_registration_plan_v1(p_args->'p_payload'),'date',NULL,'rows','[]'::jsonb,'original_ver_nr',NULL,'original_booking',NULL);
 ${branches}
 ELSE RAISE EXCEPTION 'Åtgärden stöds inte av fakturagranskningen.' USING ERRCODE='22023'; END CASE;
 v_invoice:=v_facts->'invoice';v_date:=(v_facts->>'date')::date;v_rows:=v_facts->'rows';
 SELECT jsonb_build_object('user_id',u,'profile',(SELECT jsonb_build_object('vat_status',vat_status,'domestic_sales_vat_treatment',domestic_sales_vat_treatment,'vat_period_type',vat_period_type,'vat_management_from',vat_management_from) FROM profiles WHERE id=u),
 'last_closed_year',(SELECT max(year) FROM closed_years WHERE user_id=u),
 'bookings',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.id),'[]') FROM customer_invoice_bookings b WHERE b.user_id=u AND b.invoice_id=(v_invoice->>'id')::uuid),
 'original_journal',(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id),'[]') FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=(v_facts#>>'{original_booking,transaction_id}')::uuid),
 'vat_periods',(SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.id),'[]') FROM vat_periods p WHERE p.user_id=u AND p.source='sololedger' AND (v_date BETWEEN period_start AND period_end OR (v_facts#>>'{original_booking,booking_date}')::date BETWEEN period_start AND period_end))) INTO v_context;
 RETURN jsonb_build_object('contract','customer-invoice-review-v1','version',1,'action',p_action,'input',p_args,'context',v_context,'invoice',v_invoice,'date',v_date,'journal_rows',v_rows,'original_ver_nr',v_facts->'original_ver_nr','total_debit',(SELECT coalesce(sum((x->>'debit')::numeric),0) FROM jsonb_array_elements(v_rows)x),'total_credit',(SELECT coalesce(sum((x->>'credit')::numeric),0) FROM jsonb_array_elements(v_rows)x));
END $f$;
CREATE FUNCTION public.preview_customer_invoice_review(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$ SELECT public.customer_invoice_review_plan_v1(p_action,p_args); $f$;
CREATE FUNCTION public.confirm_customer_invoice_review(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();k uuid;req jsonb;old public.standard_booking_idempotency%ROWTYPE;actual jsonb;expected jsonb;args jsonb;result jsonb;target_invoice uuid;dt date;original_dt date;
BEGIN
 PERFORM public.lock_accounting_year_boundary(u,false);
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_action NOT IN ('create_customer_invoice_atomic','record_customer_invoice_payment_atomic','settle_customer_invoice_receivable_atomic','undo_customer_invoice_payment_atomic') THEN RAISE EXCEPTION 'Ogiltig fakturaåtgärd.' USING ERRCODE='22023'; END IF;
 k:=coalesce(p_args#>>'{p_payload,idempotency_key}',p_args->>'p_idempotency_key')::uuid;
 IF k IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas.' USING ERRCODE='22023'; END IF;
 req:=jsonb_build_object('action',p_action)||p_args;
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||u::text||':'||k::text,0));
 SELECT * INTO old FROM standard_booking_idempotency WHERE user_id=u AND idempotency_key=k;
 IF FOUND THEN
  IF old.booking_kind<>'customer_invoice' OR old.request_payload IS DISTINCT FROM req THEN RAISE EXCEPTION 'Försöksnyckeln hör till annat underlag.' USING ERRCODE='23505'; END IF;
  RETURN old.result||jsonb_build_object('idempotent_replay',true);
 END IF;
 IF EXISTS(SELECT 1 FROM customer_invoice_bookings WHERE user_id=u AND idempotency_key=k) THEN RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas.' USING ERRCODE='23514'; END IF;
 BEGIN
  expected:=CASE WHEN p_action='create_customer_invoice_atomic' THEN p_args#>'{p_payload,expected_review}' ELSE p_args->'p_expected_review' END;
  IF (CASE WHEN p_action='create_customer_invoice_atomic' THEN p_args#>'{p_payload,review_version}' ELSE p_args->'p_review_version' END) IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(expected) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Granskningsversionen stöds inte. Granska igen.' USING ERRCODE='22023'; END IF;
  args:=CASE WHEN p_action='create_customer_invoice_atomic' THEN jsonb_build_object('p_payload',(p_args->'p_payload')-'idempotency_key'-'review_version'-'expected_review') ELSE p_args-'p_idempotency_key'-'p_review_version'-'p_expected_review' END;
  target_invoice:=(args->>'p_invoice_id')::uuid;
  PERFORM 1 FROM customer_invoices WHERE user_id=u AND id=target_invoice FOR UPDATE;
  PERFORM 1 FROM customer_invoice_bookings WHERE user_id=u AND customer_invoice_bookings.invoice_id=target_invoice ORDER BY id FOR UPDATE;
  PERFORM 1 FROM profiles WHERE id=u FOR SHARE;
  dt:=CASE WHEN p_action='undo_customer_invoice_payment_atomic' THEN greatest(current_date,(SELECT paid_at FROM customer_invoices WHERE id=target_invoice AND user_id=u)) ELSE (args->>'p_payment_date')::date END;
  SELECT paid_at INTO original_dt FROM customer_invoices WHERE id=target_invoice AND user_id=u;
  PERFORM 1 FROM transactions t WHERE t.user_id=u AND t.id IN(SELECT transaction_id FROM customer_invoice_bookings b WHERE b.user_id=u AND b.invoice_id=target_invoice) ORDER BY t.id FOR UPDATE;
  PERFORM 1 FROM journal_entries e WHERE e.user_id=u AND e.transaction_id IN(SELECT transaction_id FROM customer_invoice_bookings b WHERE b.user_id=u AND b.invoice_id=target_invoice) ORDER BY e.id FOR SHARE;
  IF dt IS NOT NULL THEN PERFORM public.lock_vat_months(u,array_remove(ARRAY[dt,original_dt],NULL)); END IF;
  PERFORM 1 FROM vat_periods WHERE user_id=u AND source='sololedger' AND (dt BETWEEN period_start AND period_end OR original_dt BETWEEN period_start AND period_end) ORDER BY id FOR SHARE;
  actual:=public.customer_invoice_review_plan_v1(p_action,args);
  IF actual IS DISTINCT FROM expected THEN RAISE EXCEPTION 'Fakturaunderlaget har ändrats. Uppdatera och granska igen.' USING ERRCODE='23514'; END IF;
  CASE p_action
   WHEN 'create_customer_invoice_atomic' THEN result:=public.create_customer_invoice_atomic_core_kan153_3e(p_args->'p_payload');
   WHEN 'record_customer_invoice_payment_atomic' THEN result:=public.record_customer_invoice_payment_atomic_core_kan153_3e(target_invoice,dt,k);
   WHEN 'settle_customer_invoice_receivable_atomic' THEN result:=public.settle_customer_invoice_receivable_atomic_core_kan153_3e(target_invoice,dt,k);
   WHEN 'undo_customer_invoice_payment_atomic' THEN result:=public.undo_customer_invoice_payment_atomic_core_kan153_3e(target_invoice,k);
  END CASE;
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' THEN
  IF EXISTS(SELECT 1 FROM customer_invoice_bookings WHERE user_id=u AND idempotency_key=k) THEN RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas.'; END IF;
  result:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'review_required',true,'message',SQLERRM,'error_code',SQLSTATE);
 END;
 result:=result||jsonb_build_object('review_contract','customer-invoice-review-v1','attempt_user',u,'attempt_key',k,'attempt_request',req);
 INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(u,k,'customer_invoice',req,result);
 RETURN result;
END $f$;
`
const signatures=['customer_invoice_registration_plan_v1(jsonb)','customer_invoice_payment_rows_v1(customer_invoices,text)','customer_invoice_reversal_rows_v1(customer_invoices,uuid)',...[1,2,3].map(i=>`customer_invoice_action_facts_${i}_v1(uuid,date)`),'customer_invoice_review_plan_v1(text,jsonb)','preview_customer_invoice_review(text,jsonb)','confirm_customer_invoice_review(text,jsonb)']
for(const s of signatures)sql+=`REVOKE ALL ON FUNCTION public.${s} FROM PUBLIC,anon,authenticated,service_role;\n`
for(const s of signatures.slice(-2))sql+=`GRANT EXECUTE ON FUNCTION public.${s} TO authenticated,service_role;\n`
sql+='COMMIT;\n';fs.writeFileSync(file,sql);prep.migration=file;fs.writeFileSync(process.argv[2],JSON.stringify(prep,null,2));console.log(file)
