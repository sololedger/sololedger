// Generate only from exact captured deployed local preimages. Never installs SQL.
import assert from 'node:assert/strict'
import fs from 'node:fs'
const prep=JSON.parse(fs.readFileSync(process.argv[2],'utf8')),migration=process.argv[3]
assert.match(migration??'',/^supabase\/migrations\/\d+_kan153_foreign_booking_review.sql$/)
const funcs=JSON.parse(fs.readFileSync(prep.functionsBefore,'utf8'))
const get=n=>funcs.find(f=>f.signature===n+'(jsonb)')
const old=get('book_vat_v2_eu_service_reverse_charge_atomic'),core=get('book_vat_v2_eu_service_reverse_charge_atomic_unchecked_kan55')
const s=core.definition.replaceAll('\r\n','\n')
const part=(text,a,b)=>{const x=text.indexOf(a),y=text.indexOf(b,x);assert(x>=0&&y>x,a);return text.slice(x,y)}
const sub=(text,a,b)=>{assert(text.includes(a),a);return text.replace(a,()=>b)}
const context=`CREATE FUNCTION public.foreign_booking_context_v1(p_payload jsonb) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
 SELECT jsonb_build_object('user_id',auth.uid(),
 'profile',(SELECT jsonb_build_object('vat_status',vat_status,'domestic_sales_vat_treatment',domestic_sales_vat_treatment,'default_deduction_entitlement',default_deduction_entitlement,'foreign_purchase_reporting',foreign_purchase_reporting,'vat_period_type',vat_period_type,'vat_management_from',vat_management_from,'org_nr',org_nr,'vat_number',vat_number) FROM public.profiles WHERE id=auth.uid()),
 'payment_role',(SELECT jsonb_build_object('role',role,'account_number',account_number) FROM public.company_payment_account_roles WHERE user_id=auth.uid() AND role=p_payload->>'payment_account_role'),
 'payment_accounts',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'debit_account',debit_account,'credit_account',credit_account) ORDER BY id),'[]') FROM public.accounts WHERE user_id=auth.uid() AND (debit_account=(SELECT account_number FROM public.company_payment_account_roles WHERE user_id=auth.uid() AND role=p_payload->>'payment_account_role') OR credit_account=(SELECT account_number FROM public.company_payment_account_roles WHERE user_id=auth.uid() AND role=p_payload->>'payment_account_role'))),
 'last_closed_year',(SELECT max(year) FROM public.closed_years WHERE user_id=auth.uid()),
 'vat_periods',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'period_start',period_start,'period_end',period_end,'period_type',period_type,'status',status,'source',source) ORDER BY id),'[]') FROM public.vat_periods WHERE user_id=auth.uid() AND source='sololedger' AND (p_payload->>'date')::date BETWEEN period_start AND period_end));
 $f$;
`
let declarations=part(s,'DECLARE','BEGIN\n').replace('v_user_id uuid := auth.uid();',"v_user_id uuid := (p_context->>'user_id')::uuid;")
declarations=declarations.replace('  v_idempotency_key uuid;', '  v_plan jsonb;v_rows jsonb;v_last_year integer;v_cost numeric;')
const validation=part(s,"  IF p_payload->>'date' IS NULL",'  IF v_payment_account_role IN (')
const snapshot=part(s,'  v_snapshot := jsonb_build_object(','  INSERT INTO public.vat_audit_snapshots (')
const helper=`CREATE FUNCTION public.foreign_booking_plan_v1(p_payload jsonb,p_context jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
${declarations}BEGIN
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Ogiltig VAT V2-payload.' USING ERRCODE='22023'; END IF;
 IF p_payload ? 'journal_rows' OR p_payload ? 'journalRows' OR p_payload ? 'audit_snapshot' OR p_payload ? 'auditSnapshot' THEN RAISE EXCEPTION 'Journal och auditdata härleds av servern.' USING ERRCODE='22023'; END IF;
${validation}
 IF p_context IS NULL THEN RETURN jsonb_build_object('date',v_date,'description',v_description); END IF;
 IF v_payment_account_role NOT IN ('business_payment_account','owner_private_payment') OR p_payload ? 'payment_account_number' THEN RAISE EXCEPTION 'Betalningskontot ska härledas från sparad betalningsroll.' USING ERRCODE='22023'; END IF;
 v_payment_account_number:=p_context#>>'{payment_role,account_number}';
 IF v_payment_account_number IS NULL THEN RAISE EXCEPTION 'Betalningskonto för % är inte inställt.',v_payment_account_role USING ERRCODE='23514'; END IF;
 IF NOT coalesce(public.payment_account_is_valid_for_payment_role(v_payment_account_role,v_payment_account_number),false) THEN RAISE EXCEPTION 'Ogiltigt betalningskonto.' USING ERRCODE='23514'; END IF;
 IF jsonb_array_length(p_context->'payment_accounts')=0 THEN RAISE EXCEPTION 'Betalningskontot finns inte i användarens kontoplan.' USING ERRCODE='23503'; END IF;
 IF v_deduction_entitlement='full' THEN PERFORM public.ordinary_purchase_vat_facts_v1('full',p_context#>>'{profile,default_deduction_entitlement}','utlandsinköp'); END IF;
 v_last_year:=(p_context->>'last_closed_year')::integer;
 IF v_last_year IS NOT NULL AND v_date<=make_date(v_last_year,12,31) THEN RAISE EXCEPTION 'Räkenskapsåret skyddas av årslåset för %.',v_last_year USING ERRCODE='23514'; END IF;
 SELECT count(*),count(*) FILTER(WHERE x->>'status' IN ('closed','declared')) INTO v_matching_vat_periods,v_blocking_vat_periods FROM jsonb_array_elements(p_context->'vat_periods') x;
 IF v_matching_vat_periods>1 THEN RAISE EXCEPTION 'Flera överlappande SoloLedger-momsperioder matchar datumet.' USING ERRCODE='23514'; END IF;
 IF v_blocking_vat_periods>0 THEN RAISE EXCEPTION 'Momsperioden är stängd eller deklarerad.' USING ERRCODE='23514'; END IF;
 IF v_file_url IS NOT NULL AND (split_part(v_file_url,'/',1)<>v_user_id::text OR v_file_url !~ '^[^/]+/.+' OR v_file_url ~ '(^|/)(\\.|\\.\\.)?(/|$)' OR position(chr(92) IN v_file_url)>0) THEN RAISE EXCEPTION 'Bilagan måste vara en egen fil i bilagelagringen.' USING ERRCODE='42501'; END IF;
 v_written_debit:=round(v_taxable_base+v_expected_vat_amount,2);v_written_credit:=v_written_debit;
${snapshot}
 SELECT jsonb_agg(jsonb_build_object('account_number',r->>'accountNumber','debit',r->'debit','credit',r->'credit','date',v_date,'user_id',v_user_id,'description',CASE r->>'role' WHEN 'deductible_calculated_input_vat' THEN 'Beräknad ingående moms på '||v_description WHEN 'non_deductible_calculated_vat_cost' THEN 'Ej avdragsgill beräknad moms på '||v_description WHEN 'calculated_output_vat' THEN 'Beräknad utgående moms på '||v_description ELSE v_description END) ORDER BY ord) INTO v_rows FROM jsonb_array_elements(v_snapshot#>'{journal,rows}') WITH ORDINALITY AS x(r,ord);
 v_cost:=round(v_taxable_base+v_output_vat_amount-v_deductible_input_vat_amount,2);
 RETURN jsonb_build_object('contract','foreign-review-v1','version',1,'input',p_payload-'idempotency_key'-'review_version'-'expected_review','context',p_context,
 'normalized',jsonb_build_object('date',v_date,'description',v_description,'file_url',v_file_url,'payment_account_number',v_payment_account_number,'payment_account_role',v_payment_account_role,'business_facts',v_business_facts),
 'amounts',jsonb_build_object('invoice_amount',v_taxable_base,'calculation_rate',25,'output_vat',v_output_vat_amount,'deductible_vat',v_deductible_input_vat_amount,'deduction',v_deduction_entitlement,'vat_due',v_output_vat_amount-v_deductible_input_vat_amount,'cost',v_cost),
 'journal_rows',v_rows,'total_debit',v_written_debit,'total_credit',v_written_credit,'audit_snapshot',v_snapshot);
END $f$;
`
const preview=`CREATE FUNCTION public.preview_foreign_booking(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_payload ? 'idempotency_key' OR p_payload ? 'review_version' OR p_payload ? 'expected_review' THEN RAISE EXCEPTION 'Granskningen får inte skapa ett bokningsförsök.' USING ERRCODE='22023'; END IF;
 PERFORM public.foreign_booking_plan_v1(p_payload,NULL);
 RETURN public.foreign_booking_plan_v1(p_payload,public.foreign_booking_context_v1(p_payload));
END $f$;
`
// Core legacy path is preserved. New branch uses the shared plan before allocating numbers.
let writer=sub(s,'  v_idempotency_key uuid;', '  v_plan jsonb;v_reviewed boolean;\n  v_idempotency_key uuid;')
writer=sub(writer,'  SELECT public.get_next_ver_nr(v_user_id)',`  v_reviewed:=p_payload ? 'review_version' OR p_payload ? 'expected_review';
 IF v_reviewed THEN
  PERFORM 1 FROM public.vat_periods WHERE user_id=v_user_id AND source='sololedger' AND v_date BETWEEN period_start AND period_end ORDER BY id FOR SHARE;
  v_plan:=public.foreign_booking_plan_v1(p_payload,public.foreign_booking_context_v1(p_payload));
  IF p_payload->'expected_review' IS DISTINCT FROM v_plan THEN RAISE EXCEPTION 'Underlaget har ändrats. Granska utlandsköpet igen.' USING ERRCODE='22023'; END IF;
  v_request_canonical:=v_request_canonical||jsonb_build_object('_review_request',p_payload);
 END IF;
  SELECT public.get_next_ver_nr(v_user_id)`)
const journal=part(writer,'  INSERT INTO public.journal_entries (','  SELECT\n    coalesce(sum(coalesce(debit, 0)), 0)::numeric,')
writer=sub(writer,journal,` IF v_reviewed THEN
 INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id)
 SELECT v_tx_id,v_ver_nr,r.account_number,r.debit,r.credit,r.description,r.date,r.user_id FROM jsonb_to_recordset(v_plan->'journal_rows') AS r(account_number text,debit numeric,credit numeric,description text,date date,user_id uuid);
 ELSE
${journal} END IF;
`)
writer=sub(writer,'  INSERT INTO public.vat_audit_snapshots (',"  IF v_reviewed THEN v_snapshot:=v_plan->'audit_snapshot'; END IF;\n  INSERT INTO public.vat_audit_snapshots (")
writer=sub(writer,'  INSERT INTO public.vat_v2_booking_idempotency (',` IF v_reviewed THEN v_result:=v_result||jsonb_build_object('review_contract','foreign-review-v1','attempt_user',v_user_id,'attempt_key',v_idempotency_key,'attempt_kind','foreign','attempt_request',p_payload); END IF;
  INSERT INTO public.vat_v2_booking_idempotency (`)
let wrapper=old.definition.replaceAll('\r\n','\n')
wrapper=sub(wrapper,'  v_closed jsonb;', '  v_closed jsonb;v_saved public.vat_v2_booking_idempotency%ROWTYPE;v_reviewed boolean;')
wrapper=sub(wrapper,"  v_closed:=public.purchase_closed_receipt_kan153('foreign',p_payload);",`  v_closed:=public.purchase_closed_receipt_kan153('foreign',p_payload);
  v_reviewed:=p_payload ? 'review_version' OR p_payload ? 'expected_review';
  IF v_reviewed THEN
   IF v_closed IS NOT NULL THEN RETURN v_closed; END IF;
   IF p_payload->'review_version' IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(p_payload->'expected_review') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Granskningsversionen stöds inte. Granska igen.' USING ERRCODE='22023'; END IF;
   SELECT * INTO v_saved FROM public.vat_v2_booking_idempotency WHERE user_id=v_user_id AND idempotency_key=v_idempotency_key;
   IF FOUND THEN
    IF v_saved.request_canonical->'_review_request' IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'Försöksnyckeln hör till ett annat granskat underlag.' USING ERRCODE='23505'; END IF;
    RETURN v_saved.result||jsonb_build_object('idempotent_replay',true);
   END IF;
   BEGIN
    -- Stable profile prevents supported period creation; role/account rows protect payment facts.
    PERFORM 1 FROM public.profiles WHERE id=v_user_id FOR SHARE;
    PERFORM 1 FROM public.company_payment_account_roles WHERE user_id=v_user_id AND role=p_payload->>'payment_account_role' FOR SHARE;
    PERFORM 1 FROM public.accounts WHERE user_id=v_user_id AND (debit_account=p_payload#>>'{expected_review,normalized,payment_account_number}' OR credit_account=p_payload#>>'{expected_review,normalized,payment_account_number}') ORDER BY id FOR SHARE;
    IF p_payload->>'deduction_entitlement'='full' THEN PERFORM public.assert_full_input_vat_deduction_allowed(v_user_id,'full','utlandsinköp'); END IF;
    RETURN public.book_vat_v2_eu_service_reverse_charge_atomic_unchecked_kan55(p_payload);
   EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' OR SQLSTATE '42501' THEN
    -- All economic work rolled back; original year/key domains remain held.
    v_closed:=jsonb_build_object('success',false,'confirmed_rejection',true,'outcome','rejected','attempt_closed',true,'review_required',true,'review_contract','foreign-review-v1','attempt_user',v_user_id,'attempt_key',v_idempotency_key,'attempt_kind','foreign','attempt_request',p_payload,'message',SQLERRM,'error_code',SQLSTATE);
    INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(v_user_id,v_idempotency_key,'foreign_closed',p_payload,v_closed);
    RETURN v_closed;
   END;
  END IF;`)
const sql=`-- KAN153 5J. Forward-only. Existing legacy payloads, native/closed receipts and protections preserved.
BEGIN;
DO $preflight$ BEGIN
 IF md5(pg_get_functiondef('public.book_vat_v2_eu_service_reverse_charge_atomic(jsonb)'::regprocedure))<>${"'"+old.md5+"'"} OR md5(pg_get_functiondef('public.book_vat_v2_eu_service_reverse_charge_atomic_unchecked_kan55(jsonb)'::regprocedure))<>${"'"+core.md5+"'"} THEN RAISE EXCEPTION 'Unexpected foreign booking preimage'; END IF;
 IF to_regprocedure('public.preview_periodized_booking(jsonb)') IS NULL OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.transactions'::regclass AND tgname='record_transaction_attachment' AND tgenabled='O') OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.vat_v2_booking_idempotency'::regclass AND tgname='guard_attempt_receipt_kan153' AND tgenabled='O') THEN RAISE EXCEPTION 'Requires approved local 5H/3E/KAN128'; END IF;
END $preflight$;
${context}${helper}${preview}${writer};
${wrapper};
REVOKE ALL ON FUNCTION public.foreign_booking_context_v1(jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.foreign_booking_plan_v1(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.preview_foreign_booking(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_foreign_booking(jsonb) TO authenticated,service_role;
COMMIT;
`
fs.writeFileSync(migration,sql)
fs.writeFileSync(process.argv[2],JSON.stringify({...prep,migration},null,2)+'\n')
console.log(JSON.stringify({migration,preparation:process.argv[2]}))
