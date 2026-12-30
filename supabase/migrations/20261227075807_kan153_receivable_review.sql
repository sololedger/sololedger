BEGIN;
DO $pre$ BEGIN
IF md5(pg_get_functiondef('book_customer_invoice_year_end_receivable_atomic(uuid,integer,uuid)'::regprocedure))<>'453e7468d219e29fedae21f2b93e3f01' THEN RAISE EXCEPTION 'Stale preimage: book_customer_invoice_year_end_receivable_atomic'; END IF;
IF md5(pg_get_functiondef('book_customer_invoice_year_end_receivable_atomic_core_kan153_3e(uuid,integer,uuid)'::regprocedure))<>'dca53be149d9835dc870ea6ab1b05a04' THEN RAISE EXCEPTION 'Stale preimage: book_customer_invoice_year_end_receivable_atomic_core_kan153_3e'; END IF;
IF md5(pg_get_functiondef('customer_invoice_review_plan_v1(text,jsonb)'::regprocedure))<>'1ad95008e02838bd39c21ba0d01bb965' THEN RAISE EXCEPTION 'Stale preimage: customer_invoice_review_plan_v1'; END IF;
IF md5(pg_get_functiondef('confirm_customer_invoice_review(text,jsonb)'::regprocedure))<>'2398b8b190623bd33a91bfcdf5b189d8' THEN RAISE EXCEPTION 'Stale preimage: confirm_customer_invoice_review'; END IF;
IF md5(pg_get_functiondef('insert_customer_invoice_transaction(uuid,customer_invoices,text,date,integer,uuid,text,jsonb)'::regprocedure))<>'6c95cd0b7639b05b8a4a691a66ff6d11' THEN RAISE EXCEPTION 'Stale preimage: insert_customer_invoice_transaction'; END IF;
END $pre$;
CREATE FUNCTION public.customer_invoice_receivable_rows_v1(v_invoice public.customer_invoices) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE v_output_vat_account text:=public.customer_invoice_output_vat_account(v_invoice.vat_rate);
BEGIN RETURN     jsonb_build_array(
      jsonb_build_object(
        'account_number', '1510',
        'debit', v_invoice.gross_amount,
        'credit', 0,
        'description', 'Kundfordran ' || v_invoice.invoice_number
      ),
      jsonb_build_object(
        'account_number', '3010',
        'debit', 0,
        'credit', v_invoice.net_amount,
        'description', 'Försäljning kundfaktura ' || v_invoice.invoice_number
      )
    )
    ||
    CASE
      WHEN v_invoice.vat_amount > 0 THEN jsonb_build_array(
        jsonb_build_object(
          'account_number', v_output_vat_account,
          'debit', 0,
          'credit', v_invoice.vat_amount,
          'description', 'Utgående moms kundfaktura ' || v_invoice.invoice_number
        )
      )
      ELSE '[]'::jsonb
    END; END $f$;
CREATE FUNCTION public.customer_invoice_receivable_facts_v1(p_invoice_id uuid,p_fiscal_year integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE
  v_user_id uuid := auth.uid();
  v_invoice public.customer_invoices%ROWTYPE;
  v_existing jsonb;
  v_year_end date;
  v_invoice_fiscal_year integer;
  v_output_vat_account text;
BEGIN
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_fiscal_year IS NULL OR p_fiscal_year<1900 OR p_fiscal_year>9999 THEN RAISE EXCEPTION 'Ogiltigt räkenskapsår.' USING ERRCODE='22023'; END IF;
   v_year_end := make_date(p_fiscal_year, 12, 31);

  SELECT *
    INTO v_invoice
  FROM public.customer_invoices
  WHERE id = p_invoice_id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kundfakturan saknas eller tillhör inte användaren.'
      USING ERRCODE = '23503';
  END IF;

  v_invoice_fiscal_year := public.customer_invoice_year_end_fiscal_year(
    v_invoice.invoice_date,
    v_invoice.service_date
  );

  IF v_invoice.payment_status <> 'unpaid' THEN
    RAISE EXCEPTION 'Endast obetalda fakturor kan bokföras som kundfordran.'
      USING ERRCODE = '23514';
  END IF;

  IF v_invoice.vat_treatment = 'unknown' THEN
    RAISE EXCEPTION 'Momsstatus är osäker. SoloLedger kan inte bokföra kundfordran vid årsskifte förrän momsfakta är klara.'
      USING ERRCODE = '23514';
  END IF;

  IF v_invoice_fiscal_year <> p_fiscal_year THEN
    RAISE EXCEPTION 'Fakturan hör till bokslut %, inte %.',
      v_invoice_fiscal_year,
      p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  IF v_invoice.invoice_date > v_year_end OR v_invoice.service_date > v_year_end THEN
    RAISE EXCEPTION 'Fakturan hör inte till räkenskapsår %.',
      p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = p_fiscal_year
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  IF v_invoice.vat_amount > 0 THEN
  
    IF EXISTS (
      SELECT 1
      FROM public.vat_periods vp
      WHERE vp.user_id = v_user_id
        AND vp.source = 'sololedger'
        AND v_year_end BETWEEN vp.period_start AND vp.period_end
        AND vp.status IN ('closed', 'declared')
    ) THEN
      RAISE EXCEPTION 'Årets sista momsperiod är redan stängd eller deklarerad. Kundfordran kan inte bokföras automatiskt.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  v_output_vat_account := public.customer_invoice_output_vat_account(v_invoice.vat_rate);
  IF v_invoice.vat_treatment = 'taxable' AND v_output_vat_account IS NULL THEN
    RAISE EXCEPTION 'Kundfakturans momssats stöds inte för svensk försäljning.'
      USING ERRCODE = '23514';
  END IF;


 PERFORM public.assert_customer_invoice_booking_vat_policy_snapshot(v_invoice,'year_end_receivable');
 IF EXISTS(SELECT 1 FROM customer_invoice_bookings WHERE user_id=v_user_id AND invoice_id=v_invoice.id AND fiscal_year=p_fiscal_year AND booking_kind='year_end_receivable') THEN RAISE EXCEPTION 'Kundfordran är redan bokförd för fakturan och året.' USING ERRCODE='23505'; END IF;
 RETURN jsonb_build_object('invoice',to_jsonb(v_invoice),'date',v_year_end,'rows',public.customer_invoice_receivable_rows_v1(v_invoice),'original_ver_nr',NULL,'original_booking',NULL);
END $f$;
CREATE OR REPLACE FUNCTION public.book_customer_invoice_year_end_receivable_atomic_core_kan153_3e(p_invoice_id uuid, p_fiscal_year integer, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_invoice public.customer_invoices%ROWTYPE;
  v_existing jsonb;
  v_year_end date;
  v_invoice_fiscal_year integer;
  v_output_vat_account text;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE = '28000';
  END IF;
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency-nyckel saknas.' USING ERRCODE = '22023';
  END IF;
  IF p_fiscal_year IS NULL OR p_fiscal_year < 1900 OR p_fiscal_year > 9999 THEN
    RAISE EXCEPTION 'Ogiltigt räkenskapsår.' USING ERRCODE = '22023';
  END IF;

  -- Replay belongs to the locked exact-request wrapper.

  v_year_end := make_date(p_fiscal_year, 12, 31);

  SELECT *
    INTO v_invoice
  FROM public.customer_invoices
  WHERE id = p_invoice_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kundfakturan saknas eller tillhör inte användaren.'
      USING ERRCODE = '23503';
  END IF;

  v_invoice_fiscal_year := public.customer_invoice_year_end_fiscal_year(
    v_invoice.invoice_date,
    v_invoice.service_date
  );

  IF v_invoice.payment_status <> 'unpaid' THEN
    RAISE EXCEPTION 'Endast obetalda fakturor kan bokföras som kundfordran.'
      USING ERRCODE = '23514';
  END IF;

  IF v_invoice.vat_treatment = 'unknown' THEN
    RAISE EXCEPTION 'Momsstatus är osäker. SoloLedger kan inte bokföra kundfordran vid årsskifte förrän momsfakta är klara.'
      USING ERRCODE = '23514';
  END IF;

  IF v_invoice_fiscal_year <> p_fiscal_year THEN
    RAISE EXCEPTION 'Fakturan hör till bokslut %, inte %.',
      v_invoice_fiscal_year,
      p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  IF v_invoice.invoice_date > v_year_end OR v_invoice.service_date > v_year_end THEN
    RAISE EXCEPTION 'Fakturan hör inte till räkenskapsår %.',
      p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = p_fiscal_year
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  IF v_invoice.vat_amount > 0 THEN
    PERFORM public.lock_vat_months(v_user_id, ARRAY[v_year_end]::date[]);
    IF EXISTS (
      SELECT 1
      FROM public.vat_periods vp
      WHERE vp.user_id = v_user_id
        AND vp.source = 'sololedger'
        AND v_year_end BETWEEN vp.period_start AND vp.period_end
        AND vp.status IN ('closed', 'declared')
    ) THEN
      RAISE EXCEPTION 'Årets sista momsperiod är redan stängd eller deklarerad. Kundfordran kan inte bokföras automatiskt.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  v_output_vat_account := public.customer_invoice_output_vat_account(v_invoice.vat_rate);
  IF v_invoice.vat_treatment = 'taxable' AND v_output_vat_account IS NULL THEN
    RAISE EXCEPTION 'Kundfakturans momssats stöds inte för svensk försäljning.'
      USING ERRCODE = '23514';
  END IF;

  RETURN public.insert_customer_invoice_transaction(
    v_user_id,
    v_invoice,
    'year_end_receivable',
    v_year_end,
    p_fiscal_year,
    p_idempotency_key,
    'Kundfordran vid bokslut: ' || v_invoice.invoice_number || ' - ' || v_invoice.customer_name,
    public.customer_invoice_receivable_rows_v1(v_invoice)
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.customer_invoice_review_plan_v1(p_action text, p_args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE u uuid:=auth.uid();v_facts jsonb;v_invoice jsonb;v_date date;v_rows jsonb;v_context jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF jsonb_typeof(p_args) IS DISTINCT FROM 'object' OR p_args ?| ARRAY['p_idempotency_key','p_expected_review','p_review_version'] OR coalesce(p_args->'p_payload','{}') ?| ARRAY['idempotency_key','review_version','expected_review'] THEN RAISE EXCEPTION 'Ogiltigt granskningsunderlag.' USING ERRCODE='22023'; END IF;
 CASE p_action
 WHEN 'create_customer_invoice_atomic' THEN v_facts:=jsonb_build_object('invoice',public.customer_invoice_registration_plan_v1(p_args->'p_payload'),'date',NULL,'rows','[]'::jsonb,'original_ver_nr',NULL,'original_booking',NULL);
  WHEN 'record_customer_invoice_payment_atomic' THEN v_facts:=public.customer_invoice_action_facts_1_v1((p_args->>'p_invoice_id')::uuid,(p_args->>'p_payment_date')::date);
 WHEN 'settle_customer_invoice_receivable_atomic' THEN v_facts:=public.customer_invoice_action_facts_2_v1((p_args->>'p_invoice_id')::uuid,(p_args->>'p_payment_date')::date);
 WHEN 'undo_customer_invoice_payment_atomic' THEN v_facts:=public.customer_invoice_action_facts_3_v1((p_args->>'p_invoice_id')::uuid,(p_args->>'p_payment_date')::date);

 WHEN 'book_customer_invoice_year_end_receivable_atomic' THEN v_facts:=public.customer_invoice_receivable_facts_v1((p_args->>'p_invoice_id')::uuid,(p_args->>'p_fiscal_year')::integer);
 ELSE RAISE EXCEPTION 'Åtgärden stöds inte av fakturagranskningen.' USING ERRCODE='22023'; END CASE;
 v_invoice:=v_facts->'invoice';v_date:=(v_facts->>'date')::date;v_rows:=v_facts->'rows';
 SELECT jsonb_build_object('user_id',u,'profile',(SELECT jsonb_build_object('vat_status',vat_status,'domestic_sales_vat_treatment',domestic_sales_vat_treatment,'vat_period_type',vat_period_type,'vat_management_from',vat_management_from) FROM profiles WHERE id=u),
 'last_closed_year',(SELECT max(year) FROM closed_years WHERE user_id=u),
 'bookings',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.id),'[]') FROM customer_invoice_bookings b WHERE b.user_id=u AND b.invoice_id=(v_invoice->>'id')::uuid),
 'original_journal',(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id),'[]') FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=(v_facts#>>'{original_booking,transaction_id}')::uuid),
 'vat_periods',(SELECT coalesce(jsonb_agg(to_jsonb(p) ORDER BY p.id),'[]') FROM vat_periods p WHERE p.user_id=u AND p.source='sololedger' AND (v_date BETWEEN period_start AND period_end OR (v_facts#>>'{original_booking,booking_date}')::date BETWEEN period_start AND period_end))) INTO v_context;
 RETURN jsonb_build_object('contract','customer-invoice-review-v1','version',1,'action',p_action,'input',p_args,'context',v_context,'invoice',v_invoice,'date',v_date,'journal_rows',v_rows,'original_ver_nr',v_facts->'original_ver_nr','total_debit',(SELECT coalesce(sum((x->>'debit')::numeric),0) FROM jsonb_array_elements(v_rows)x),'total_credit',(SELECT coalesce(sum((x->>'credit')::numeric),0) FROM jsonb_array_elements(v_rows)x));
END $function$
;
CREATE OR REPLACE FUNCTION public.confirm_customer_invoice_review(p_action text, p_args jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE u uuid:=auth.uid();k uuid;req jsonb;old public.standard_booking_idempotency%ROWTYPE;actual jsonb;expected jsonb;args jsonb;result jsonb;target_invoice uuid;dt date;original_dt date;
BEGIN
 PERFORM public.lock_accounting_year_boundary(u,false);
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_action NOT IN ('create_customer_invoice_atomic','record_customer_invoice_payment_atomic','settle_customer_invoice_receivable_atomic','undo_customer_invoice_payment_atomic','book_customer_invoice_year_end_receivable_atomic') THEN RAISE EXCEPTION 'Ogiltig fakturaåtgärd.' USING ERRCODE='22023'; END IF;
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
  dt:=CASE WHEN p_action='book_customer_invoice_year_end_receivable_atomic' THEN make_date((args->>'p_fiscal_year')::integer,12,31) WHEN p_action='undo_customer_invoice_payment_atomic' THEN greatest(current_date,(SELECT paid_at FROM customer_invoices WHERE id=target_invoice AND user_id=u)) ELSE (args->>'p_payment_date')::date END;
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
   WHEN 'book_customer_invoice_year_end_receivable_atomic' THEN result:=public.book_customer_invoice_year_end_receivable_atomic_core_kan153_3e(target_invoice,(args->>'p_fiscal_year')::integer,k);
   WHEN 'undo_customer_invoice_payment_atomic' THEN result:=public.undo_customer_invoice_payment_atomic_core_kan153_3e(target_invoice,k);
  END CASE;
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' THEN
  IF EXISTS(SELECT 1 FROM customer_invoice_bookings WHERE user_id=u AND idempotency_key=k) THEN RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas.'; END IF;
  result:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'review_required',true,'message',SQLERRM,'error_code',SQLSTATE);
 END;
 result:=result||jsonb_build_object('review_contract','customer-invoice-review-v1','attempt_user',u,'attempt_key',k,'attempt_request',req);
 INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(u,k,'customer_invoice',req,result);
 RETURN result;
END $function$
;
CREATE FUNCTION public.preview_customer_invoice_receivables(p_invoice_ids uuid[],p_fiscal_year integer) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();i uuid;r jsonb;items jsonb:='[]';gross numeric:=0;net numeric:=0;vat numeric:=0;debit numeric:=0;credit numeric:=0;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF cardinality(p_invoice_ids) IS NULL OR cardinality(p_invoice_ids)<1 OR cardinality(p_invoice_ids)>200 OR array_position(p_invoice_ids,NULL) IS NOT NULL OR (SELECT count(DISTINCT x) FROM unnest(p_invoice_ids)x)<>cardinality(p_invoice_ids) THEN RAISE EXCEPTION 'Fakturalistan är ogiltig. Granska igen.' USING ERRCODE='22023'; END IF;
 FOREACH i IN ARRAY p_invoice_ids LOOP
  r:=public.customer_invoice_review_plan_v1('book_customer_invoice_year_end_receivable_atomic',jsonb_build_object('p_invoice_id',i,'p_fiscal_year',p_fiscal_year));items:=items||jsonb_build_array(r);
  gross:=gross+(r#>>'{invoice,gross_amount}')::numeric;net:=net+(r#>>'{invoice,net_amount}')::numeric;vat:=vat+(r#>>'{invoice,vat_amount}')::numeric;debit:=debit+(r->>'total_debit')::numeric;credit:=credit+(r->>'total_credit')::numeric;
 END LOOP;
 RETURN jsonb_build_object('contract','customer-invoice-receivables-review-v1','version',1,'user_id',u,'input',jsonb_build_object('p_invoice_ids',p_invoice_ids,'p_fiscal_year',p_fiscal_year),'items',items,'totals',jsonb_build_object('gross',gross,'net',net,'vat',vat,'debit',debit,'credit',credit));
END $f$;
CREATE FUNCTION public.get_customer_invoice_review_receipt(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();k uuid;s public.standard_booking_idempotency%ROWTYPE;req jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_action<>'book_customer_invoice_year_end_receivable_atomic' THEN RAISE EXCEPTION 'Åtgärden stöds inte.' USING ERRCODE='22023'; END IF;
 k:=(p_args->>'p_idempotency_key')::uuid;req:=jsonb_build_object('action',p_action)||p_args;
 SELECT * INTO s FROM standard_booking_idempotency WHERE user_id=u AND idempotency_key=k;
 IF NOT FOUND THEN RETURN NULL;END IF;
 IF s.booking_kind<>'customer_invoice' OR s.request_payload IS DISTINCT FROM req THEN RAISE EXCEPTION 'Försöksnyckeln hör till annat underlag.' USING ERRCODE='23505';END IF;
 RETURN s.result;
END $f$;
REVOKE ALL ON FUNCTION public.customer_invoice_receivable_rows_v1(customer_invoices),public.customer_invoice_receivable_facts_v1(uuid,integer),public.preview_customer_invoice_receivables(uuid[],integer),public.get_customer_invoice_review_receipt(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_customer_invoice_receivables(uuid[],integer),public.get_customer_invoice_review_receipt(text,jsonb) TO authenticated,service_role;
COMMIT;
