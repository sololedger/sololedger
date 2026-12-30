// Extract the exact inspected local economic preimage. Generates SQL; never installs.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const prep=JSON.parse(fs.readFileSync(process.argv[2])),migration=process.argv[3]
assert.match(migration??'',/^supabase\/migrations\/\d+_kan153_fixed_asset_review.sql$/)
const funcs=JSON.parse(fs.readFileSync(prep.functionsBefore)),get=n=>funcs.find(f=>f.signature===n+'(jsonb)')
const core=get('book_fixed_asset_acquisition_atomic_unchecked_kan54'),old=get('book_fixed_asset_acquisition_atomic'),s=core.definition.replaceAll('\r\n','\n')
const part=(text,a,b)=>{const x=text.indexOf(a),y=text.indexOf(b,x);assert(x>=0&&y>x,a);return text.slice(x,y)}
const sub=(text,a,b)=>{assert(text.includes(a),a);return text.replace(a,()=>b)}
const declarations=part(s,'DECLARE','BEGIN\n').replace('  v_result jsonb;','  v_result jsonb;v_context jsonb;v_rows jsonb;v_reclass_rows jsonb;v_prior jsonb;')
let rules=part(s,"  IF p_payload->>'date' IS NULL",'  SELECT public.get_next_ver_nr(v_user_id) INTO v_ver_nr;')
rules=rules.replace(/  PERFORM pg_advisory_xact_lock[^\n]*\n/g,'').replace(/  PERFORM public.lock_vat_months[^\n]*\n/g,'').replaceAll('    FOR UPDATE;','    ;').replaceAll('      FOR UPDATE;','      ;').replaceAll('      FOR UPDATE','')
const groupInsert=part(rules,'      INSERT INTO public.fixed_asset_acquisition_groups (','    END IF;')
rules=sub(rules,groupInsert,'      -- A prospective new group has no identity or stored membership yet.\n      NULL;\n')
// Original role helper only reads; full deduction uses the original profile fact.
const helper=`CREATE FUNCTION public.fixed_asset_acquisition_plan_v1(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
${declarations}BEGIN
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Inventarieunderlaget är ogiltigt.' USING ERRCODE='22023'; END IF;
${rules}
 IF EXISTS(SELECT 1 FROM public.closed_years WHERE user_id=v_user_id AND v_date<=make_date(year,12,31)) THEN RAISE EXCEPTION 'Datumet skyddas av årslåset.' USING ERRCODE='23514'; END IF;
 IF v_vat_deduction_entitlement='full' AND (SELECT default_deduction_entitlement FROM public.profiles WHERE id=v_user_id) IS DISTINCT FROM 'full' THEN RAISE EXCEPTION 'Företagsprofilen tillåter inte fullt momsavdrag för inventarieinköp.' USING ERRCODE='23514'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.id),'[]') INTO v_prior FROM public.fixed_assets a WHERE a.user_id=v_user_id AND a.id=ANY(v_prior_asset_ids);
 SELECT jsonb_build_object('user_id',v_user_id,
 'profile',(SELECT jsonb_build_object('vat_status',vat_status,'domestic_sales_vat_treatment',domestic_sales_vat_treatment,'default_deduction_entitlement',default_deduction_entitlement,'vat_period_type',vat_period_type,'vat_management_from',vat_management_from,'org_nr',org_nr,'vat_number',vat_number) FROM public.profiles WHERE id=v_user_id),
 'payment_role',(SELECT jsonb_build_object('role',role,'account_number',account_number) FROM public.company_payment_account_roles WHERE user_id=v_user_id AND role=v_payment_account_role),
 'payment_accounts',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'name',name,'debit_account',debit_account,'credit_account',credit_account) ORDER BY id),'[]') FROM public.accounts WHERE user_id=v_user_id AND (debit_account=v_payment_account_number OR credit_account=v_payment_account_number)),
 'last_closed_year',(SELECT max(year) FROM public.closed_years WHERE user_id=v_user_id),
 'vat_periods',(SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY id),'[]') FROM public.vat_periods v WHERE user_id=v_user_id AND source='sololedger' AND v_date BETWEEN period_start AND period_end),
 'depreciation_runs',(SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY fiscal_year),'[]') FROM public.fixed_asset_depreciation_runs r WHERE user_id=v_user_id AND fiscal_year>=v_fiscal_year),
 'group',(SELECT to_jsonb(g) FROM public.fixed_asset_acquisition_groups g WHERE user_id=v_user_id AND id=v_acquisition_group_id),
 'prior_assets',v_prior,'tax_rule',v_tax_params) INTO v_context;
 SELECT jsonb_agg(jsonb_build_object('account_number',a,'debit',d,'credit',c,'description',label,'date',v_date,'user_id',v_user_id) ORDER BY n) INTO v_rows FROM (VALUES
 (1,CASE WHEN v_decision_type='capitalized' THEN '1220' ELSE '5410' END,v_current_acquisition_basis_amount,0::numeric,v_description),
 (2,'2641',v_deductible_vat_amount,0::numeric,'Ingående moms på '||v_description),
 (3,v_payment_account_number,0::numeric,v_paid_amount,v_description)) x(n,a,d,c,label) WHERE n<>2 OR d>0;
 SELECT coalesce(jsonb_agg(jsonb_build_object('account_number',a,'debit',d,'credit',c,'description','Omklassning till inventarium: '||v_group_name,'date',v_date,'user_id',v_user_id) ORDER BY n),'[]') INTO v_reclass_rows FROM (VALUES (1,'1220',v_reclassification_amount,0::numeric),(2,'5410',0::numeric,v_reclassification_amount)) x(n,a,d,c) WHERE v_reclassification_amount>0;
 RETURN jsonb_build_object('contract','fixed-asset-review-v1','version',1,'input',p_payload,'context',v_context,
 'normalized',jsonb_build_object('date',v_date,'description',v_description,'payment_account_role',v_payment_account_role,'payment_account_number',v_payment_account_number,'file_url',nullif(p_payload->>'file_url',''),'decision_type',v_decision_type,'status',v_status,'useful_life_answer',v_useful_life_answer),
 'amounts',jsonb_build_object('gross',v_paid_amount,'taxable_base',v_taxable_base_amount,'supplier_vat',v_supplier_vat_amount,'deductible_vat',v_deductible_vat_amount,'non_deductible_vat',v_non_deductible_vat_amount,'expensed',v_expensed_amount,'capitalized',v_capitalized_amount,'reclassification',v_reclassification_amount,'result_change',v_reclassification_amount-v_expensed_amount,'asset_value_change',v_capitalized_amount+v_reclassification_amount),
 'group',jsonb_build_object('id',v_acquisition_group_id,'name',v_group_name,'connection_assessment',v_connection_assessment,'threshold_basis',v_threshold_basis_amount,'half_price_base_amount',v_half_price_base_amount,'planned_basis',v_planned_group_basis_amount,'prior_asset_ids',to_jsonb(ARRAY(SELECT unnest(v_prior_asset_ids) ORDER BY 1)),'prior_assets',v_prior),
 'journals',jsonb_build_array(jsonb_build_object('kind','acquisition','date',v_date,'rows',v_rows,'total_debit',v_paid_amount,'total_credit',v_paid_amount))||CASE WHEN v_reclassification_amount>0 THEN jsonb_build_array(jsonb_build_object('kind','reclassification','date',v_date,'rows',v_reclass_rows,'total_debit',v_reclassification_amount,'total_credit',v_reclassification_amount)) ELSE '[]'::jsonb END);
END $f$;
CREATE FUNCTION public.preview_fixed_asset_acquisition(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
BEGIN
 IF p_payload ? 'idempotency_key' OR p_payload ? 'review_version' OR p_payload ? 'expected_review' THEN RAISE EXCEPTION 'Granskningen får inte starta ett bokningsförsök.' USING ERRCODE='22023'; END IF;
 RETURN public.fixed_asset_acquisition_plan_v1(p_payload);
END $f$;
`
let writer=s.replace('  v_result jsonb;','  v_result jsonb;v_review jsonb;')
// Under the original boundaries and key lock, acquire the pre-existing inventory-year
// domain before profile/payment/month/period/member/group rows. No economic writes yet.
const lockAndPlan=`  IF p_payload ? 'review_version' OR p_payload ? 'expected_review' THEN
    PERFORM pg_advisory_xact_lock(hashtextextended('kan62-fixed-assets:'||v_user_id::text||':'||extract(year FROM (p_payload->>'date')::date)::integer::text,0));
    PERFORM 1 FROM public.profiles WHERE id=v_user_id FOR SHARE;
    PERFORM 1 FROM public.company_payment_account_roles WHERE user_id=v_user_id AND role=p_payload->>'payment_account_role' FOR SHARE;
    PERFORM 1 FROM public.accounts WHERE user_id=v_user_id AND (debit_account=p_payload#>>'{expected_review,normalized,payment_account_number}' OR credit_account=p_payload#>>'{expected_review,normalized,payment_account_number}') ORDER BY id FOR SHARE;
    PERFORM public.lock_vat_months(v_user_id,ARRAY[(p_payload->>'date')::date]);
    PERFORM 1 FROM public.vat_periods WHERE user_id=v_user_id AND source='sololedger' AND (p_payload->>'date')::date BETWEEN period_start AND period_end ORDER BY id FOR SHARE;
    PERFORM 1 FROM public.fixed_assets WHERE user_id=v_user_id AND fiscal_year=extract(year FROM (p_payload->>'date')::date)::integer ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.fixed_asset_acquisition_groups WHERE user_id=v_user_id AND fiscal_year=extract(year FROM (p_payload->>'date')::date)::integer ORDER BY id FOR UPDATE;
    PERFORM 1 FROM public.tax_rule_parameters WHERE tax_year=extract(year FROM (p_payload->>'date')::date)::integer FOR SHARE;
    v_review:=public.fixed_asset_acquisition_plan_v1(p_payload-'idempotency_key'-'review_version'-'expected_review');
    IF v_review IS DISTINCT FROM p_payload->'expected_review' THEN RAISE EXCEPTION 'Inventarieunderlaget har ändrats. Uppdatera registret och granska igen.' USING ERRCODE='23514'; END IF;
  END IF;
`
writer=sub(writer,"  IF p_payload->>'date' IS NULL",lockAndPlan+"  IF p_payload->>'date' IS NULL")
const acquireRows=part(writer,"  IF v_decision_type = 'capitalized' THEN\n    INSERT INTO public.journal_entries (",'  SELECT\n    round(coalesce(sum(coalesce(debit, 0)), 0), 2),')
writer=sub(writer,acquireRows,`  IF v_review IS NOT NULL THEN
    INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id)
    SELECT v_tx_id,v_ver_nr,x.account_number,x.debit,x.credit,x.description,x.date,x.user_id FROM jsonb_to_recordset(v_review#>'{journals,0,rows}') x(account_number text,debit numeric,credit numeric,description text,date date,user_id uuid);
  ELSE
${acquireRows}  END IF;
`)
const reclassRows=part(writer,'      INSERT INTO public.journal_entries (\n        transaction_id, ver_nr, account_number, debit, credit, description, date, user_id\n      ) VALUES\n','      FOR v_prior_asset IN')
writer=sub(writer,reclassRows,`      IF v_review IS NOT NULL THEN
        INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id)
        SELECT v_reclassification_tx_id,v_reclassification_ver_nr,x.account_number,x.debit,x.credit,x.description,x.date,x.user_id FROM jsonb_to_recordset(v_review#>'{journals,1,rows}') x(account_number text,debit numeric,credit numeric,description text,date date,user_id uuid);
      ELSE
${reclassRows}      END IF;
`)
writer=sub(writer,'  INSERT INTO public.fixed_asset_acquisition_idempotency (',`  IF v_review IS NOT NULL THEN v_result:=v_result||jsonb_build_object('review_contract','fixed-asset-review-v1','attempt_user',v_user_id,'attempt_key',v_idempotency_key,'attempt_kind','asset','attempt_request',p_payload); END IF;
  INSERT INTO public.fixed_asset_acquisition_idempotency (`)
let wrapper=old.definition.replace('  v_closed jsonb;','  v_closed jsonb;v_saved public.fixed_asset_acquisition_idempotency%ROWTYPE;')
const branch=`
  IF p_payload ? 'review_version' OR p_payload ? 'expected_review' THEN
    IF p_payload->'review_version' IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(p_payload->'expected_review') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Granskningsversionen stöds inte. Granska igen.' USING ERRCODE='22023'; END IF;
    SELECT * INTO v_saved FROM public.fixed_asset_acquisition_idempotency WHERE user_id=v_user_id AND idempotency_key=v_idempotency_key;
    IF FOUND THEN
      IF v_saved.request_payload IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'Försöksnyckeln hör till ett annat underlag.' USING ERRCODE='23505'; END IF;
      RETURN v_saved.result||jsonb_build_object('idempotent_replay',true);
    END IF;
    BEGIN
      -- Profile lock precedes the original full-deduction guard and core plan.
      PERFORM 1 FROM public.profiles WHERE id=v_user_id FOR SHARE;
      PERFORM public.assert_fixed_asset_vat_deduction_allowed(v_user_id,p_payload->>'vat_deduction_entitlement');
      RETURN public.book_fixed_asset_acquisition_atomic_unchecked_kan54(p_payload);
    EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' OR SQLSTATE '42501' THEN
      v_closed:=jsonb_build_object('success',false,'confirmed_rejection',true,'outcome','rejected','attempt_closed',true,'review_required',true,'review_contract','fixed-asset-review-v1','attempt_user',v_user_id,'attempt_key',v_idempotency_key,'attempt_kind','asset','attempt_request',p_payload,'message',SQLERRM,'error_code',SQLSTATE);
      INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(v_user_id,v_idempotency_key,'asset_closed',p_payload,v_closed);
      RETURN v_closed;
    END;
  END IF;
`
wrapper=sub(wrapper,'  SELECT EXISTS (',branch+'  SELECT EXISTS (')
const sql=`-- KAN153 5L. Local candidate only; reviewed forward migration. Legacy economic rules retained.
BEGIN;
DO $preflight$ BEGIN
 IF md5(pg_get_functiondef('public.book_fixed_asset_acquisition_atomic(jsonb)'::regprocedure))<>'${old.md5}' OR md5(pg_get_functiondef('public.book_fixed_asset_acquisition_atomic_unchecked_kan54(jsonb)'::regprocedure))<>'${core.md5}' THEN RAISE EXCEPTION 'Unexpected fixed-asset preimage'; END IF;
 IF to_regprocedure('public.preview_foreign_booking(jsonb)') IS NULL OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.fixed_asset_acquisition_idempotency'::regclass AND tgname='guard_attempt_receipt_kan153' AND tgenabled='O') THEN RAISE EXCEPTION 'Requires local 5J/3E protections'; END IF;
END $preflight$;
${helper}${writer};
${wrapper};
REVOKE ALL ON FUNCTION public.fixed_asset_acquisition_plan_v1(jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.preview_fixed_asset_acquisition(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_fixed_asset_acquisition(jsonb) TO authenticated,service_role;
COMMIT;
`
assert(!part(helper,'AS $f$','CREATE FUNCTION public.preview').match(/INSERT INTO|UPDATE public|FOR UPDATE|pg_advisory|lock_vat_months/))
fs.writeFileSync(migration,sql);fs.writeFileSync(process.argv[2],JSON.stringify({...prep,migration},null,2)+'\n')
console.log({migration,preparation:process.argv[2]})
