// Generate one forward migration from the inspected deployed local definition.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {m,read,evidence,q,saveNew} from './kan153-5h-db.mjs'
const dir=evidence('prepare'),migration=process.argv[2]
assert.match(migration??'',/^supabase\/migrations\/\d+_kan153_periodized_booking_review.sql$/)
const draft=fs.readFileSync(migration,'utf8');if(draft.trim()){assert(process.argv.includes('--refresh-draft'));assert.equal(read("SELECT jsonb_build_object('fn',to_regprocedure('public.preview_periodized_booking(jsonb)'));")[0].fn,null);saveNew(dir+'/previous-draft.sql',draft)}
const before=read("SELECT jsonb_build_object('definition',pg_get_functiondef(oid),'md5',md5(pg_get_functiondef(oid)),'acl',proacl::text) FROM pg_proc WHERE oid='public.book_periodized_transaction_atomic(jsonb)'::regprocedure;")[0]
assert.equal(before.md5,'cc18fe92dad6222fa887693a9c99be11')
saveNew(dir+'/writer-before.json',before)
saveNew(dir+'/functions-before.json',read("SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'acl',proacl::text) ORDER BY oid::regprocedure::text) FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f';")[0])
const owners=read("SELECT coalesce(jsonb_agg(id),'[]') FROM profiles;")[0]
const tables=read("SELECT jsonb_agg(jsonb_build_object('name',tablename,'owner',CASE WHEN tablename='profiles' THEN 'id' WHEN EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=('public.'||quote_ident(tablename))::regclass AND attname='user_id' AND NOT attisdropped) THEN 'user_id' ELSE NULL END) ORDER BY tablename) FROM pg_tables WHERE schemaname='public';")[0]
const newUsers=`SELECT id FROM profiles WHERE email LIKE '5h-%@example.invalid' AND id NOT IN (${owners.map(q).join(',')})`
const dataSql=`SELECT jsonb_object_agg(name,hash) FROM (${tables.map(t=>`SELECT ${q(t.name)} name,md5(coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text)::text FROM public."${t.name}" x ${t.owner?`WHERE NOT EXISTS(SELECT 1 FROM (${newUsers}) u WHERE u.id=x.${t.owner})`:''}),'')) hash`).join(' UNION ALL ')}) d;`
saveNew(dir+'/data-before.json',{dataSql,hashes:read(dataSql)[0]})
const constraint=read("SELECT jsonb_build_object('expression',pg_get_expr(conbin,conrelid),'md5',md5(pg_get_expr(conbin,conrelid))) FROM pg_constraint WHERE conrelid='public.standard_booking_idempotency'::regclass AND conname='standard_booking_idempotency_result_check';")[0]
const source=before.definition
function section(s,a,b){const x=s.indexOf(a),y=s.indexOf(b,x);assert(x>=0&&y>x,a);return s.slice(x,y)}
const replace=(s,a,b)=>{assert(s.includes(a),a);return s.replace(a,()=>b)}
const context=`SELECT jsonb_build_object('user_id',v_user_id,
 'category',(SELECT jsonb_build_object('id',id,'name',name,'debit_account',debit_account,'credit_account',credit_account,'default_vat_rate',default_vat_rate,'hidden_from_new_booking',hidden_from_new_booking) FROM public.accounts WHERE user_id=v_user_id AND id=v_type),
 'profile',(SELECT jsonb_build_object('vat_status',vat_status,'domestic_sales_vat_treatment',domestic_sales_vat_treatment,'default_deduction_entitlement',default_deduction_entitlement,'vat_period_type',vat_period_type,'vat_management_from',vat_management_from,'org_nr',org_nr,'vat_number',vat_number) FROM public.profiles WHERE id=v_user_id),
 'original_year_closed',EXISTS(SELECT 1 FROM public.closed_years WHERE user_id=v_user_id AND year=extract(year FROM v_year_end)::integer),
 'future_year_closed',EXISTS(SELECT 1 FROM public.closed_years WHERE user_id=v_user_id AND year=extract(year FROM v_future_date)::integer),
 'last_closed_year',(SELECT max(year) FROM public.closed_years WHERE user_id=v_user_id),
 'vat_periods',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'period_start',period_start,'period_end',period_end,'period_type',period_type,'status',status,'source',source) ORDER BY id),'[]') FROM public.vat_periods WHERE user_id=v_user_id AND source='sololedger' AND v_year_end BETWEEN period_start AND period_end)) INTO v_context;`
let declarations=section(source,'DECLARE','BEGIN\n')
declarations=declarations.replace('v_user_id uuid := auth.uid();',"v_user_id uuid := (p_context->>'user_id')::uuid;").replace('v_periodization_group_id uuid := gen_random_uuid();','v_periodization_group_id uuid;')
let validation=section(source,"  IF p_payload->>'date' IS NULL",'  SELECT public.get_next_ver_nr')
validation=replace(validation,section(validation,'  SELECT p.vat_status','  IF coalesce(v_vat_status'),"  v_vat_status:=p_context#>>'{profile,vat_status}';\n\n")
validation=replace(validation,section(validation,'  IF EXISTS (','  -- SHARE permits'),`  IF coalesce((p_context->>'original_year_closed')::boolean,false) THEN RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',extract(year FROM v_year_end)::integer USING ERRCODE='23514'; END IF;
 IF coalesce((p_context->>'future_year_closed')::boolean,false) THEN RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',extract(year FROM v_future_date)::integer USING ERRCODE='23514'; END IF;\n`)
validation=replace(validation,section(validation,'  -- SHARE permits','  IF NOT FOUND THEN'),`  v_debit_account:=p_context#>>'{category,debit_account}';v_credit_account:=p_context#>>'{category,credit_account}';v_hidden_from_new_booking:=(p_context#>>'{category,hidden_from_new_booking}')::boolean;
`)
validation=replace(validation,'  IF NOT FOUND THEN',"  IF p_context->'category' IS NULL OR p_context->'category'='null'::jsonb THEN")
validation=replace(validation,`public.resolve_purchase_input_vat_deduction(
      v_user_id,
      p_payload->>'input_vat_deduction_entitlement'
    )`,`public.ordinary_purchase_vat_facts_v1(p_payload->>'input_vat_deduction_entitlement',p_context#>>'{profile,default_deduction_entitlement}','vanligt inköp')`)
validation=replace(validation,section(validation,'    PERFORM public.lock_vat_months','    IF v_matching_vat_periods > 1'),`    SELECT count(*)::integer,count(*) FILTER(WHERE p->>'status' IN ('closed','declared'))::integer INTO v_matching_vat_periods,v_blocking_vat_periods FROM jsonb_array_elements(p_context->'vat_periods') p;\n\n`)
// Reuse the existing trigger rule helpers, without importing ordinary journal logic.
const helper=`CREATE FUNCTION public.periodized_booking_plan_v1(p_payload jsonb,p_context jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=public,pg_temp AS $f$
${declarations.replace('  v_idempotency_key uuid;', '  rows1 jsonb;rows2 jsonb;v_base jsonb;last_year integer;')}
BEGIN
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Ogiltigt bokföringsunderlag.' USING ERRCODE='22023'; END IF;
${validation}
 v_base:=jsonb_build_object('date',v_original_date,'future_date',v_future_date,'booking_date',v_year_end,'description',v_description,'type',v_type,'amount',v_amount,'vat_rate',v_vat_rate,'file_url',v_file_url);
 IF p_context IS NULL THEN RETURN v_base; END IF;
 PERFORM public.ordinary_equipment_check_v1(v_debit_account,v_credit_account);
 IF left(v_credit_account,1)='3' THEN PERFORM public.ordinary_sales_vat_check_v1(p_context->'profile',v_vat_rate); END IF;
 last_year:=(p_context->>'last_closed_year')::integer;
 IF last_year IS NOT NULL AND (v_year_end<=make_date(last_year,12,31) OR v_future_date<=make_date(last_year,12,31)) THEN RAISE EXCEPTION 'Bokföringsdatum till och med 31 december % skyddas av årslåset för %. Välj ett senare öppet bokföringsår. Äldre historik ändras inte.',last_year,last_year USING ERRCODE='23514'; END IF;
 IF v_file_url IS NOT NULL AND (split_part(v_file_url,'/',1)<>v_user_id::text OR v_file_url !~ '^[^/]+/.+' OR v_file_url ~ '(^|/)(\\.|\\.\\.)?(/|$)' OR position(chr(92) IN v_file_url)>0) THEN RAISE EXCEPTION 'Bilagan måste vara en egen fil i bilagelagringen.' USING ERRCODE='42501'; END IF;
 rows1:=jsonb_build_array(jsonb_build_object('account_number',v_credit_account,'debit',0,'credit',v_amount,'description','Förutbetald kostnad (Bank): '||v_description,'date',v_year_end,'user_id',v_user_id),jsonb_build_object('account_number','1790','debit',v_periodized_amount,'credit',0,'description','Förutbetald kostnad: '||v_description,'date',v_year_end,'user_id',v_user_id));
 IF v_deductible_vat_amount>0 THEN rows1:=rows1||jsonb_build_array(jsonb_build_object('account_number','2641','debit',v_deductible_vat_amount,'credit',0,'description','Ingående moms (Periodisering): '||v_description,'date',v_year_end,'user_id',v_user_id)); END IF;
 rows2:=jsonb_build_array(jsonb_build_object('account_number','1790','debit',0,'credit',v_periodized_amount,'description','Förutbetald kostnad upplöst: '||v_description,'date',v_future_date,'user_id',v_user_id),jsonb_build_object('account_number',v_debit_account,'debit',v_periodized_amount,'credit',0,'description','Periodiserad kostnad aktiveras: '||v_description,'date',v_future_date,'user_id',v_user_id));
 RETURN jsonb_build_object('contract','periodized-review-v1','version',1,'input',p_payload-'idempotency_key'-'review_version'-'expected_review','normalized',v_base,'context',p_context,'amounts',jsonb_build_object('vat',v_vat_amount,'net',round(v_amount-v_vat_amount,2),'deduction',v_input_vat_deduction,'deductible_vat',v_deductible_vat_amount,'periodized',v_periodized_amount,'needs_vat_lock',v_needs_vat_lock),'bookings',jsonb_build_array(jsonb_build_object('date',v_year_end,'journal_rows',rows1,'total_debit',v_amount,'total_credit',v_amount),jsonb_build_object('date',v_future_date,'journal_rows',rows2,'total_debit',v_periodized_amount,'total_credit',v_periodized_amount)));
END $f$;
`
// Parsing-only call must return before context-dependent validations.
const parseEnd="  SELECT p.vat_status"
const parsePart=section(source,"  IF p_payload->>'date' IS NULL",parseEnd)
const parseReturn=` v_base:=jsonb_build_object('date',v_original_date,'future_date',v_future_date,'booking_date',v_year_end,'description',v_description,'type',v_type,'amount',v_amount,'vat_rate',v_vat_rate,'file_url',nullif(p_payload->>'file_url',''));IF p_context IS NULL THEN RETURN v_base; END IF;\n`
const pureHelper=replace(helper,parsePart,parsePart+parseReturn)
const preview=`CREATE FUNCTION public.preview_periodized_booking(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE v_user_id uuid:=auth.uid();v_type text;v_year_end date;v_future_date date;v_context jsonb;v_base jsonb;
BEGIN
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_payload ? 'idempotency_key' OR p_payload ? 'review_version' OR p_payload ? 'expected_review' THEN RAISE EXCEPTION 'Granskningen får inte skapa ett bokningsförsök.' USING ERRCODE='22023'; END IF;
 v_base:=public.periodized_booking_plan_v1(p_payload,NULL);v_type:=v_base->>'type';v_year_end:=(v_base->>'booking_date')::date;v_future_date:=(v_base->>'future_date')::date;
 ${context}
 RETURN public.periodized_booking_plan_v1(p_payload,v_context);
END $f$;
`
let writer=replace(source,'  v_idempotency_key uuid;','  v_reviewed boolean;v_context jsonb;v_plan jsonb;\n  v_idempotency_key uuid;')
writer=replace(writer,"  IF p_payload->>'date' IS NULL",`  v_reviewed:=p_payload ? 'review_version' OR p_payload ? 'expected_review';
 IF v_reviewed AND (p_payload->'review_version' IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(p_payload->'expected_review') IS DISTINCT FROM 'object') THEN RAISE EXCEPTION 'Granskningsversionen stöds inte. Granska underlaget igen.' USING ERRCODE='22023'; END IF;
 -- Same year/key domains first; stabilize profile/category before VAT month locks.
 PERFORM 1 FROM public.accounts WHERE user_id=v_user_id AND id=p_payload->>'type' FOR SHARE;
 PERFORM 1 FROM public.profiles WHERE id=v_user_id FOR SHARE;
  IF p_payload->>'date' IS NULL`)
writer=replace(writer,'  SELECT public.get_next_ver_nr(v_user_id) INTO v_ver_nr;',`  IF v_reviewed THEN
  IF NOT v_needs_vat_lock THEN PERFORM public.lock_vat_months(v_user_id,ARRAY[v_year_end]::date[]); END IF;
  PERFORM 1 FROM public.vat_periods WHERE user_id=v_user_id AND source='sololedger' AND v_year_end BETWEEN period_start AND period_end ORDER BY id FOR SHARE;
 END IF;
 ${context}
 v_plan:=public.periodized_booking_plan_v1(p_payload,v_context);
 IF v_reviewed AND p_payload->'expected_review' IS DISTINCT FROM v_plan THEN RAISE EXCEPTION 'Underlaget har ändrats. Granska bokföringen igen innan du bekräftar.' USING ERRCODE='22023'; END IF;
  SELECT public.get_next_ver_nr(v_user_id) INTO v_ver_nr;`)
// Both legacy and reviewed journal writes use the same server calculation.
const first=section(writer,'  INSERT INTO public.journal_entries (','  SELECT public.get_next_ver_nr(v_user_id) INTO v_reversal_ver_nr;')
const insert=(id,nr,i)=>`  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id)
 SELECT ${id},${nr},r.account_number,r.debit,r.credit,r.description,r.date,r.user_id FROM jsonb_to_recordset(v_plan#>'{bookings,${i},journal_rows}') AS r(account_number text,debit numeric,credit numeric,description text,date date,user_id uuid);\n\n`
writer=replace(writer,first,insert('v_tx_id','v_ver_nr',0))
const second=section(writer,'  INSERT INTO public.journal_entries (','  -- Inspect the whole user/verification')
writer=replace(writer,second,insert('v_reversal_tx_id','v_reversal_ver_nr',1))
writer=replace(writer,'  INSERT INTO public.standard_booking_idempotency(user_id, idempotency_key, booking_kind, request_payload, result)',"  IF v_reviewed THEN v_booking_result:=v_booking_result||jsonb_build_object('review_contract','periodized-review-v1'); END IF;\n  INSERT INTO public.standard_booking_idempotency(user_id, idempotency_key, booking_kind, request_payload, result)")
writer=replace(writer,"    RETURN jsonb_build_object('success', false, 'confirmed_rejection', true,\n      'error_code', SQLSTATE, 'message', SQLERRM);",`    v_booking_result:=jsonb_build_object('success',false,'confirmed_rejection',true,'error_code',SQLSTATE,'message',SQLERRM);
    IF v_reviewed THEN
     v_booking_result:=v_booking_result||jsonb_build_object('outcome','rejected','attempt_closed',true,'review_required',true,'review_contract','periodized-review-v1','attempt_user',v_user_id,'attempt_key',v_idempotency_key,'attempt_request',v_request_payload);
     INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(v_user_id,v_idempotency_key,'periodized',v_request_payload,v_booking_result);
    END IF;
    RETURN v_booking_result;`)
const sql=`-- KAN153 5H: periodized-review-v1, only forward migration; no data rewrite.
BEGIN;
DO $preflight$ BEGIN
 IF md5(pg_get_functiondef('public.book_periodized_transaction_atomic(jsonb)'::regprocedure))<>${q(before.md5)} THEN RAISE EXCEPTION 'Unexpected periodization preimage'; END IF;
 IF (SELECT md5(pg_get_expr(conbin,conrelid)) FROM pg_constraint WHERE conrelid='public.standard_booking_idempotency'::regclass AND conname='standard_booking_idempotency_result_check')<>${q(constraint.md5)} THEN RAISE EXCEPTION 'Unexpected receipt CHECK'; END IF;
 IF to_regprocedure('public.preview_ordinary_booking(jsonb)') IS NULL OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.transactions'::regclass AND tgname='record_transaction_attachment' AND tgenabled='O') THEN RAISE EXCEPTION 'Requires approved 5E and KAN128'; END IF;
END $preflight$;
${pureHelper}
${preview}
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_result_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_result_check CHECK ((${constraint.expression}) OR coalesce((booking_kind='periodized' AND result->>'success'='false' AND result->>'confirmed_rejection'='true' AND result->>'outcome'='rejected' AND result->>'attempt_closed'='true' AND result->>'review_contract'='periodized-review-v1' AND result->>'attempt_user'=user_id::text AND result->>'attempt_key'=idempotency_key::text AND result->'attempt_request'=request_payload),false));
${writer};
REVOKE ALL ON FUNCTION public.periodized_booking_plan_v1(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.preview_periodized_booking(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_periodized_booking(jsonb) TO authenticated,service_role;
COMMIT;
`
fs.writeFileSync(migration,sql)
saveNew(dir+'/preparation.json',{status:'PASS',identity:m,migration,dataBefore:dir+'/data-before.json',functionsBefore:dir+'/functions-before.json',applied:false})
console.log(JSON.stringify({status:'PASS',preparation:dir+'/preparation.json',migration}))
