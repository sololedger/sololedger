// Build one forward migration from the inspected 5D definitions. Does not apply it.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { randomUUID } from 'node:crypto'
import { loadTarget, identitySql, q, saveNew } from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_5E_GO,'ordinary-review-implementation')
const {m,read}=loadTarget()
assert.equal(m.database,'sololedger_kan153_5d_20261223_9eb8acbc');assert.equal(m.oid,'111848')
const migration='supabase/migrations/20261223185830_kan153_ordinary_booking_review.sql'
const dir='coverage/kan153-5E/'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const previousDraft=fs.readFileSync(migration,'utf8')
if(previousDraft.trim()) {
  assert(process.argv.includes('--refresh-draft') && previousDraft.startsWith('-- KAN153 5E:'),'Only refresh this unapplied draft explicitly')
  assert.equal(read("SELECT jsonb_build_object('fn',to_regprocedure('public.preview_ordinary_booking(jsonb)'));")[0].fn,null,'Never generate from an already migrated database')
  fs.writeFileSync(dir+'/previous-draft.sql',previousDraft,{flag:'wx'})
}
saveNew(dir+'/identity.json',read(identitySql)[0])
const names=['book_transaction_atomic','resolve_purchase_input_vat_deduction','assert_full_input_vat_deduction_allowed','enforce_domestic_sales_vat_treatment','enforce_manual_equipment_purchase_redirect','capture_ne_manual_sale']
const before=read(`SELECT jsonb_agg(jsonb_build_object('name',proname,'signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'acl',proacl::text,'md5',md5(replace(pg_get_functiondef(oid),chr(13),''))) ORDER BY proname) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN (${names.map(q).join(',')});`)[0]
assert.equal(before.length,6);saveNew(dir+'/functions-before.json',before)
const defs=Object.fromEntries(before.map(x=>[x.name,x.definition]))
const constraint=read("SELECT jsonb_build_object('definition',pg_get_constraintdef(oid),'expression',pg_get_expr(conbin,conrelid),'md5',md5(pg_get_expr(conbin,conrelid))) FROM pg_constraint WHERE conrelid='public.standard_booking_idempotency'::regclass AND conname='standard_booking_idempotency_result_check';")[0]
saveNew(dir+'/receipt-constraint-before.json',constraint)
const schema=read("SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'acl',proacl::text) ORDER BY oid::regprocedure::text) FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f';")[0]
saveNew(dir+'/all-functions-before.json',schema)
const tables=read("SELECT jsonb_agg(quote_ident(tablename) ORDER BY tablename) FROM pg_tables WHERE schemaname='public';")[0]
const dataSql=`SELECT jsonb_object_agg(name,hash) FROM (${tables.map(t=>`SELECT ${q(t)} name,md5(coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text)::text FROM public.${t} x),'')) hash`).join(' UNION ALL ')}) d;`
saveNew(dir+'/data-before.json',{identity:m,publicRows:read(dataSql)[0],authCount:read("SELECT jsonb_build_object('count',count(*)) FROM auth.users;")[0].count,dataSql})
const source=defs.book_transaction_atomic
function section(text,start,end) {const a=text.indexOf(start),b=text.indexOf(end,a);assert(a>=0&&b>a,start);return text.slice(a,b)}
const baseValidation=section(source,"  IF p_payload->>'date' IS NULL",'  SELECT p.vat_status')
const context=`SELECT jsonb_build_object('user_id',v_user_id,
 'category',(SELECT jsonb_build_object('id',id,'name',name,'debit_account',debit_account,'credit_account',credit_account,'default_vat_rate',default_vat_rate,'hidden_from_new_booking',hidden_from_new_booking) FROM public.accounts WHERE user_id=v_user_id AND id=v_type),
 'profile',(SELECT jsonb_build_object('vat_status',vat_status,'domestic_sales_vat_treatment',domestic_sales_vat_treatment,'default_deduction_entitlement',default_deduction_entitlement,'vat_period_type',vat_period_type,'vat_management_from',vat_management_from,'org_nr',org_nr,'vat_number',vat_number) FROM public.profiles WHERE id=v_user_id),
 'exact_year_closed',EXISTS(SELECT 1 FROM public.closed_years WHERE user_id=v_user_id AND year=extract(year FROM v_date)::integer),
 'last_closed_year',(SELECT max(year) FROM public.closed_years WHERE user_id=v_user_id),
 'vat_periods',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'period_start',period_start,'period_end',period_end,'period_type',period_type,'status',status,'source',source) ORDER BY id),'[]') FROM public.vat_periods WHERE user_id=v_user_id AND source='sololedger' AND v_date BETWEEN period_start AND period_end)) INTO v_context;`

const helpers=`
CREATE FUNCTION public.ordinary_purchase_vat_facts_v1(p_requested text,p_default text,p_context text) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path=public,pg_temp AS $f$
DECLARE r text:=btrim(coalesce(p_requested,'profile_default'));
BEGIN
 IF r='' THEN r:='profile_default'; END IF;
 IF r NOT IN ('profile_default','full','none') THEN RAISE EXCEPTION 'Ogiltigt val för avdragsgill ingående moms.' USING ERRCODE='22023'; END IF;
 IF r='none' THEN RETURN 'none'; END IF;
 IF r='full' THEN
  IF p_default IS DISTINCT FROM 'full' THEN RAISE EXCEPTION 'Företagsprofilen har inte fastställd full avdragsrätt för %. Välj inget momsavdrag eller uppdatera Profil först.',p_context USING ERRCODE='23514'; END IF;
  RETURN 'full';
 END IF;
 RETURN CASE WHEN p_default='full' THEN 'full' ELSE 'none' END;
END $f$;

CREATE FUNCTION public.ordinary_sales_vat_check_v1(p_profile jsonb,p_rate numeric) RETURNS void
LANGUAGE plpgsql IMMUTABLE SET search_path=public,pg_temp AS $f$
DECLARE s text:=p_profile->>'vat_status'; t text:=p_profile->>'domestic_sales_vat_treatment';
BEGIN
 IF p_profile IS NULL OR p_profile='null'::jsonb THEN RAISE EXCEPTION 'Företagsprofil saknas. Svensk försäljning kan inte momsbedömas säkert.' USING ERRCODE='23514'; END IF;
 IF s='not_registered' AND coalesce(p_rate,0)<>0 THEN RAISE EXCEPTION 'Företaget är markerat som inte momsregistrerat. Svensk direktförsäljning måste bokföras med 0 %% moms.' USING ERRCODE='23514'; END IF;
 IF t IN ('small_business_exempt','exempt_other') AND coalesce(p_rate,0)<>0 THEN RAISE EXCEPTION 'Företagsprofilen säger att svensk försäljning är momsfri. Direktförsäljning måste bokföras med 0 %% moms.' USING ERRCODE='23514'; END IF;
 IF t IS NULL OR t IN ('unknown','mixed') THEN RAISE EXCEPTION 'Företagsprofilen saknar säker momsuppgift för svensk direktförsäljning. SoloLedger gissar inte moms.' USING ERRCODE='23514'; END IF;
 IF t NOT IN ('taxable','small_business_exempt','exempt_other') THEN RAISE EXCEPTION 'Företagsprofilen har en okänd momsstatus för svensk direktförsäljning.' USING ERRCODE='23514'; END IF;
END $f$;

CREATE FUNCTION public.ordinary_equipment_check_v1(p_debit text,p_credit text) RETURNS void
LANGUAGE plpgsql IMMUTABLE SET search_path=public,pg_temp AS $f$
BEGIN
 IF p_debit='5410' THEN RAISE EXCEPTION 'Utrustning bokförs under Inventarier. Gå till Inventarier så hjälper SoloLedger dig att bokföra köpet rätt, oavsett belopp.' USING ERRCODE='23514'; END IF;
 IF p_debit BETWEEN '1220' AND '1249' OR p_credit BETWEEN '1220' AND '1249' OR p_debit LIKE '783%' OR p_credit LIKE '783%' THEN
  RAISE EXCEPTION 'Inventarier och årsavskrivning hanteras under Inventarier. Kreditering, avyttring och fri ändring av inventarievärdet stöds inte säkert.' USING ERRCODE='23514'; END IF;
END $f$;

CREATE FUNCTION public.ordinary_ne_plan_v1(p_facts jsonb,p_rows jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path=public,pg_temp AS $f$
DECLARE u text:=p_facts->>'user_id'; v_row text; v_basis text; profile text:=p_facts->>'profile_treatment';
BEGIN
 IF coalesce(p_facts->>'source','manual')<>'manual' OR coalesce((p_facts->>'is_correction')::boolean,false) OR p_facts->>'import_batch_id' IS NOT NULL THEN RETURN NULL; END IF;
 IF NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p_rows) r WHERE r->>'account_number'='3010' AND (r->>'credit')::numeric>0 AND r->>'user_id'=u) THEN RETURN NULL; END IF;
 IF p_facts->>'ne_sales_basis'='small_business_exempt' THEN
  IF NOT coalesce((p_facts->>'ne_sales_basis_confirmed')::boolean,false) OR profile IS DISTINCT FROM 'small_business_exempt' OR (p_facts->>'vat_rate')::numeric IS DISTINCT FROM 0
   OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_rows) r WHERE r->>'account_number' LIKE '26%' AND ((r->>'debit')::numeric<>0 OR (r->>'credit')::numeric<>0)) THEN
   RAISE EXCEPTION 'NE-underlaget för småföretagarundantaget är motsägande. Bekräfta försäljningens momsgrund och datum.' USING ERRCODE='23514'; END IF;
  v_row:='R2';v_basis:='small_business_exempt';
 ELSIF (p_facts->>'vat_rate')::numeric>0 AND profile='taxable' AND EXISTS(SELECT 1 FROM jsonb_array_elements(p_rows) r WHERE r->>'account_number' IN ('2611','2621','2631') AND (r->>'credit')::numeric>0 AND r->>'user_id'=u) THEN
  v_row:='R1';v_basis:='taxable';
 ELSE RETURN NULL; END IF;
 RETURN jsonb_build_object('ne_row',v_row,'basis',v_basis,'evidence',jsonb_build_object('version',1,'source','ordinary_domestic_sale','booking_date',p_facts->>'date','profile_treatment',profile,'sale_date_basis_confirmed',coalesce((p_facts->>'ne_sales_basis_confirmed')::boolean,false)));
END $f$;

CREATE FUNCTION public.ordinary_booking_plan_v1(p_payload jsonb,p_context jsonb) RETURNS jsonb
LANGUAGE plpgsql IMMUTABLE SET search_path=public,pg_temp AS $f$
DECLARE
 v_date date;v_description text;v_amount numeric;v_type text;v_vat_rate numeric;v_file_url text;
 v_base jsonb;v_user text:=p_context->>'user_id';a jsonb:=p_context->'category';pr jsonb:=p_context->'profile';
 v_debit text;v_credit text;v_income boolean;v_vat numeric;v_net numeric;v_deduction text:='none';v_deductible numeric;v_expense numeric;v_output text;
 rows jsonb;ne jsonb;needs_vat boolean;d numeric;k numeric;last_year integer;
BEGIN
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Ogiltigt bokföringsunderlag.' USING ERRCODE='22023'; END IF;
${baseValidation}
 v_file_url:=nullif(p_payload->>'file_url','');
 v_base:=jsonb_build_object('date',v_date,'description',v_description,'amount',v_amount,'type',v_type,'vat_rate',v_vat_rate,'file_url',v_file_url);
 -- NULL context performs exactly the shared input parsing, with no reads.
 IF p_context IS NULL THEN RETURN v_base; END IF;
 IF coalesce(pr->>'vat_status','unknown')='not_registered' AND v_vat_rate<>0 THEN RAISE EXCEPTION 'Företaget är markerat som inte momsregistrerat. Momssatsen måste vara 0 procent för nya vanliga bokningar.' USING ERRCODE='23514'; END IF;
 IF (p_context->>'exact_year_closed')::boolean THEN RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',extract(year FROM v_date)::integer USING ERRCODE='23514'; END IF;
 IF a IS NULL OR a='null'::jsonb THEN RAISE EXCEPTION 'Konto saknas eller tillhör inte användaren: %.',v_type USING ERRCODE='23503'; END IF;
 IF (a->>'hidden_from_new_booking')::boolean IS DISTINCT FROM false THEN RAISE EXCEPTION 'Kategorin är dold för ny bokföring. Visa den igen i Kontoplan eller välj en annan kategori.' USING ERRCODE='23514'; END IF;
 v_debit:=a->>'debit_account';v_credit:=a->>'credit_account';
 IF v_debit IS NULL OR btrim(v_debit)='' OR v_credit IS NULL OR btrim(v_credit)='' THEN RAISE EXCEPTION 'Kontotyp % saknar debet- eller kreditkonto.',v_type USING ERRCODE='23514'; END IF;
 v_vat:=CASE WHEN v_vat_rate>0 THEN round((v_amount-(v_amount/(1+v_vat_rate/100)))::numeric,2) ELSE 0 END;
 v_net:=round((v_amount-v_vat)::numeric,2);v_income:=left(v_credit,1)='3';
 IF v_income AND v_vat>0 THEN v_output:=CASE v_vat_rate WHEN 25 THEN '2611' WHEN 12 THEN '2621' WHEN 6 THEN '2631' ELSE NULL END;
  IF v_output IS NULL THEN RAISE EXCEPTION 'Momssatsen % stöds inte för svensk försäljning. Tillåtna satser är 0, 6, 12 och 25 procent.',v_vat_rate USING ERRCODE='22023'; END IF; END IF;
 IF NOT v_income AND v_vat>0 THEN v_deduction:=public.ordinary_purchase_vat_facts_v1(p_payload->>'input_vat_deduction_entitlement',pr->>'default_deduction_entitlement','vanligt inköp'); END IF;
 v_deductible:=CASE WHEN NOT v_income AND v_vat>0 AND v_deduction='full' THEN v_vat ELSE 0 END;
 v_expense:=round((v_amount-v_deductible)::numeric,2);
 needs_vat:=public.vat_concurrency_account(v_debit) OR public.vat_concurrency_account(v_credit) OR (v_vat>0 AND v_income AND public.vat_concurrency_account(v_output)) OR (v_deductible>0 AND public.vat_concurrency_account('2641'));
 IF needs_vat THEN
  IF jsonb_array_length(p_context->'vat_periods')>1 THEN RAISE EXCEPTION 'Flera överlappande SoloLedger-momsperioder matchar bokföringsdatum %. Bokningen stoppades för manuell kontroll.',v_date USING ERRCODE='23514'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_context->'vat_periods') p WHERE p->>'status' IN ('closed','declared')) THEN RAISE EXCEPTION 'Momsperioden för bokföringsdatum % är redan stängd eller deklarerad. Bokningen kan inte genomföras.',v_date USING ERRCODE='23514'; END IF;
 END IF;
 IF v_income THEN PERFORM public.ordinary_sales_vat_check_v1(pr,v_vat_rate); END IF;
 PERFORM public.ordinary_equipment_check_v1(v_debit,v_credit);
 last_year:=(p_context->>'last_closed_year')::integer;
 IF last_year IS NOT NULL AND v_date<=make_date(last_year,12,31) THEN RAISE EXCEPTION 'Bokföringsdatum till och med 31 december % skyddas av årslåset för %. Välj ett senare öppet bokföringsår. Äldre historik ändras inte.',last_year,last_year USING ERRCODE='23514'; END IF;
 -- A planned own attachment path is allowed before upload. KAN128 remains
 -- authoritative for object existence, ownership, key-share lock and history.
 IF v_file_url IS NOT NULL AND (v_user IS NULL OR split_part(v_file_url,'/',1)<>v_user OR v_file_url !~ '^[^/]+/.+' OR v_file_url ~ '(^|/)(\\.|\\.\\.)?(/|$)' OR position(chr(92) IN v_file_url)>0) THEN RAISE EXCEPTION 'Bilagan måste vara en egen fil i bilagelagringen.' USING ERRCODE='42501'; END IF;
 rows:=jsonb_build_array(jsonb_build_object('account_number',v_debit,'debit',CASE WHEN v_income THEN v_amount ELSE v_expense END,'credit',0,'description',v_description,'date',v_date,'user_id',v_user),jsonb_build_object('account_number',v_credit,'debit',0,'credit',CASE WHEN v_income THEN v_net ELSE v_amount END,'description',v_description,'date',v_date,'user_id',v_user));
 IF v_income AND v_vat>0 THEN rows:=rows||jsonb_build_array(jsonb_build_object('account_number',v_output,'debit',0,'credit',v_vat,'description','Utgående moms på '||v_description,'date',v_date,'user_id',v_user));
 ELSIF v_deductible>0 THEN rows:=rows||jsonb_build_array(jsonb_build_object('account_number','2641','debit',v_deductible,'credit',0,'description','Ingående moms på '||v_description,'date',v_date,'user_id',v_user)); END IF;
 ne:=public.ordinary_ne_plan_v1(jsonb_build_object('user_id',v_user,'source','manual','date',v_date,'vat_rate',v_vat_rate,'profile_treatment',pr->>'domestic_sales_vat_treatment','ne_sales_basis',p_payload->>'ne_sales_basis','ne_sales_basis_confirmed',coalesce(p_payload->>'ne_sales_basis_confirmed','false')='true'),rows);
 SELECT sum((r->>'debit')::numeric),sum((r->>'credit')::numeric) INTO d,k FROM jsonb_array_elements(rows) r;
 IF d IS NULL OR k IS NULL OR d<=0 OR d<>k THEN RAISE EXCEPTION 'Granskningsjournalen är obalanserad.' USING ERRCODE='23514'; END IF;
 RETURN jsonb_build_object('contract','ordinary-review-v1','version',1,'input',p_payload-'idempotency_key'-'review_version'-'expected_review','context',p_context,'normalized',v_base,'amounts',jsonb_build_object('vat',v_vat,'net',v_net,'is_income',v_income,'deduction',v_deduction,'deductible_vat',v_deductible,'expense',v_expense,'needs_vat_lock',needs_vat),'journal_rows',rows,'total_debit',d,'total_credit',k,'ne',ne);
END $f$;
`

const wrappers=`
CREATE OR REPLACE FUNCTION public.assert_full_input_vat_deduction_allowed(p_user_id uuid,p_requested_entitlement text,p_context text DEFAULT 'inköp') RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $f$
DECLARE d text;BEGIN
 IF p_requested_entitlement IS DISTINCT FROM 'full' THEN RETURN; END IF;
 SELECT default_deduction_entitlement INTO d FROM public.profiles WHERE id=p_user_id FOR SHARE;
 PERFORM public.ordinary_purchase_vat_facts_v1('full',d,p_context);
END $f$;
CREATE OR REPLACE FUNCTION public.resolve_purchase_input_vat_deduction(p_user_id uuid,p_requested_entitlement text) RETURNS text
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $f$
DECLARE r text:=btrim(coalesce(p_requested_entitlement,'profile_default'));d text;BEGIN
 IF r='' THEN r:='profile_default'; END IF;
 IF r NOT IN ('profile_default','full','none') OR r='none' THEN RETURN public.ordinary_purchase_vat_facts_v1(r,NULL,'vanligt inköp'); END IF;
 SELECT default_deduction_entitlement INTO d FROM public.profiles WHERE id=p_user_id FOR SHARE;
 RETURN public.ordinary_purchase_vat_facts_v1(r,d,'vanligt inköp');
END $f$;
CREATE OR REPLACE FUNCTION public.enforce_domestic_sales_vat_treatment() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $f$
DECLARE c text;p jsonb;BEGIN
 IF coalesce(NEW.source,'manual')<>'manual' OR coalesce(NEW.is_correction,false) OR NEW.type IS NULL OR btrim(NEW.type)='' THEN RETURN NEW; END IF;
 SELECT credit_account INTO c FROM public.accounts WHERE user_id=NEW.user_id AND id=NEW.type;
 IF NOT FOUND OR left(coalesce(c,''),1)<>'3' THEN RETURN NEW; END IF;
 SELECT jsonb_build_object('vat_status',vat_status,'domestic_sales_vat_treatment',domestic_sales_vat_treatment) INTO p FROM public.profiles WHERE id=NEW.user_id;
 PERFORM public.ordinary_sales_vat_check_v1(p,NEW.vat_rate);RETURN NEW;
END $f$;
CREATE OR REPLACE FUNCTION public.enforce_manual_equipment_purchase_redirect() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $f$
DECLARE a public.accounts%ROWTYPE;BEGIN
 IF coalesce(NEW.source,'manual')<>'manual' OR coalesce(NEW.is_correction,false) OR NEW.type IS NULL THEN RETURN NEW; END IF;
 SELECT * INTO a FROM public.accounts WHERE user_id=NEW.user_id AND id=NEW.type;
 PERFORM public.ordinary_equipment_check_v1(a.debit_account,a.credit_account);RETURN NEW;
END $f$;
CREATE OR REPLACE FUNCTION public.capture_ne_manual_sale(p_transaction_id uuid,p_basis text,p_confirmed boolean) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE t public.transactions%ROWTYPE;p text;plan jsonb;rows jsonb;BEGIN
 SELECT * INTO STRICT t FROM public.transactions WHERE id=p_transaction_id AND user_id=auth.uid();
 IF coalesce(t.source,'manual')<>'manual' OR coalesce(t.is_correction,false) OR t.import_batch_id IS NOT NULL THEN RETURN; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.journal_entries WHERE transaction_id=t.id AND user_id=t.user_id AND account_number='3010' AND credit>0) THEN RETURN; END IF;
 SELECT domestic_sales_vat_treatment INTO p FROM public.profiles WHERE id=t.user_id FOR SHARE;
 SELECT jsonb_agg(jsonb_build_object('account_number',account_number,'debit',debit,'credit',credit,'user_id',user_id) ORDER BY id) INTO rows FROM public.journal_entries WHERE transaction_id=t.id;
 plan:=public.ordinary_ne_plan_v1(to_jsonb(t)||jsonb_build_object('profile_treatment',p,'ne_sales_basis',p_basis,'ne_sales_basis_confirmed',p_confirmed),rows);
 IF plan IS NULL THEN RETURN; END IF;
 INSERT INTO public.ne_sales_classifications(journal_entry_id,user_id,transaction_id,ne_row,basis,evidence,decided_by)
 SELECT id,t.user_id,t.id,plan->>'ne_row',plan->>'basis',plan->'evidence',t.user_id FROM public.journal_entries WHERE transaction_id=t.id AND user_id=t.user_id AND account_number='3010' AND credit>0;
END $f$;
`

let writer=source.replace('  v_idempotency_key uuid;','  v_reviewed boolean; v_context jsonb; v_plan jsonb; v_base jsonb;\n  v_idempotency_key uuid;')
writer=writer.replace(baseValidation,`  v_reviewed:=p_payload ? 'review_version' OR p_payload ? 'expected_review';
  IF v_reviewed AND (p_payload->'review_version' IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(p_payload->'expected_review') IS DISTINCT FROM 'object') THEN RAISE EXCEPTION 'Granskningsversionen stöds inte. Granska underlaget igen.' USING ERRCODE='22023'; END IF;
  IF v_reviewed AND current_setting('transaction_isolation')<>'read committed' THEN RAISE EXCEPTION 'Granskad bokföring kräver READ COMMITTED. Ingen bokning skickades.' USING ERRCODE='22023'; END IF;
  v_base:=public.ordinary_booking_plan_v1(p_payload,NULL);
  v_date:=(v_base->>'date')::date;v_description:=v_base->>'description';v_amount:=(v_base->>'amount')::numeric;v_type:=v_base->>'type';v_vat_rate:=(v_base->>'vat_rate')::numeric;
  -- Keep the year/key domains first; row locks precede VAT month locks.
  PERFORM 1 FROM public.accounts WHERE user_id=v_user_id AND id=v_type FOR SHARE;
  PERFORM 1 FROM public.profiles WHERE id=v_user_id FOR SHARE;
`)
const financial=section(writer,'  v_vat_amount :=','  v_needs_vat_lock :=')
const planAssignment=`${context}
  v_plan:=public.ordinary_booking_plan_v1(p_payload,v_context);
  v_vat_amount:=(v_plan#>>'{amounts,vat}')::numeric;v_net_amount:=(v_plan#>>'{amounts,net}')::numeric;v_is_income:=(v_plan#>>'{amounts,is_income}')::boolean;v_input_vat_deduction:=v_plan#>>'{amounts,deduction}';v_deductible_vat_amount:=(v_plan#>>'{amounts,deductible_vat}')::numeric;v_expense_amount:=(v_plan#>>'{amounts,expense}')::numeric;
`
writer=writer.replace(financial,planAssignment)
const legacyVatLockDecision=section(writer,'  v_needs_vat_lock :=','  IF v_needs_vat_lock THEN')
writer=writer.replace(legacyVatLockDecision,"  v_needs_vat_lock:=(v_plan#>>'{amounts,needs_vat_lock}')::boolean;\n\n")
const preWrite='  SELECT public.get_next_ver_nr(v_user_id) INTO v_ver_nr;'
writer=writer.replace(preWrite,`  IF v_reviewed THEN
    IF NOT v_needs_vat_lock THEN PERFORM public.lock_vat_months(v_user_id,ARRAY[v_date]::date[]); END IF;
    -- Lock matching rows AFTER month locks. The held profile row prevents
    -- supported period generators from inserting a new matching period.
    PERFORM 1 FROM public.vat_periods WHERE user_id=v_user_id AND source='sololedger' AND v_date BETWEEN period_start AND period_end ORDER BY id FOR SHARE;
    ${context}
    v_plan:=public.ordinary_booking_plan_v1(p_payload,v_context);
    IF p_payload->'expected_review' IS DISTINCT FROM v_plan THEN RAISE EXCEPTION 'Underlaget har ändrats. Granska bokföringen igen innan du bekräftar.' USING ERRCODE='22023'; END IF;
  END IF;
${preWrite}`)
const journal=section(writer,'  IF v_is_income THEN\n    INSERT INTO public.journal_entries','  -- Inspect the whole user/verification')
writer=writer.replace(journal,`  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id)
  SELECT v_tx_id,v_ver_nr,r.account_number,r.debit,r.credit,r.description,r.date,v_user_id
  FROM jsonb_to_recordset(v_plan->'journal_rows') AS r(account_number text,debit numeric,credit numeric,description text,date date);
\n`)
writer=writer.replace("  INSERT INTO public.standard_booking_idempotency(user_id, idempotency_key, booking_kind, request_payload, result)\n  VALUES",`  IF v_reviewed THEN v_booking_result:=v_booking_result||jsonb_build_object('review_contract','ordinary-review-v1'); END IF;
  INSERT INTO public.standard_booking_idempotency(user_id, idempotency_key, booking_kind, request_payload, result)
  VALUES`)
const oldRejection="    RETURN jsonb_build_object('success', false, 'confirmed_rejection', true,\n      'error_code', SQLSTATE, 'message', SQLERRM);"
assert(writer.includes(oldRejection))
writer=writer.replace(oldRejection,`    v_booking_result:=jsonb_build_object('success',false,'confirmed_rejection',true,'error_code',SQLSTATE,'message',SQLERRM);
    IF v_reviewed THEN
      -- The entire economic subtransaction has rolled back. Persist terminal
      -- rejection under the STILL HELD same-key lock; delayed requests cannot win.
      v_booking_result:=v_booking_result||jsonb_build_object('outcome','rejected','attempt_closed',true,'review_required',true,'review_contract','ordinary-review-v1','attempt_user',v_user_id,'attempt_key',v_idempotency_key,'attempt_request',v_request_payload);
      INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(v_user_id,v_idempotency_key,'ordinary',v_request_payload,v_booking_result);
    END IF;
    RETURN v_booking_result;`)
// Every replacement above is exact against the inspected writer, never an old migration guess.
assert(!writer.includes('THEN round((v_amount - (v_amount /'))
assert(writer.includes("jsonb_to_recordset(v_plan->'journal_rows')"))

const preview=`
CREATE FUNCTION public.preview_ordinary_booking(p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE v_user_id uuid:=auth.uid();v_base jsonb;v_type text;v_date date;v_context jsonb;
BEGIN
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_payload ? 'idempotency_key' OR p_payload ? 'review_version' OR p_payload ? 'expected_review' THEN RAISE EXCEPTION 'Granskning får inte innehålla ett bokningsförsök.' USING ERRCODE='22023'; END IF;
 v_base:=public.ordinary_booking_plan_v1(p_payload,NULL);v_type:=v_base->>'type';v_date:=(v_base->>'date')::date;
 ${context}
 RETURN public.ordinary_booking_plan_v1(p_payload,v_context);
END $f$;
`
const privateSignatures=['ordinary_purchase_vat_facts_v1(text,text,text)','ordinary_sales_vat_check_v1(jsonb,numeric)','ordinary_equipment_check_v1(text,text)','ordinary_ne_plan_v1(jsonb,jsonb)','ordinary_booking_plan_v1(jsonb,jsonb)']
const preflight=`BEGIN;
DO $preflight$ BEGIN
${before.map(f=>` IF md5(replace(pg_get_functiondef(${q('public.'+f.signature)}::regprocedure),chr(13),''))<>${q(f.md5)} THEN RAISE EXCEPTION 'KAN153 5E unexpected definition: ${f.signature}'; END IF;`).join('\n')}
 IF (SELECT md5(pg_get_expr(conbin,conrelid)) FROM pg_constraint WHERE conrelid='public.standard_booking_idempotency'::regclass AND conname='standard_booking_idempotency_result_check') IS DISTINCT FROM ${q(constraint.md5)} THEN RAISE EXCEPTION 'KAN153 5E requires inspected 3E/3F.1 receipt constraints'; END IF;
 IF to_regprocedure('public.validate_accounting_attachment(uuid,text)') IS NULL OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.transactions'::regclass AND tgname='record_transaction_attachment' AND tgenabled='O') OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.standard_booking_idempotency'::regclass AND tgname='correction_year_receipt_terminal_kan153' AND tgenabled='O') THEN RAISE EXCEPTION 'KAN153 5E requires KAN128 and etapp3 guards'; END IF;
 IF EXISTS(SELECT 1 FROM pg_proc p CROSS JOIN LATERAL aclexplode(coalesce(p.proacl,acldefault('f',p.proowner))) a WHERE p.oid IN ('public.is_admin()'::regprocedure,'public.enforce_domestic_sales_vat_treatment()'::regprocedure,'public.enforce_manual_equipment_purchase_redirect()'::regprocedure) AND a.grantee=0 AND a.privilege_type='EXECUTE') THEN RAISE EXCEPTION 'KAN153 5E requires KAN145 PUBLIC revocation'; END IF;
END $preflight$;
`
const extend=`
-- Preserve the existing expression verbatim, adding only exactly bound terminal
-- ordinary-review rejections. No existing row or receipt variant is rewritten.
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_result_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_result_check
CHECK ((${constraint.expression}) OR coalesce((booking_kind='ordinary' AND result->>'success'='false' AND result->>'confirmed_rejection'='true' AND result->>'outcome'='rejected' AND result->>'attempt_closed'='true' AND result->>'review_contract'='ordinary-review-v1' AND result->>'attempt_user'=user_id::text AND result->>'attempt_key'=idempotency_key::text AND result->'attempt_request'=request_payload),false));
`
const acl=privateSignatures.map(sig=>`REVOKE ALL ON FUNCTION public.${sig} FROM PUBLIC,anon,authenticated,service_role;`).join('\n')+`
REVOKE ALL ON FUNCTION public.preview_ordinary_booking(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_ordinary_booking(jsonb) TO authenticated,service_role;
-- CREATE OR REPLACE preserves the inspected owners/ACL of the six old functions.
COMMENT ON FUNCTION public.preview_ordinary_booking(jsonb) IS 'KAN153 ordinary-review-v1: one read snapshot, no bookkeeping/number/attempt/storage write. Planned own attachment path; KAN128 validates object at confirmation. No human-review attestation.';
COMMIT;`
fs.writeFileSync(migration,'-- KAN153 5E: ordinary booking only; legacy payloads/replay remain supported.\n-- Requires separately approved KAN128/KAN145 and KAN153 3E/3F.1 prerequisites.\n'+preflight+helpers+wrappers+extend+'\n'+writer+';\n'+preview+acl)
saveNew(dir+'/preparation.json',{status:'PASS',database:m.database,migration,changedExisting:names,newPrivate:privateSignatures,newPublic:'preview_ordinary_booking(jsonb)',schemaChange:'Extend existing receipt result CHECK only; no new table, no historical DML',dataBefore:dir+'/data-before.json',helpersPure:true,applied:false})
console.log(JSON.stringify({status:'PASS',migration,evidence:dir}))
