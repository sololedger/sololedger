import fs from'node:fs'
import assert from'node:assert/strict'
const prep=JSON.parse(fs.readFileSync(process.argv[2])),file=process.argv[3],functions=JSON.parse(fs.readFileSync(prep.functionsBefore))
assert.match(file??'',/^supabase\/migrations\/\d+_kan153_receivable_review.sql$/)
const f=n=>functions.find(f=>f.signature.startsWith(n+'(')),get=n=>f(n).definition.replaceAll('\r\n','\n')
const part=(s,a,b)=>{const x=s.indexOf(a),y=s.indexOf(b,x);assert(x>=0&&y>x,a);return s.slice(x,y)},sub=(s,a,b)=>{assert(s.includes(a),a);return s.replace(a,()=>b)}
const name='book_customer_invoice_year_end_receivable_atomic',core=get(name+'_core_kan153_3e'),rows=part(core,'    jsonb_build_array(', '\n  );'),rules=part(core,'  v_year_end :=','  RETURN public.insert_customer_invoice_transaction(').replace(/\s+FOR UPDATE(?=;)/g,'').replace(/  PERFORM public.lock_vat_months\([\s\S]*?\);/g,'')
let sql='BEGIN;\nDO $pre$ BEGIN\n'+[name,name+'_core_kan153_3e','customer_invoice_review_plan_v1','confirm_customer_invoice_review','insert_customer_invoice_transaction'].map(n=>`IF md5(pg_get_functiondef('${f(n).signature}'::regprocedure))<>'${f(n).md5}' THEN RAISE EXCEPTION 'Stale preimage: ${n}'; END IF;`).join('\n')+'\nEND $pre$;\n'
sql+=`CREATE FUNCTION public.customer_invoice_receivable_rows_v1(v_invoice public.customer_invoices) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE v_output_vat_account text:=public.customer_invoice_output_vat_account(v_invoice.vat_rate);
BEGIN RETURN ${rows}; END $f$;
CREATE FUNCTION public.customer_invoice_receivable_facts_v1(p_invoice_id uuid,p_fiscal_year integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
${part(core,'DECLARE','BEGIN\n')}BEGIN
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_fiscal_year IS NULL OR p_fiscal_year<1900 OR p_fiscal_year>9999 THEN RAISE EXCEPTION 'Ogiltigt räkenskapsår.' USING ERRCODE='22023'; END IF;
 ${rules}
 PERFORM public.assert_customer_invoice_booking_vat_policy_snapshot(v_invoice,'year_end_receivable');
 IF EXISTS(SELECT 1 FROM customer_invoice_bookings WHERE user_id=v_user_id AND invoice_id=v_invoice.id AND fiscal_year=p_fiscal_year AND booking_kind='year_end_receivable') THEN RAISE EXCEPTION 'Kundfordran är redan bokförd för fakturan och året.' USING ERRCODE='23505'; END IF;
 RETURN jsonb_build_object('invoice',to_jsonb(v_invoice),'date',v_year_end,'rows',public.customer_invoice_receivable_rows_v1(v_invoice),'original_ver_nr',NULL,'original_booking',NULL);
END $f$;
`
sql+=sub(core,rows,'    public.customer_invoice_receivable_rows_v1(v_invoice)')+';\n'
sql+=sub(get('customer_invoice_review_plan_v1')," ELSE RAISE EXCEPTION 'Åtgärden stöds inte av fakturagranskningen.'",` WHEN '${name}' THEN v_facts:=public.customer_invoice_receivable_facts_v1((p_args->>'p_invoice_id')::uuid,(p_args->>'p_fiscal_year')::integer);
 ELSE RAISE EXCEPTION 'Åtgärden stöds inte av fakturagranskningen.'`)+';\n'
let confirm=get('confirm_customer_invoice_review')
confirm=sub(confirm,"'settle_customer_invoice_receivable_atomic','undo_customer_invoice_payment_atomic')","'settle_customer_invoice_receivable_atomic','undo_customer_invoice_payment_atomic','book_customer_invoice_year_end_receivable_atomic')")
confirm=sub(confirm,"dt:=CASE WHEN p_action='undo_customer_invoice_payment_atomic'",`dt:=CASE WHEN p_action='${name}' THEN make_date((args->>'p_fiscal_year')::integer,12,31) WHEN p_action='undo_customer_invoice_payment_atomic'`)
confirm=sub(confirm,"   WHEN 'undo_customer_invoice_payment_atomic' THEN",`   WHEN '${name}' THEN result:=public.${name}_core_kan153_3e(target_invoice,(args->>'p_fiscal_year')::integer,k);
   WHEN 'undo_customer_invoice_payment_atomic' THEN`)
sql+=confirm+';\n'
sql+=`CREATE FUNCTION public.preview_customer_invoice_receivables(p_invoice_ids uuid[],p_fiscal_year integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();i uuid;r jsonb;items jsonb:='[]';gross numeric:=0;net numeric:=0;vat numeric:=0;debit numeric:=0;credit numeric:=0;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF cardinality(p_invoice_ids) IS NULL OR cardinality(p_invoice_ids)<1 OR cardinality(p_invoice_ids)>200 OR array_position(p_invoice_ids,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(p_invoice_ids)x)<>cardinality(p_invoice_ids) THEN RAISE EXCEPTION 'Fakturalistan är ogiltig. Granska igen.' USING ERRCODE='22023'; END IF;
 FOREACH i IN ARRAY p_invoice_ids LOOP
  r:=public.customer_invoice_review_plan_v1('${name}',jsonb_build_object('p_invoice_id',i,'p_fiscal_year',p_fiscal_year));items:=items||jsonb_build_array(r);
  gross:=gross+(r#>>'{invoice,gross_amount}')::numeric;net:=net+(r#>>'{invoice,net_amount}')::numeric;vat:=vat+(r#>>'{invoice,vat_amount}')::numeric;debit:=debit+(r->>'total_debit')::numeric;credit:=credit+(r->>'total_credit')::numeric;
 END LOOP;
 RETURN jsonb_build_object('contract','customer-invoice-receivables-review-v1','version',1,'user_id',u,'input',jsonb_build_object('p_invoice_ids',p_invoice_ids,'p_fiscal_year',p_fiscal_year),'items',items,'totals',jsonb_build_object('gross',gross,'net',net,'vat',vat,'debit',debit,'credit',credit));
END $f$;
CREATE FUNCTION public.get_customer_invoice_review_receipt(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();k uuid;s public.standard_booking_idempotency%ROWTYPE;req jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_action<>'${name}' THEN RAISE EXCEPTION 'Åtgärden stöds inte.' USING ERRCODE='22023'; END IF;
 k:=(p_args->>'p_idempotency_key')::uuid;req:=jsonb_build_object('action',p_action)||p_args;
 SELECT * INTO s FROM standard_booking_idempotency WHERE user_id=u AND idempotency_key=k;
 IF NOT FOUND THEN RETURN NULL;END IF;
 IF s.booking_kind<>'customer_invoice' OR s.request_payload IS DISTINCT FROM req THEN RAISE EXCEPTION 'Försöksnyckeln hör till annat underlag.' USING ERRCODE='23505';END IF;
 RETURN s.result;
END $f$;
REVOKE ALL ON FUNCTION public.customer_invoice_receivable_rows_v1(customer_invoices),public.customer_invoice_receivable_facts_v1(uuid,integer),public.preview_customer_invoice_receivables(uuid[],integer),public.get_customer_invoice_review_receipt(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_customer_invoice_receivables(uuid[],integer),public.get_customer_invoice_review_receipt(text,jsonb) TO authenticated,service_role;
COMMIT;
`
fs.writeFileSync(file,sql);prep.migration=file;fs.writeFileSync(process.argv[2],JSON.stringify(prep,null,2));console.log(file)
