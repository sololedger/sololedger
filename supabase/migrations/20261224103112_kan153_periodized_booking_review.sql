-- KAN153 5H: periodized-review-v1, only forward migration; no data rewrite.
BEGIN;
DO $preflight$ BEGIN
 IF md5(pg_get_functiondef('public.book_periodized_transaction_atomic(jsonb)'::regprocedure))<>'cc18fe92dad6222fa887693a9c99be11' THEN RAISE EXCEPTION 'Unexpected periodization preimage'; END IF;
 IF (SELECT md5(pg_get_expr(conbin,conrelid)) FROM pg_constraint WHERE conrelid='public.standard_booking_idempotency'::regclass AND conname='standard_booking_idempotency_result_check')<>'8acdf7f69f5c5fe8cf59e2fa57012008' THEN RAISE EXCEPTION 'Unexpected receipt CHECK'; END IF;
 IF to_regprocedure('public.preview_ordinary_booking(jsonb)') IS NULL OR NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.transactions'::regclass AND tgname='record_transaction_attachment' AND tgenabled='O') THEN RAISE EXCEPTION 'Requires approved 5E and KAN128'; END IF;
END $preflight$;
CREATE FUNCTION public.periodized_booking_plan_v1(p_payload jsonb,p_context jsonb) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SET search_path=public,pg_temp AS $f$
DECLARE
  rows1 jsonb;rows2 jsonb;v_base jsonb;last_year integer;
  v_saved public.standard_booking_idempotency%ROWTYPE;
  v_request_payload jsonb;
  v_booking_result jsonb;
  v_user_id uuid := (p_context->>'user_id')::uuid;
  v_journal_count bigint;
  v_invalid_journal_count bigint;
  v_debit_sum numeric;
  v_credit_sum numeric;

  v_original_date date;
  v_future_date date;
  v_year_end date;

  v_description text;
  v_amount numeric;
  v_type text;
  v_vat_rate numeric;
  v_vat_status text;
  v_file_url text;

  v_debit_account text;
  v_credit_account text;
  v_hidden_from_new_booking boolean;

  v_vat_amount numeric;
  v_input_vat_deduction text := 'none';
  v_deductible_vat_amount numeric := 0;
  v_periodized_amount numeric;

  v_ver_nr integer;
  v_reversal_ver_nr integer;

  v_periodization_group_id uuid;
  v_tx_id uuid;
  v_reversal_tx_id uuid;

  v_needs_vat_lock boolean := false;
  v_matching_vat_periods integer := 0;
  v_blocking_vat_periods integer := 0;

BEGIN
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Ogiltigt bokföringsunderlag.' USING ERRCODE='22023'; END IF;
  IF p_payload->>'date' IS NULL
     OR p_payload->>'date' !~ '^\d{4}-\d{2}-\d{2}$' THEN
    RAISE EXCEPTION 'Ogiltigt eller saknat bokföringsdatum.'
      USING ERRCODE = '22023';
  END IF;

  IF p_payload->>'future_date' IS NULL
     OR p_payload->>'future_date' !~ '^\d{4}-\d{2}-\d{2}$' THEN
    RAISE EXCEPTION 'Ogiltigt eller saknat vändningsdatum.'
      USING ERRCODE = '22023';
  END IF;

  BEGIN
    v_original_date := (p_payload->>'date')::date;
    v_future_date := (p_payload->>'future_date')::date;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Ogiltigt datum i periodiseringen.'
      USING ERRCODE = '22023';
  END;

  v_year_end := make_date(extract(year from v_original_date)::int, 12, 31);

  v_description := btrim(coalesce(p_payload->>'description', ''));
  IF v_description = '' THEN
    RAISE EXCEPTION 'Beskrivning saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_payload->>'amount' IS NULL
     OR p_payload->>'amount' !~ '^-?\d+(\.\d+)?$' THEN
    RAISE EXCEPTION 'Ogiltigt eller saknat belopp.'
      USING ERRCODE = '22023';
  END IF;
  v_amount := (p_payload->>'amount')::numeric;
  IF v_amount <= 0 OR v_amount <> round(v_amount, 2)
     OR v_amount > 9999999999999.99 THEN
    RAISE EXCEPTION 'Ogiltigt belopp. Ange ett belopp större än 0 kr, i hela ören, inom tillåtet beloppsintervall.'
      USING ERRCODE = '22023';
  END IF;


  v_type := p_payload->>'type';
  IF v_type IS NULL OR btrim(v_type) = '' THEN
    RAISE EXCEPTION 'Kategori/kontotyp saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_payload->>'vat_rate' IS NULL OR p_payload->>'vat_rate' = '' THEN
    v_vat_rate := 0;
  ELSIF p_payload->>'vat_rate' !~ '^-?\d+(\.\d+)?$' THEN
    RAISE EXCEPTION 'Ogiltig momssats.'
      USING ERRCODE = '22023';
  ELSE
    v_vat_rate := (p_payload->>'vat_rate')::numeric;
  END IF;

  IF v_vat_rate NOT IN (0, 6, 12, 25) THEN
    RAISE EXCEPTION
      'Ogiltig momssats. Tillåtna momssatser är 0, 6, 12 eller 25 procent.'
      USING ERRCODE = '22023';
  END IF;

 v_base:=jsonb_build_object('date',v_original_date,'future_date',v_future_date,'booking_date',v_year_end,'description',v_description,'type',v_type,'amount',v_amount,'vat_rate',v_vat_rate,'file_url',nullif(p_payload->>'file_url',''));IF p_context IS NULL THEN RETURN v_base; END IF;
  v_vat_status:=p_context#>>'{profile,vat_status}';

  IF coalesce(v_vat_status, 'unknown') = 'not_registered'
     AND v_vat_rate <> 0 THEN
    RAISE EXCEPTION
      'Företaget är markerat som inte momsregistrerat. Momssatsen måste vara 0 procent för periodiserade bokningar.'
      USING ERRCODE = '23514';
  END IF;

  v_file_url := nullif(p_payload->>'file_url', '');

  IF v_future_date <= v_year_end THEN
    RAISE EXCEPTION
      'Vändningsdatumet (%) måste ligga efter bokslutsdagen (%).',
      v_future_date, v_year_end
      USING ERRCODE = '22023';
  END IF;

  IF coalesce((p_context->>'original_year_closed')::boolean,false) THEN RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',extract(year FROM v_year_end)::integer USING ERRCODE='23514'; END IF;
 IF coalesce((p_context->>'future_year_closed')::boolean,false) THEN RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',extract(year FROM v_future_date)::integer USING ERRCODE='23514'; END IF;
  v_debit_account:=p_context#>>'{category,debit_account}';v_credit_account:=p_context#>>'{category,credit_account}';v_hidden_from_new_booking:=(p_context#>>'{category,hidden_from_new_booking}')::boolean;
  IF p_context->'category' IS NULL OR p_context->'category'='null'::jsonb THEN
    RAISE EXCEPTION 'Konto saknas eller tillhör inte användaren: %.', v_type
      USING ERRCODE = '23503';
  END IF;

  IF v_hidden_from_new_booking IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Kategorin är dold för ny bokföring. Visa den igen i Kontoplan eller välj en annan kategori.'
      USING ERRCODE = '23514';
  END IF;

  IF v_debit_account IS NULL OR btrim(v_debit_account) = ''
     OR v_credit_account IS NULL OR btrim(v_credit_account) = '' THEN
    RAISE EXCEPTION 'Kontotyp % saknar debet- eller kreditkonto.', v_type
      USING ERRCODE = '23514';
  END IF;

  IF left(v_debit_account, 1) NOT IN ('4', '5', '6', '7', '8') THEN
    RAISE EXCEPTION
      'Kontotyp % kan inte periodiseras som kostnad (debetkonto %).',
      v_type, v_debit_account
      USING ERRCODE = '23514';
  END IF;

  v_vat_amount :=
    CASE
      WHEN v_vat_rate > 0
        THEN round((v_amount - (v_amount / (1 + v_vat_rate / 100)))::numeric, 2)
      ELSE 0
    END;

  IF v_vat_amount > 0 THEN
    v_input_vat_deduction := public.ordinary_purchase_vat_facts_v1(p_payload->>'input_vat_deduction_entitlement',p_context#>>'{profile,default_deduction_entitlement}','vanligt inköp');
  END IF;

  v_deductible_vat_amount :=
    CASE
      WHEN v_vat_amount > 0
           AND v_input_vat_deduction = 'full'
        THEN v_vat_amount
      ELSE 0
    END;
  v_periodized_amount := round((v_amount - v_deductible_vat_amount)::numeric, 2);

  v_needs_vat_lock :=
       public.vat_concurrency_account(v_credit_account)
    OR (
         v_deductible_vat_amount > 0
         AND public.vat_concurrency_account('2641')
       );

  IF v_needs_vat_lock THEN
    SELECT count(*)::integer,count(*) FILTER(WHERE p->>'status' IN ('closed','declared'))::integer INTO v_matching_vat_periods,v_blocking_vat_periods FROM jsonb_array_elements(p_context->'vat_periods') p;

    IF v_matching_vat_periods > 1 THEN
      RAISE EXCEPTION
        'Flera överlappande SoloLedger-momsperioder matchar periodiseringens bokföringsdatum %. Bokningen stoppades för manuell kontroll.',
        v_year_end
        USING ERRCODE = '23514';
    END IF;

    IF v_blocking_vat_periods > 0 THEN
      RAISE EXCEPTION
        'Momsperioden för periodiseringens bokföringsdatum % är redan stängd eller deklarerad. Bokningen kan inte genomföras.',
        v_year_end
        USING ERRCODE = '23514';
    END IF;
  END IF;


 v_base:=jsonb_build_object('date',v_original_date,'future_date',v_future_date,'booking_date',v_year_end,'description',v_description,'type',v_type,'amount',v_amount,'vat_rate',v_vat_rate,'file_url',v_file_url);
 IF p_context IS NULL THEN RETURN v_base; END IF;
 PERFORM public.ordinary_equipment_check_v1(v_debit_account,v_credit_account);
 IF left(v_credit_account,1)='3' THEN PERFORM public.ordinary_sales_vat_check_v1(p_context->'profile',v_vat_rate); END IF;
 last_year:=(p_context->>'last_closed_year')::integer;
 IF last_year IS NOT NULL AND (v_year_end<=make_date(last_year,12,31) OR v_future_date<=make_date(last_year,12,31)) THEN RAISE EXCEPTION 'Bokföringsdatum till och med 31 december % skyddas av årslåset för %. Välj ett senare öppet bokföringsår. Äldre historik ändras inte.',last_year,last_year USING ERRCODE='23514'; END IF;
 IF v_file_url IS NOT NULL AND (split_part(v_file_url,'/',1)<>v_user_id::text OR v_file_url !~ '^[^/]+/.+' OR v_file_url ~ '(^|/)(\.|\.\.)?(/|$)' OR position(chr(92) IN v_file_url)>0) THEN RAISE EXCEPTION 'Bilagan måste vara en egen fil i bilagelagringen.' USING ERRCODE='42501'; END IF;
 rows1:=jsonb_build_array(jsonb_build_object('account_number',v_credit_account,'debit',0,'credit',v_amount,'description','Förutbetald kostnad (Bank): '||v_description,'date',v_year_end,'user_id',v_user_id),jsonb_build_object('account_number','1790','debit',v_periodized_amount,'credit',0,'description','Förutbetald kostnad: '||v_description,'date',v_year_end,'user_id',v_user_id));
 IF v_deductible_vat_amount>0 THEN rows1:=rows1||jsonb_build_array(jsonb_build_object('account_number','2641','debit',v_deductible_vat_amount,'credit',0,'description','Ingående moms (Periodisering): '||v_description,'date',v_year_end,'user_id',v_user_id)); END IF;
 rows2:=jsonb_build_array(jsonb_build_object('account_number','1790','debit',0,'credit',v_periodized_amount,'description','Förutbetald kostnad upplöst: '||v_description,'date',v_future_date,'user_id',v_user_id),jsonb_build_object('account_number',v_debit_account,'debit',v_periodized_amount,'credit',0,'description','Periodiserad kostnad aktiveras: '||v_description,'date',v_future_date,'user_id',v_user_id));
 RETURN jsonb_build_object('contract','periodized-review-v1','version',1,'input',p_payload-'idempotency_key'-'review_version'-'expected_review','normalized',v_base,'context',p_context,'amounts',jsonb_build_object('vat',v_vat_amount,'net',round(v_amount-v_vat_amount,2),'deduction',v_input_vat_deduction,'deductible_vat',v_deductible_vat_amount,'periodized',v_periodized_amount,'needs_vat_lock',v_needs_vat_lock),'bookings',jsonb_build_array(jsonb_build_object('date',v_year_end,'journal_rows',rows1,'total_debit',v_amount,'total_credit',v_amount),jsonb_build_object('date',v_future_date,'journal_rows',rows2,'total_debit',v_periodized_amount,'total_credit',v_periodized_amount)));
END $f$;

CREATE FUNCTION public.preview_periodized_booking(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE v_user_id uuid:=auth.uid();v_type text;v_year_end date;v_future_date date;v_context jsonb;v_base jsonb;
BEGIN
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_payload ? 'idempotency_key' OR p_payload ? 'review_version' OR p_payload ? 'expected_review' THEN RAISE EXCEPTION 'Granskningen får inte skapa ett bokningsförsök.' USING ERRCODE='22023'; END IF;
 v_base:=public.periodized_booking_plan_v1(p_payload,NULL);v_type:=v_base->>'type';v_year_end:=(v_base->>'booking_date')::date;v_future_date:=(v_base->>'future_date')::date;
 SELECT jsonb_build_object('user_id',v_user_id,
 'category',(SELECT jsonb_build_object('id',id,'name',name,'debit_account',debit_account,'credit_account',credit_account,'default_vat_rate',default_vat_rate,'hidden_from_new_booking',hidden_from_new_booking) FROM public.accounts WHERE user_id=v_user_id AND id=v_type),
 'profile',(SELECT jsonb_build_object('vat_status',vat_status,'domestic_sales_vat_treatment',domestic_sales_vat_treatment,'default_deduction_entitlement',default_deduction_entitlement,'vat_period_type',vat_period_type,'vat_management_from',vat_management_from,'org_nr',org_nr,'vat_number',vat_number) FROM public.profiles WHERE id=v_user_id),
 'original_year_closed',EXISTS(SELECT 1 FROM public.closed_years WHERE user_id=v_user_id AND year=extract(year FROM v_year_end)::integer),
 'future_year_closed',EXISTS(SELECT 1 FROM public.closed_years WHERE user_id=v_user_id AND year=extract(year FROM v_future_date)::integer),
 'last_closed_year',(SELECT max(year) FROM public.closed_years WHERE user_id=v_user_id),
 'vat_periods',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'period_start',period_start,'period_end',period_end,'period_type',period_type,'status',status,'source',source) ORDER BY id),'[]') FROM public.vat_periods WHERE user_id=v_user_id AND source='sololedger' AND v_year_end BETWEEN period_start AND period_end)) INTO v_context;
 RETURN public.periodized_booking_plan_v1(p_payload,v_context);
END $f$;

ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_result_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_result_check CHECK (((((jsonb_typeof(result) = 'object'::text) AND COALESCE((((result ->> 'success'::text) = 'true'::text) OR ((booking_kind = ANY (ARRAY['customer_invoice'::text, 'foreign_closed'::text, 'asset_closed'::text])) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text)) OR ((booking_kind = ANY (ARRAY['correction_year'::text, 'correction_year_legacy'::text])) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'outcome'::text) = ANY (ARRAY['reserved'::text, 'rejected'::text, 'legacy_closed'::text])))), false)) OR COALESCE(((booking_kind = 'ordinary'::text) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'confirmed_rejection'::text) = 'true'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text) AND ((result ->> 'review_contract'::text) = 'ordinary-review-v1'::text) AND ((result ->> 'attempt_user'::text) = (user_id)::text) AND ((result ->> 'attempt_key'::text) = (idempotency_key)::text) AND ((result -> 'attempt_request'::text) = request_payload)), false))) OR coalesce((booking_kind='periodized' AND result->>'success'='false' AND result->>'confirmed_rejection'='true' AND result->>'outcome'='rejected' AND result->>'attempt_closed'='true' AND result->>'review_contract'='periodized-review-v1' AND result->>'attempt_user'=user_id::text AND result->>'attempt_key'=idempotency_key::text AND result->'attempt_request'=request_payload),false));
CREATE OR REPLACE FUNCTION public.book_periodized_transaction_atomic(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_reviewed boolean;v_context jsonb;v_plan jsonb;
  v_idempotency_key uuid;
  v_saved public.standard_booking_idempotency%ROWTYPE;
  v_request_payload jsonb;
  v_booking_result jsonb;
  v_user_id uuid := auth.uid();
  v_journal_count bigint;
  v_invalid_journal_count bigint;
  v_debit_sum numeric;
  v_credit_sum numeric;

  v_original_date date;
  v_future_date date;
  v_year_end date;

  v_description text;
  v_amount numeric;
  v_type text;
  v_vat_rate numeric;
  v_vat_status text;
  v_file_url text;

  v_debit_account text;
  v_credit_account text;
  v_hidden_from_new_booking boolean;

  v_vat_amount numeric;
  v_input_vat_deduction text := 'none';
  v_deductible_vat_amount numeric := 0;
  v_periodized_amount numeric;

  v_ver_nr integer;
  v_reversal_ver_nr integer;

  v_periodization_group_id uuid := gen_random_uuid();
  v_tx_id uuid;
  v_reversal_tx_id uuid;

  v_needs_vat_lock boolean := false;
  v_matching_vat_periods integer := 0;
  v_blocking_vat_periods integer := 0;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  -- Identity and request key are the only checks preceding exact replay.
  IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
     OR coalesce(p_payload->>'idempotency_key', '') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN
    RAISE EXCEPTION 'Bokningsnyckel saknas eller är ogiltig. Ladda om SoloLedger innan du bokför.' USING ERRCODE = '22023';
  END IF;
  v_idempotency_key := (p_payload->>'idempotency_key')::uuid;
  v_request_payload := p_payload - 'idempotency_key';
  -- Same owner/key serializes across both RPCs. A failed call rolls back all writes.
  PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:' || v_user_id::text || ':' || v_idempotency_key::text, 0));
  SELECT * INTO v_saved FROM public.standard_booking_idempotency
  WHERE user_id = v_user_id AND idempotency_key = v_idempotency_key;
  IF FOUND THEN
    IF v_saved.booking_kind <> 'periodized' OR v_saved.request_payload IS DISTINCT FROM v_request_payload THEN
      RAISE EXCEPTION 'Bokningsnyckeln har redan använts med ett annat underlag. Återuppta det ursprungliga försöket.' USING ERRCODE = '22023';
    END IF;
    RETURN v_saved.result || jsonb_build_object('idempotent_replay', true);
  END IF;

  -- Only this protected block may report a confirmed rejection. The receipt
  -- lookup has already proved no earlier success for this owner/key.
  BEGIN
  v_reviewed:=p_payload ? 'review_version' OR p_payload ? 'expected_review';
 IF v_reviewed AND (p_payload->'review_version' IS DISTINCT FROM '1'::jsonb OR jsonb_typeof(p_payload->'expected_review') IS DISTINCT FROM 'object') THEN RAISE EXCEPTION 'Granskningsversionen stöds inte. Granska underlaget igen.' USING ERRCODE='22023'; END IF;
 -- Same year/key domains first; stabilize profile/category before VAT month locks.
 PERFORM 1 FROM public.accounts WHERE user_id=v_user_id AND id=p_payload->>'type' FOR SHARE;
 PERFORM 1 FROM public.profiles WHERE id=v_user_id FOR SHARE;
  IF p_payload->>'date' IS NULL
     OR p_payload->>'date' !~ '^\d{4}-\d{2}-\d{2}$' THEN
    RAISE EXCEPTION 'Ogiltigt eller saknat bokföringsdatum.'
      USING ERRCODE = '22023';
  END IF;

  IF p_payload->>'future_date' IS NULL
     OR p_payload->>'future_date' !~ '^\d{4}-\d{2}-\d{2}$' THEN
    RAISE EXCEPTION 'Ogiltigt eller saknat vändningsdatum.'
      USING ERRCODE = '22023';
  END IF;

  BEGIN
    v_original_date := (p_payload->>'date')::date;
    v_future_date := (p_payload->>'future_date')::date;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Ogiltigt datum i periodiseringen.'
      USING ERRCODE = '22023';
  END;

  v_year_end := make_date(extract(year from v_original_date)::int, 12, 31);

  v_description := btrim(coalesce(p_payload->>'description', ''));
  IF v_description = '' THEN
    RAISE EXCEPTION 'Beskrivning saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_payload->>'amount' IS NULL
     OR p_payload->>'amount' !~ '^-?\d+(\.\d+)?$' THEN
    RAISE EXCEPTION 'Ogiltigt eller saknat belopp.'
      USING ERRCODE = '22023';
  END IF;
  v_amount := (p_payload->>'amount')::numeric;
  IF v_amount <= 0 OR v_amount <> round(v_amount, 2)
     OR v_amount > 9999999999999.99 THEN
    RAISE EXCEPTION 'Ogiltigt belopp. Ange ett belopp större än 0 kr, i hela ören, inom tillåtet beloppsintervall.'
      USING ERRCODE = '22023';
  END IF;


  v_type := p_payload->>'type';
  IF v_type IS NULL OR btrim(v_type) = '' THEN
    RAISE EXCEPTION 'Kategori/kontotyp saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_payload->>'vat_rate' IS NULL OR p_payload->>'vat_rate' = '' THEN
    v_vat_rate := 0;
  ELSIF p_payload->>'vat_rate' !~ '^-?\d+(\.\d+)?$' THEN
    RAISE EXCEPTION 'Ogiltig momssats.'
      USING ERRCODE = '22023';
  ELSE
    v_vat_rate := (p_payload->>'vat_rate')::numeric;
  END IF;

  IF v_vat_rate NOT IN (0, 6, 12, 25) THEN
    RAISE EXCEPTION
      'Ogiltig momssats. Tillåtna momssatser är 0, 6, 12 eller 25 procent.'
      USING ERRCODE = '22023';
  END IF;

  SELECT p.vat_status
    INTO v_vat_status
  FROM public.profiles p
  WHERE p.id = v_user_id;

  IF coalesce(v_vat_status, 'unknown') = 'not_registered'
     AND v_vat_rate <> 0 THEN
    RAISE EXCEPTION
      'Företaget är markerat som inte momsregistrerat. Momssatsen måste vara 0 procent för periodiserade bokningar.'
      USING ERRCODE = '23514';
  END IF;

  v_file_url := nullif(p_payload->>'file_url', '');

  IF v_future_date <= v_year_end THEN
    RAISE EXCEPTION
      'Vändningsdatumet (%) måste ligga efter bokslutsdagen (%).',
      v_future_date, v_year_end
      USING ERRCODE = '22023';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = extract(year from v_year_end)::int
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from v_year_end)::int
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = extract(year from v_future_date)::int
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from v_future_date)::int
      USING ERRCODE = '23514';
  END IF;

  -- SHARE permits concurrent bookings but serializes visibility UPDATE/DELETE.
  -- The row lock is retained through journal creation and transaction end.
  SELECT debit_account, credit_account, hidden_from_new_booking
    INTO v_debit_account, v_credit_account, v_hidden_from_new_booking
  FROM public.accounts
  WHERE id = v_type
    AND user_id = v_user_id
  FOR SHARE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Konto saknas eller tillhör inte användaren: %.', v_type
      USING ERRCODE = '23503';
  END IF;

  IF v_hidden_from_new_booking IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Kategorin är dold för ny bokföring. Visa den igen i Kontoplan eller välj en annan kategori.'
      USING ERRCODE = '23514';
  END IF;

  IF v_debit_account IS NULL OR btrim(v_debit_account) = ''
     OR v_credit_account IS NULL OR btrim(v_credit_account) = '' THEN
    RAISE EXCEPTION 'Kontotyp % saknar debet- eller kreditkonto.', v_type
      USING ERRCODE = '23514';
  END IF;

  IF left(v_debit_account, 1) NOT IN ('4', '5', '6', '7', '8') THEN
    RAISE EXCEPTION
      'Kontotyp % kan inte periodiseras som kostnad (debetkonto %).',
      v_type, v_debit_account
      USING ERRCODE = '23514';
  END IF;

  v_vat_amount :=
    CASE
      WHEN v_vat_rate > 0
        THEN round((v_amount - (v_amount / (1 + v_vat_rate / 100)))::numeric, 2)
      ELSE 0
    END;

  IF v_vat_amount > 0 THEN
    v_input_vat_deduction := public.resolve_purchase_input_vat_deduction(
      v_user_id,
      p_payload->>'input_vat_deduction_entitlement'
    );
  END IF;

  v_deductible_vat_amount :=
    CASE
      WHEN v_vat_amount > 0
           AND v_input_vat_deduction = 'full'
        THEN v_vat_amount
      ELSE 0
    END;
  v_periodized_amount := round((v_amount - v_deductible_vat_amount)::numeric, 2);

  v_needs_vat_lock :=
       public.vat_concurrency_account(v_credit_account)
    OR (
         v_deductible_vat_amount > 0
         AND public.vat_concurrency_account('2641')
       );

  IF v_needs_vat_lock THEN
    PERFORM public.lock_vat_months(
      v_user_id,
      ARRAY[v_year_end]::date[]
    );

    SELECT
      count(*)::integer,
      count(*) FILTER (
        WHERE vp.status IN ('closed', 'declared')
      )::integer
    INTO
      v_matching_vat_periods,
      v_blocking_vat_periods
    FROM public.vat_periods vp
    WHERE vp.user_id = v_user_id
      AND vp.source = 'sololedger'
      AND v_year_end BETWEEN vp.period_start AND vp.period_end;

    IF v_matching_vat_periods > 1 THEN
      RAISE EXCEPTION
        'Flera överlappande SoloLedger-momsperioder matchar periodiseringens bokföringsdatum %. Bokningen stoppades för manuell kontroll.',
        v_year_end
        USING ERRCODE = '23514';
    END IF;

    IF v_blocking_vat_periods > 0 THEN
      RAISE EXCEPTION
        'Momsperioden för periodiseringens bokföringsdatum % är redan stängd eller deklarerad. Bokningen kan inte genomföras.',
        v_year_end
        USING ERRCODE = '23514';
    END IF;
  END IF;

  IF v_reviewed THEN
  IF NOT v_needs_vat_lock THEN PERFORM public.lock_vat_months(v_user_id,ARRAY[v_year_end]::date[]); END IF;
  PERFORM 1 FROM public.vat_periods WHERE user_id=v_user_id AND source='sololedger' AND v_year_end BETWEEN period_start AND period_end ORDER BY id FOR SHARE;
 END IF;
 SELECT jsonb_build_object('user_id',v_user_id,
 'category',(SELECT jsonb_build_object('id',id,'name',name,'debit_account',debit_account,'credit_account',credit_account,'default_vat_rate',default_vat_rate,'hidden_from_new_booking',hidden_from_new_booking) FROM public.accounts WHERE user_id=v_user_id AND id=v_type),
 'profile',(SELECT jsonb_build_object('vat_status',vat_status,'domestic_sales_vat_treatment',domestic_sales_vat_treatment,'default_deduction_entitlement',default_deduction_entitlement,'vat_period_type',vat_period_type,'vat_management_from',vat_management_from,'org_nr',org_nr,'vat_number',vat_number) FROM public.profiles WHERE id=v_user_id),
 'original_year_closed',EXISTS(SELECT 1 FROM public.closed_years WHERE user_id=v_user_id AND year=extract(year FROM v_year_end)::integer),
 'future_year_closed',EXISTS(SELECT 1 FROM public.closed_years WHERE user_id=v_user_id AND year=extract(year FROM v_future_date)::integer),
 'last_closed_year',(SELECT max(year) FROM public.closed_years WHERE user_id=v_user_id),
 'vat_periods',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'period_start',period_start,'period_end',period_end,'period_type',period_type,'status',status,'source',source) ORDER BY id),'[]') FROM public.vat_periods WHERE user_id=v_user_id AND source='sololedger' AND v_year_end BETWEEN period_start AND period_end)) INTO v_context;
 v_plan:=public.periodized_booking_plan_v1(p_payload,v_context);
 IF v_reviewed AND p_payload->'expected_review' IS DISTINCT FROM v_plan THEN RAISE EXCEPTION 'Underlaget har ändrats. Granska bokföringen igen innan du bekräftar.' USING ERRCODE='22023'; END IF;
  SELECT public.get_next_ver_nr(v_user_id) INTO v_ver_nr;

  IF v_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte generera verifikationsnummer för periodiseringen.';
  END IF;

  INSERT INTO public.transactions (
    user_id,
    date,
    description,
    amount,
    type,
    vat_rate,
    file_url,
    booked,
    is_periodized,
    is_periodized_reversal,
    periodized_future_date,
    periodization_group_id
  ) VALUES (
    v_user_id,
    v_year_end,
    '[Periodisering 1/2] ' || v_description,
    v_amount,
    v_type,
    v_vat_rate,
    v_file_url,
    true,
    true,
    false,
    v_future_date,
    v_periodization_group_id
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id)
 SELECT v_tx_id,v_ver_nr,r.account_number,r.debit,r.credit,r.description,r.date,r.user_id FROM jsonb_to_recordset(v_plan#>'{bookings,0,journal_rows}') AS r(account_number text,debit numeric,credit numeric,description text,date date,user_id uuid);

  SELECT public.get_next_ver_nr(v_user_id) INTO v_reversal_ver_nr;

  IF v_reversal_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte generera verifikationsnummer för vändningen.';
  END IF;

  INSERT INTO public.transactions (
    user_id,
    date,
    description,
    amount,
    type,
    vat_rate,
    file_url,
    booked,
    is_periodized,
    is_periodized_reversal,
    periodized_future_date,
    periodization_group_id
  ) VALUES (
    v_user_id,
    v_future_date,
    '[Periodisering 2/2] ' || v_description,
    v_periodized_amount,
    v_type,
    0,
    v_file_url,
    true,
    true,
    true,
    null,
    v_periodization_group_id
  )
  RETURNING id INTO v_reversal_tx_id;

  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id)
 SELECT v_reversal_tx_id,v_reversal_ver_nr,r.account_number,r.debit,r.credit,r.description,r.date,r.user_id FROM jsonb_to_recordset(v_plan#>'{bookings,1,journal_rows}') AS r(account_number text,debit numeric,credit numeric,description text,date date,user_id uuid);

  -- Inspect the whole user/verification plus all rows linked to the new transaction.
  -- OR avoids double-counting; DISTINCT FROM rejects NULL and mismatched identities.
  SELECT count(*), count(*) FILTER (
    WHERE transaction_id IS DISTINCT FROM v_tx_id
       OR user_id IS DISTINCT FROM v_user_id OR ver_nr IS DISTINCT FROM v_ver_nr
       OR debit IS NULL OR credit IS NULL OR debit < 0 OR credit < 0
       OR debit = 'NaN'::numeric OR credit = 'NaN'::numeric
       OR (debit > 0 AND credit > 0)
  ), sum(debit), sum(credit)
  INTO v_journal_count, v_invalid_journal_count, v_debit_sum, v_credit_sum
  FROM public.journal_entries
  WHERE transaction_id = v_tx_id
     OR (user_id = v_user_id AND ver_nr = v_ver_nr);

  IF v_journal_count <> (2 + CASE WHEN v_deductible_vat_amount > 0 THEN 1 ELSE 0 END) OR v_invalid_journal_count <> 0
     OR v_debit_sum IS NULL OR v_credit_sum IS NULL
     OR v_debit_sum <= 0 OR v_debit_sum <> v_credit_sum THEN
    RAISE EXCEPTION 'Journalen för VER-% är ofullständig, ogiltig eller obalanserad. Hela bokningen avbröts.', v_ver_nr
      USING ERRCODE = '23514';
  END IF;

  -- Inspect the whole user/verification plus all rows linked to the new transaction.
  -- OR avoids double-counting; DISTINCT FROM rejects NULL and mismatched identities.
  SELECT count(*), count(*) FILTER (
    WHERE transaction_id IS DISTINCT FROM v_reversal_tx_id
       OR user_id IS DISTINCT FROM v_user_id OR ver_nr IS DISTINCT FROM v_reversal_ver_nr
       OR debit IS NULL OR credit IS NULL OR debit < 0 OR credit < 0
       OR debit = 'NaN'::numeric OR credit = 'NaN'::numeric
       OR (debit > 0 AND credit > 0)
  ), sum(debit), sum(credit)
  INTO v_journal_count, v_invalid_journal_count, v_debit_sum, v_credit_sum
  FROM public.journal_entries
  WHERE transaction_id = v_reversal_tx_id
     OR (user_id = v_user_id AND ver_nr = v_reversal_ver_nr);

  IF v_journal_count <> 2 OR v_invalid_journal_count <> 0
     OR v_debit_sum IS NULL OR v_credit_sum IS NULL
     OR v_debit_sum <= 0 OR v_debit_sum <> v_credit_sum THEN
    RAISE EXCEPTION 'Journalen för VER-% är ofullständig, ogiltig eller obalanserad. Hela bokningen avbröts.', v_reversal_ver_nr
      USING ERRCODE = '23514';
  END IF;

  v_booking_result := jsonb_build_object(
    'success', true,
    'transaction_id', v_tx_id,
    'reversal_transaction_id', v_reversal_tx_id,
    'ver_nr', v_ver_nr,
    'reversal_ver_nr', v_reversal_ver_nr,
    'periodization_group_id', v_periodization_group_id
  );
  IF v_reviewed THEN v_booking_result:=v_booking_result||jsonb_build_object('review_contract','periodized-review-v1'); END IF;
  INSERT INTO public.standard_booking_idempotency(user_id, idempotency_key, booking_kind, request_payload, result)
  VALUES (v_user_id, v_idempotency_key, 'periodized', v_request_payload, v_booking_result);
  RETURN v_booking_result || jsonb_build_object('idempotent_replay', false);
  EXCEPTION WHEN unique_violation OR serialization_failure OR deadlock_detected THEN
    -- A stale transaction snapshot must not report rejection of an earlier success.
    RAISE;
  WHEN OTHERS THEN
    -- PL/pgSQL rolls back this entire subtransaction, including VER allocation.
    v_booking_result:=jsonb_build_object('success',false,'confirmed_rejection',true,'error_code',SQLSTATE,'message',SQLERRM);
    IF v_reviewed THEN
     v_booking_result:=v_booking_result||jsonb_build_object('outcome','rejected','attempt_closed',true,'review_required',true,'review_contract','periodized-review-v1','attempt_user',v_user_id,'attempt_key',v_idempotency_key,'attempt_request',v_request_payload);
     INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(v_user_id,v_idempotency_key,'periodized',v_request_payload,v_booking_result);
    END IF;
    RETURN v_booking_result;
  END;
END;
$function$
;
REVOKE ALL ON FUNCTION public.periodized_booking_plan_v1(jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.preview_periodized_booking(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_periodized_booking(jsonb) TO authenticated,service_role;
COMMIT;
