-- KAN-153 3E: scoped receipts; economic bodies preserved, old replay moved to locked wrappers.
-- No hosted execution authorized. Existing receipt table/deletion/count lifecycle reused.
BEGIN;
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_booking_kind_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_booking_kind_check
 CHECK (booking_kind IN ('ordinary','periodized','customer_invoice','foreign_closed','asset_closed'));
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_result_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_result_check CHECK (
 jsonb_typeof(result)='object' AND coalesce((result->>'success'='true' OR
 (booking_kind IN ('customer_invoice','foreign_closed','asset_closed') AND
 result->>'success'='false' AND result->>'outcome'='rejected' AND result->>'attempt_closed'='true')),false));
-- Keep the original table's private grants, owner FK, RLS and deletion lifecycle.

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
    jsonb_build_array(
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
    END
  );
END;
$function$
;
REVOKE ALL ON FUNCTION public.book_customer_invoice_year_end_receivable_atomic_core_kan153_3e(uuid,integer,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.book_customer_invoice_year_end_receivable_atomic(p_invoice_id uuid, p_fiscal_year integer, p_idempotency_key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $wrapper$
DECLARE v_user uuid:=auth.uid(); v_key uuid; v_request jsonb; v_result jsonb;
 v_saved public.standard_booking_idempotency%ROWTYPE;
BEGIN
 PERFORM public.lock_accounting_year_boundary(v_user,false);
 IF v_user IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 v_key:=p_idempotency_key;
 IF v_key IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas. Läs in fakturaformuläret igen.' USING ERRCODE='22023'; END IF;
 v_request:=jsonb_build_object('action','book_customer_invoice_year_end_receivable_atomic','p_invoice_id',p_invoice_id,'p_fiscal_year',p_fiscal_year,'p_idempotency_key',p_idempotency_key);
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||v_user::text||':'||v_key::text,0));
 SELECT * INTO v_saved FROM public.standard_booking_idempotency WHERE user_id=v_user AND idempotency_key=v_key;
 IF FOUND THEN
  IF v_saved.booking_kind<>'customer_invoice' OR v_saved.request_payload IS DISTINCT FROM v_request THEN
   RAISE EXCEPTION 'Försöksnyckeln hör till ett annat fakturaunderlag eller en annan åtgärd.' USING ERRCODE='23505'; END IF;
  RETURN v_saved.result || jsonb_build_object('idempotent_replay',true);
 END IF;
 -- Old booking receipts cannot prove the original action/complete request. Never rebook or guess.
 IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
  RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Ingen ny bokning skickas.' USING ERRCODE='23514'; END IF;
 BEGIN
  v_result:=public.book_customer_invoice_year_end_receivable_atomic_core_kan153_3e(p_invoice_id,p_fiscal_year,p_idempotency_key);
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008'
  OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' THEN
  -- The complete core subtransaction has rolled back; the key lock remains held.
  IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
   RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Inget avslag är bekräftat.' USING ERRCODE='P0001'; END IF;
  v_result:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'message',SQLERRM);
 END;
 v_result:=v_result || jsonb_build_object('attempt_user',v_user,'attempt_key',v_key,'attempt_request',v_request);
 INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result)
 VALUES(v_user,v_key,'customer_invoice',v_request,v_result);
 RETURN v_result;
END $wrapper$;
REVOKE ALL ON FUNCTION public.book_customer_invoice_year_end_receivable_atomic(uuid,integer,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.book_customer_invoice_year_end_receivable_atomic(uuid,integer,uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.create_customer_invoice_atomic_core_kan153_3e(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_invoice_number text;
  v_customer_name text;
  v_invoice_date date;
  v_service_date date;
  v_due_date date;
  v_gross_amount numeric;
  v_vat_treatment text;
  v_vat_rate numeric;
  v_net_amount numeric;
  v_vat_amount numeric;
  v_attachment_url text;
  v_invoice_id uuid;
  v_vat_policy jsonb;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE = '28000';
  END IF;

  v_invoice_number := btrim(coalesce(p_payload->>'invoice_number', ''));
  v_customer_name := btrim(coalesce(p_payload->>'customer_name', ''));
  v_vat_treatment := coalesce(nullif(p_payload->>'vat_treatment', ''), 'unknown');
  v_attachment_url := nullif(p_payload->>'attachment_url', '');

  IF v_invoice_number = '' THEN
    RAISE EXCEPTION 'Fakturanummer saknas.' USING ERRCODE = '22023';
  END IF;

  IF v_customer_name = '' THEN
    RAISE EXCEPTION 'Kundnamn saknas.' USING ERRCODE = '22023';
  END IF;

  IF coalesce(p_payload->>'customer_country', 'SE') <> 'SE' THEN
    RAISE EXCEPTION 'KAN-46 stöder bara svensk kund i första versionen.'
      USING ERRCODE = '23514';
  END IF;

  IF coalesce(p_payload->>'currency', 'SEK') <> 'SEK' THEN
    RAISE EXCEPTION 'KAN-46 stöder bara SEK i första versionen.'
      USING ERRCODE = '23514';
  END IF;

  IF v_vat_treatment NOT IN ('taxable', 'exempt', 'unknown') THEN
    RAISE EXCEPTION 'Ogiltig momsstatus för kundfaktura.'
      USING ERRCODE = '22023';
  END IF;

  v_vat_policy := public.validate_customer_invoice_vat_policy_snapshot(
    v_user_id,
    v_vat_treatment
  );

  v_invoice_date := (p_payload->>'invoice_date')::date;
  v_service_date := (p_payload->>'service_date')::date;
  v_due_date := (p_payload->>'due_date')::date;
  v_gross_amount := round((p_payload->>'gross_amount')::numeric, 2);

  IF v_gross_amount <= 0 THEN
    RAISE EXCEPTION 'Fakturabeloppet måste vara större än 0.'
      USING ERRCODE = '22023';
  END IF;

  IF v_vat_treatment = 'unknown' THEN
    v_vat_rate := NULL;
    v_net_amount := NULL;
    v_vat_amount := NULL;
  ELSIF v_vat_treatment = 'exempt' THEN
    v_vat_rate := 0;
    v_net_amount := v_gross_amount;
    v_vat_amount := 0;
  ELSE
    v_vat_rate := (p_payload->>'vat_rate')::numeric;
    IF v_vat_rate NOT IN (6, 12, 25) THEN
      RAISE EXCEPTION 'Momspliktig kundfaktura kräver momssats 6, 12 eller 25 procent.'
        USING ERRCODE = '22023';
    END IF;
    v_vat_amount := round((v_gross_amount - (v_gross_amount / (1 + v_vat_rate / 100)))::numeric, 2);
    v_net_amount := round((v_gross_amount - v_vat_amount)::numeric, 2);
  END IF;


  IF EXISTS (
    SELECT 1 FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = public.customer_invoice_year_end_fiscal_year(v_invoice_date, v_service_date)
  ) THEN
    RAISE EXCEPTION 'Räkenskapsåret för kundfakturan är låst för ändringar.' USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.customer_invoices (
    user_id,
    invoice_number,
    customer_name,
    customer_country,
    currency,
    invoice_date,
    service_date,
    due_date,
    gross_amount,
    net_amount,
    vat_amount,
    vat_rate,
    vat_treatment,
    attachment_url,
    vat_policy_snapshot_status,
    vat_policy_vat_status,
    vat_policy_domestic_sales_vat_treatment,
    vat_policy_captured_at,
    vat_policy_source
  ) VALUES (
    v_user_id,
    v_invoice_number,
    v_customer_name,
    'SE',
    'SEK',
    v_invoice_date,
    v_service_date,
    v_due_date,
    v_gross_amount,
    v_net_amount,
    v_vat_amount,
    v_vat_rate,
    v_vat_treatment,
    v_attachment_url,
    v_vat_policy->>'snapshot_status',
    v_vat_policy->>'vat_status',
    v_vat_policy->>'domestic_sales_vat_treatment',
    (v_vat_policy->>'captured_at')::timestamptz,
    'create'
  )
  RETURNING id INTO v_invoice_id;

  RETURN jsonb_build_object(
    'success', true,
    'invoice_id', v_invoice_id,
    'payment_status', 'unpaid'
  );
END;
$function$
;
REVOKE ALL ON FUNCTION public.create_customer_invoice_atomic_core_kan153_3e(jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.create_customer_invoice_atomic(p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $wrapper$
DECLARE v_user uuid:=auth.uid(); v_key uuid; v_request jsonb; v_result jsonb;
 v_saved public.standard_booking_idempotency%ROWTYPE;
BEGIN
 PERFORM public.lock_accounting_year_boundary(v_user,false);
 IF v_user IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 v_key:=(p_payload->>'idempotency_key')::uuid;
 IF v_key IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas. Läs in fakturaformuläret igen.' USING ERRCODE='22023'; END IF;
 v_request:=jsonb_build_object('action','create_customer_invoice_atomic','p_payload',p_payload);
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||v_user::text||':'||v_key::text,0));
 SELECT * INTO v_saved FROM public.standard_booking_idempotency WHERE user_id=v_user AND idempotency_key=v_key;
 IF FOUND THEN
  IF v_saved.booking_kind<>'customer_invoice' OR v_saved.request_payload IS DISTINCT FROM v_request THEN
   RAISE EXCEPTION 'Försöksnyckeln hör till ett annat fakturaunderlag eller en annan åtgärd.' USING ERRCODE='23505'; END IF;
  RETURN v_saved.result || jsonb_build_object('idempotent_replay',true);
 END IF;
 -- Old booking receipts cannot prove the original action/complete request. Never rebook or guess.
 IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
  RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Ingen ny bokning skickas.' USING ERRCODE='23514'; END IF;
 BEGIN
  v_result:=public.create_customer_invoice_atomic_core_kan153_3e(p_payload);
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008'
  OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' THEN
  -- The complete core subtransaction has rolled back; the key lock remains held.
  IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
   RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Inget avslag är bekräftat.' USING ERRCODE='P0001'; END IF;
  v_result:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'message',SQLERRM);
 END;
 v_result:=v_result || jsonb_build_object('attempt_user',v_user,'attempt_key',v_key,'attempt_request',v_request);
 INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result)
 VALUES(v_user,v_key,'customer_invoice',v_request,v_result);
 RETURN v_result;
END $wrapper$;
REVOKE ALL ON FUNCTION public.create_customer_invoice_atomic(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.create_customer_invoice_atomic(jsonb) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.record_customer_invoice_payment_atomic_core_kan153_3e(p_invoice_id uuid, p_payment_date date, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_invoice public.customer_invoices%ROWTYPE;
  v_existing jsonb;
  v_year_end_receivable_count integer := 0;
  v_output_vat_account text;
  v_result jsonb;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE = '28000';
  END IF;
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency-nyckel saknas.' USING ERRCODE = '22023';
  END IF;

  -- Replay belongs to the locked exact-request wrapper.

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

  IF v_invoice.payment_status <> 'unpaid' THEN
    RAISE EXCEPTION 'Kundfakturan är inte obetald.'
      USING ERRCODE = '23514';
  END IF;

  IF v_invoice.vat_treatment = 'unknown' THEN
    RAISE EXCEPTION 'Momsstatus är osäker. SoloLedger kan inte bokföra betalningen förrän momsfakta är klara.'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = extract(year from p_payment_date)::int
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from p_payment_date)::int
      USING ERRCODE = '23514';
  END IF;

  SELECT count(*)::integer
    INTO v_year_end_receivable_count
  FROM public.customer_invoice_bookings
  WHERE invoice_id = v_invoice.id
    AND user_id = v_user_id
    AND booking_kind = 'year_end_receivable';

  IF v_year_end_receivable_count > 0 THEN
    RAISE EXCEPTION 'Kundfakturan är redan bokförd som kundfordran. Använd reglering mot 1510 när betalningen kommer.'
      USING ERRCODE = '23514';
  END IF;

  IF extract(year from p_payment_date)::int <> extract(year from v_invoice.invoice_date)::int THEN
    RAISE EXCEPTION 'Betalning utanför fakturaåret kräver årsskiftesbokning av kundfordran först.'
      USING ERRCODE = '23514';
  END IF;

  IF v_invoice.vat_amount > 0 THEN
    PERFORM public.lock_vat_months(v_user_id, ARRAY[p_payment_date]::date[]);
    IF EXISTS (
      SELECT 1
      FROM public.vat_periods vp
      WHERE vp.user_id = v_user_id
        AND vp.source = 'sololedger'
        AND p_payment_date BETWEEN vp.period_start AND vp.period_end
        AND vp.status IN ('closed', 'declared')
    ) THEN
      RAISE EXCEPTION 'Momsperioden för betalningsdatum % är redan stängd eller deklarerad. Bokningen kan inte genomföras.',
        p_payment_date
        USING ERRCODE = '23514';
    END IF;
  END IF;

  v_output_vat_account := public.customer_invoice_output_vat_account(v_invoice.vat_rate);
  IF v_invoice.vat_treatment = 'taxable' AND v_output_vat_account IS NULL THEN
    RAISE EXCEPTION 'Kundfakturans momssats stöds inte för svensk försäljning.'
      USING ERRCODE = '23514';
  END IF;

  v_result := public.insert_customer_invoice_transaction(
    v_user_id,
    v_invoice,
    'payment_same_year',
    p_payment_date,
    extract(year from p_payment_date)::int,
    p_idempotency_key,
    'Kundfaktura betald: ' || v_invoice.invoice_number || ' - ' || v_invoice.customer_name,
    jsonb_build_array(
      jsonb_build_object(
        'account_number', '1930',
        'debit', v_invoice.gross_amount,
        'credit', 0,
        'description', 'Betalning kundfaktura ' || v_invoice.invoice_number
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
    END
  );

  UPDATE public.customer_invoices
  SET payment_status = 'paid',
      paid_at = p_payment_date,
      updated_at = now()
  WHERE id = v_invoice.id
    AND user_id = v_user_id;

  RETURN v_result;
END;
$function$
;
REVOKE ALL ON FUNCTION public.record_customer_invoice_payment_atomic_core_kan153_3e(uuid,date,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.record_customer_invoice_payment_atomic(p_invoice_id uuid, p_payment_date date, p_idempotency_key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $wrapper$
DECLARE v_user uuid:=auth.uid(); v_key uuid; v_request jsonb; v_result jsonb;
 v_saved public.standard_booking_idempotency%ROWTYPE;
BEGIN
 PERFORM public.lock_accounting_year_boundary(v_user,false);
 IF v_user IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 v_key:=p_idempotency_key;
 IF v_key IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas. Läs in fakturaformuläret igen.' USING ERRCODE='22023'; END IF;
 v_request:=jsonb_build_object('action','record_customer_invoice_payment_atomic','p_invoice_id',p_invoice_id,'p_payment_date',p_payment_date,'p_idempotency_key',p_idempotency_key);
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||v_user::text||':'||v_key::text,0));
 SELECT * INTO v_saved FROM public.standard_booking_idempotency WHERE user_id=v_user AND idempotency_key=v_key;
 IF FOUND THEN
  IF v_saved.booking_kind<>'customer_invoice' OR v_saved.request_payload IS DISTINCT FROM v_request THEN
   RAISE EXCEPTION 'Försöksnyckeln hör till ett annat fakturaunderlag eller en annan åtgärd.' USING ERRCODE='23505'; END IF;
  RETURN v_saved.result || jsonb_build_object('idempotent_replay',true);
 END IF;
 -- Old booking receipts cannot prove the original action/complete request. Never rebook or guess.
 IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
  RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Ingen ny bokning skickas.' USING ERRCODE='23514'; END IF;
 BEGIN
  v_result:=public.record_customer_invoice_payment_atomic_core_kan153_3e(p_invoice_id,p_payment_date,p_idempotency_key);
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008'
  OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' THEN
  -- The complete core subtransaction has rolled back; the key lock remains held.
  IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
   RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Inget avslag är bekräftat.' USING ERRCODE='P0001'; END IF;
  v_result:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'message',SQLERRM);
 END;
 v_result:=v_result || jsonb_build_object('attempt_user',v_user,'attempt_key',v_key,'attempt_request',v_request);
 INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result)
 VALUES(v_user,v_key,'customer_invoice',v_request,v_result);
 RETURN v_result;
END $wrapper$;
REVOKE ALL ON FUNCTION public.record_customer_invoice_payment_atomic(uuid,date,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.record_customer_invoice_payment_atomic(uuid,date,uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.settle_customer_invoice_receivable_atomic_core_kan153_3e(p_invoice_id uuid, p_payment_date date, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_invoice public.customer_invoices%ROWTYPE;
  v_existing jsonb;
  v_receivable public.customer_invoice_bookings%ROWTYPE;
  v_result jsonb;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE = '28000';
  END IF;
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency-nyckel saknas.' USING ERRCODE = '22023';
  END IF;

  -- Replay belongs to the locked exact-request wrapper.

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

  IF v_invoice.payment_status <> 'unpaid' THEN
    RAISE EXCEPTION 'Kundfakturan är inte obetald.'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
    INTO v_receivable
  FROM public.customer_invoice_bookings
  WHERE invoice_id = v_invoice.id
    AND user_id = v_user_id
    AND booking_kind = 'year_end_receivable'
  ORDER BY booking_date DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kundfakturan är inte bokförd som kundfordran. Använd vanlig betalningsbokning om betalningen sker samma år.'
      USING ERRCODE = '23514';
  END IF;

  IF p_payment_date <= v_receivable.booking_date THEN
    RAISE EXCEPTION 'Betalningsdatumet måste ligga efter bokslutsbokningen.'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = extract(year from p_payment_date)::int
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from p_payment_date)::int
      USING ERRCODE = '23514';
  END IF;

  v_result := public.insert_customer_invoice_transaction(
    v_user_id,
    v_invoice,
    'receivable_settlement',
    p_payment_date,
    extract(year from p_payment_date)::int,
    p_idempotency_key,
    'Betalning av bokslutsförd kundfordran: ' || v_invoice.invoice_number || ' - ' || v_invoice.customer_name,
    jsonb_build_array(
      jsonb_build_object(
        'account_number', '1930',
        'debit', v_invoice.gross_amount,
        'credit', 0,
        'description', 'Betalning kundfordran ' || v_invoice.invoice_number
      ),
      jsonb_build_object(
        'account_number', '1510',
        'debit', 0,
        'credit', v_invoice.gross_amount,
        'description', 'Reglerad kundfordran ' || v_invoice.invoice_number
      )
    )
  );

  UPDATE public.customer_invoices
  SET payment_status = 'paid',
      paid_at = p_payment_date,
      updated_at = now()
  WHERE id = v_invoice.id
    AND user_id = v_user_id;

  RETURN v_result;
END;
$function$
;
REVOKE ALL ON FUNCTION public.settle_customer_invoice_receivable_atomic_core_kan153_3e(uuid,date,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.settle_customer_invoice_receivable_atomic(p_invoice_id uuid, p_payment_date date, p_idempotency_key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $wrapper$
DECLARE v_user uuid:=auth.uid(); v_key uuid; v_request jsonb; v_result jsonb;
 v_saved public.standard_booking_idempotency%ROWTYPE;
BEGIN
 PERFORM public.lock_accounting_year_boundary(v_user,false);
 IF v_user IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 v_key:=p_idempotency_key;
 IF v_key IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas. Läs in fakturaformuläret igen.' USING ERRCODE='22023'; END IF;
 v_request:=jsonb_build_object('action','settle_customer_invoice_receivable_atomic','p_invoice_id',p_invoice_id,'p_payment_date',p_payment_date,'p_idempotency_key',p_idempotency_key);
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||v_user::text||':'||v_key::text,0));
 SELECT * INTO v_saved FROM public.standard_booking_idempotency WHERE user_id=v_user AND idempotency_key=v_key;
 IF FOUND THEN
  IF v_saved.booking_kind<>'customer_invoice' OR v_saved.request_payload IS DISTINCT FROM v_request THEN
   RAISE EXCEPTION 'Försöksnyckeln hör till ett annat fakturaunderlag eller en annan åtgärd.' USING ERRCODE='23505'; END IF;
  RETURN v_saved.result || jsonb_build_object('idempotent_replay',true);
 END IF;
 -- Old booking receipts cannot prove the original action/complete request. Never rebook or guess.
 IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
  RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Ingen ny bokning skickas.' USING ERRCODE='23514'; END IF;
 BEGIN
  v_result:=public.settle_customer_invoice_receivable_atomic_core_kan153_3e(p_invoice_id,p_payment_date,p_idempotency_key);
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008'
  OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' THEN
  -- The complete core subtransaction has rolled back; the key lock remains held.
  IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
   RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Inget avslag är bekräftat.' USING ERRCODE='P0001'; END IF;
  v_result:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'message',SQLERRM);
 END;
 v_result:=v_result || jsonb_build_object('attempt_user',v_user,'attempt_key',v_key,'attempt_request',v_request);
 INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result)
 VALUES(v_user,v_key,'customer_invoice',v_request,v_result);
 RETURN v_result;
END $wrapper$;
REVOKE ALL ON FUNCTION public.settle_customer_invoice_receivable_atomic(uuid,date,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.settle_customer_invoice_receivable_atomic(uuid,date,uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.undo_customer_invoice_payment_atomic_core_kan153_3e(p_invoice_id uuid, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_invoice public.customer_invoices%ROWTYPE;
  v_existing jsonb;
  v_historical_payment public.customer_invoice_bookings%ROWTYPE;
  v_payment public.customer_invoice_bookings%ROWTYPE;
  v_original_tx public.transactions%ROWTYPE;
  v_reversal_kind text;
  v_reversal_date date;
  v_original_ver_nr integer;
  v_reversal_ver_nr integer;
  v_reversal_tx_id uuid;
  v_reversal_booking_id uuid;
  v_entry_count integer;
  v_distinct_ver_count integer;
  v_vat_relevant boolean := false;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE = '28000';
  END IF;
  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency-nyckel saknas.' USING ERRCODE = '22023';
  END IF;

  -- Replay belongs to the locked exact-request wrapper.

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

  IF v_invoice.payment_status <> 'paid' THEN
    RAISE EXCEPTION 'Endast en betald kundfaktura kan ångra betalning.'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
    INTO v_historical_payment
  FROM public.customer_invoice_bookings cib
  WHERE cib.user_id = v_user_id
    AND cib.invoice_id = v_invoice.id
    AND cib.booking_kind = 'historical_payment_same_year'
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION 'Historiskt inlyft kundfakturabetalning kan inte ångras med den vanliga KAN-46-åtgärden.'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
    INTO v_payment
  FROM public.customer_invoice_bookings cib
  WHERE cib.user_id = v_user_id
    AND cib.invoice_id = v_invoice.id
    AND cib.booking_kind IN ('payment_same_year', 'receivable_settlement')
    AND NOT EXISTS (
      SELECT 1
      FROM public.customer_invoice_bookings reversal
      WHERE reversal.user_id = cib.user_id
        AND reversal.invoice_id = cib.invoice_id
        AND reversal.reverses_booking_id = cib.id
    )
  ORDER BY cib.booking_date DESC, cib.created_at DESC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Det finns ingen registrerad betalning att ångra, eller betalningen är redan ångrad.'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
    INTO v_original_tx
  FROM public.transactions
  WHERE id = v_payment.transaction_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Betalningens verifikation saknas.'
      USING ERRCODE = '23503';
  END IF;

  v_reversal_date := greatest(current_date, v_payment.booking_date);

  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year IN (
        extract(year from v_payment.booking_date)::int,
        extract(year from v_reversal_date)::int
      )
  ) THEN
    RAISE EXCEPTION 'Betalningen ligger i ett låst räkenskapsår och kan inte ångras automatiskt.'
      USING ERRCODE = '23514';
  END IF;

  SELECT EXISTS (
    SELECT 1
    FROM public.journal_entries je
    WHERE je.user_id = v_user_id
      AND je.transaction_id = v_payment.transaction_id
      AND public.vat_concurrency_account(je.account_number)
  )
  INTO v_vat_relevant;

  IF v_vat_relevant THEN
    PERFORM public.lock_vat_months(
      v_user_id,
      ARRAY[v_payment.booking_date, v_reversal_date]::date[]
    );

    IF EXISTS (
      SELECT 1
      FROM public.vat_periods vp
      WHERE vp.user_id = v_user_id
        AND vp.source = 'sololedger'
        AND vp.status IN ('closed', 'declared')
        AND (
          v_payment.booking_date BETWEEN vp.period_start AND vp.period_end
          OR v_reversal_date BETWEEN vp.period_start AND vp.period_end
        )
    ) THEN
      RAISE EXCEPTION 'Momsperioden för betalningen eller korrigeringen är redan stängd eller deklarerad. Betalningen kan inte ångras automatiskt.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  SELECT
    count(*),
    count(DISTINCT ver_nr),
    min(ver_nr)
    INTO v_entry_count, v_distinct_ver_count, v_original_ver_nr
  FROM public.journal_entries
  WHERE transaction_id = v_payment.transaction_id
    AND user_id = v_user_id;

  IF v_entry_count = 0 OR v_original_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte hämta betalningens journalposter.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_distinct_ver_count <> 1 THEN
    RAISE EXCEPTION 'Betalningen har inkonsekventa verifikationsnummer och kan inte ångras.'
      USING ERRCODE = '23514';
  END IF;

  SELECT public.get_next_ver_nr(v_user_id) INTO v_reversal_ver_nr;
  IF v_reversal_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte generera verifikationsnummer.';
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
    source,
    is_correction,
    corrects_ver_nr
  ) VALUES (
    v_user_id,
    v_reversal_date,
    'Ångrad betalning kundfaktura ' || v_invoice.invoice_number,
    v_invoice.gross_amount,
    'customer_invoice',
    coalesce(v_invoice.vat_rate, 0),
    v_invoice.attachment_url,
    true,
    'customer_invoice',
    true,
    v_original_ver_nr
  )
  RETURNING id INTO v_reversal_tx_id;

  INSERT INTO public.journal_entries (
    transaction_id,
    ver_nr,
    account_number,
    debit,
    credit,
    description,
    date,
    user_id
  )
  SELECT
    v_reversal_tx_id,
    v_reversal_ver_nr,
    je.account_number,
    je.credit,
    je.debit,
    'Ångrad betalning kundfaktura ' || v_invoice.invoice_number || ': ' || coalesce(je.description, ''),
    v_reversal_date,
    v_user_id
  FROM public.journal_entries je
  WHERE je.transaction_id = v_payment.transaction_id
    AND je.user_id = v_user_id;

  v_reversal_kind := CASE v_payment.booking_kind
    WHEN 'payment_same_year' THEN 'payment_same_year_reversal'
    ELSE 'receivable_settlement_reversal'
  END;

  INSERT INTO public.customer_invoice_bookings (
    user_id,
    invoice_id,
    transaction_id,
    booking_kind,
    booking_date,
    fiscal_year,
    gross_amount,
    net_amount,
    vat_amount,
    idempotency_key,
    reverses_booking_id
  ) VALUES (
    v_user_id,
    v_invoice.id,
    v_reversal_tx_id,
    v_reversal_kind,
    v_reversal_date,
    extract(year from v_reversal_date)::int,
    v_invoice.gross_amount,
    v_invoice.net_amount,
    v_invoice.vat_amount,
    p_idempotency_key,
    v_payment.id
  )
  RETURNING id INTO v_reversal_booking_id;

  UPDATE public.customer_invoices
  SET payment_status = 'unpaid',
      paid_at = NULL,
      updated_at = now()
  WHERE id = v_invoice.id
    AND user_id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'idempotent_replay', false,
    'invoice_id', v_invoice.id,
    'booking_id', v_reversal_booking_id,
    'transaction_id', v_reversal_tx_id,
    'ver_nr', v_reversal_ver_nr,
    'booking_kind', v_reversal_kind,
    'payment_status', 'unpaid'
  );
END;
$function$
;
REVOKE ALL ON FUNCTION public.undo_customer_invoice_payment_atomic_core_kan153_3e(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.undo_customer_invoice_payment_atomic(p_invoice_id uuid, p_idempotency_key uuid) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $wrapper$
DECLARE v_user uuid:=auth.uid(); v_key uuid; v_request jsonb; v_result jsonb;
 v_saved public.standard_booking_idempotency%ROWTYPE;
BEGIN
 PERFORM public.lock_accounting_year_boundary(v_user,false);
 IF v_user IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 v_key:=p_idempotency_key;
 IF v_key IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas. Läs in fakturaformuläret igen.' USING ERRCODE='22023'; END IF;
 v_request:=jsonb_build_object('action','undo_customer_invoice_payment_atomic','p_invoice_id',p_invoice_id,'p_idempotency_key',p_idempotency_key);
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||v_user::text||':'||v_key::text,0));
 SELECT * INTO v_saved FROM public.standard_booking_idempotency WHERE user_id=v_user AND idempotency_key=v_key;
 IF FOUND THEN
  IF v_saved.booking_kind<>'customer_invoice' OR v_saved.request_payload IS DISTINCT FROM v_request THEN
   RAISE EXCEPTION 'Försöksnyckeln hör till ett annat fakturaunderlag eller en annan åtgärd.' USING ERRCODE='23505'; END IF;
  RETURN v_saved.result || jsonb_build_object('idempotent_replay',true);
 END IF;
 -- Old booking receipts cannot prove the original action/complete request. Never rebook or guess.
 IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
  RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Ingen ny bokning skickas.' USING ERRCODE='23514'; END IF;
 BEGIN
  v_result:=public.undo_customer_invoice_payment_atomic_core_kan153_3e(p_invoice_id,p_idempotency_key);
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008'
  OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' THEN
  -- The complete core subtransaction has rolled back; the key lock remains held.
  IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
   RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Inget avslag är bekräftat.' USING ERRCODE='P0001'; END IF;
  v_result:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'message',SQLERRM);
 END;
 v_result:=v_result || jsonb_build_object('attempt_user',v_user,'attempt_key',v_key,'attempt_request',v_request);
 INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result)
 VALUES(v_user,v_key,'customer_invoice',v_request,v_result);
 RETURN v_result;
END $wrapper$;
REVOKE ALL ON FUNCTION public.undo_customer_invoice_payment_atomic(uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.undo_customer_invoice_payment_atomic(uuid,uuid) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.update_customer_invoice_unbooked_atomic_core_kan153_3e(p_invoice_id uuid, p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_invoice public.customer_invoices%ROWTYPE;
  v_invoice_number text;
  v_customer_name text;
  v_invoice_date date;
  v_service_date date;
  v_due_date date;
  v_gross_amount numeric;
  v_vat_treatment text;
  v_vat_rate numeric;
  v_net_amount numeric;
  v_vat_amount numeric;
  v_attachment_url text;
  v_target_year integer;
  v_vat_policy jsonb;
  v_vat_relevant_changed boolean;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE = '28000';
  END IF;

  IF p_invoice_id IS NULL THEN
    RAISE EXCEPTION 'Kundfaktura saknas.' USING ERRCODE = '22023';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Ogiltig fakturadata.' USING ERRCODE = '22023';
  END IF;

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

  IF v_invoice.payment_status <> 'unpaid' THEN
    RAISE EXCEPTION 'Endast obetalda fakturor kan redigeras direkt.'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.customer_invoice_bookings cib
    WHERE cib.user_id = v_user_id
      AND cib.invoice_id = v_invoice.id
  ) THEN
    RAISE EXCEPTION 'Fakturan är redan bokförd. Uppgifter som påverkar bokföringen kan inte ändras direkt.'
      USING ERRCODE = '23514';
  END IF;

  v_invoice_number := btrim(coalesce(p_payload->>'invoice_number', v_invoice.invoice_number));
  v_customer_name := btrim(coalesce(p_payload->>'customer_name', v_invoice.customer_name));
  v_vat_treatment := coalesce(nullif(p_payload->>'vat_treatment', ''), v_invoice.vat_treatment);
  v_attachment_url := nullif(coalesce(p_payload->>'attachment_url', v_invoice.attachment_url), '');

  IF v_invoice_number = '' THEN
    RAISE EXCEPTION 'Fakturanummer saknas.' USING ERRCODE = '22023';
  END IF;

  IF v_customer_name = '' THEN
    RAISE EXCEPTION 'Kundnamn saknas.' USING ERRCODE = '22023';
  END IF;

  IF v_attachment_url IS NULL THEN
    RAISE EXCEPTION 'Fakturaunderlag krävs för kundfaktura.'
      USING ERRCODE = '22023';
  END IF;

  IF v_vat_treatment NOT IN ('taxable', 'exempt', 'unknown') THEN
    RAISE EXCEPTION 'Ogiltig momsstatus för kundfaktura.'
      USING ERRCODE = '22023';
  END IF;

  v_invoice_date := coalesce((p_payload->>'invoice_date')::date, v_invoice.invoice_date);
  v_service_date := coalesce((p_payload->>'service_date')::date, v_invoice.service_date);
  v_due_date := coalesce((p_payload->>'due_date')::date, v_invoice.due_date);
  v_gross_amount := round(coalesce((p_payload->>'gross_amount')::numeric, v_invoice.gross_amount), 2);

  IF v_gross_amount <= 0 THEN
    RAISE EXCEPTION 'Fakturabeloppet måste vara större än 0.'
      USING ERRCODE = '22023';
  END IF;


  IF EXISTS (
    SELECT 1 FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = public.customer_invoice_year_end_fiscal_year(v_invoice.invoice_date, v_invoice.service_date)
  ) THEN
    RAISE EXCEPTION 'Kundfakturans ursprungliga räkenskapsår är låst för ändringar.' USING ERRCODE = '23514';
  END IF;

  v_target_year := public.customer_invoice_year_end_fiscal_year(v_invoice_date, v_service_date);
  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = v_target_year
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      v_target_year
      USING ERRCODE = '23514';
  END IF;

  IF v_vat_treatment = 'unknown' THEN
    v_vat_rate := NULL;
    v_net_amount := NULL;
    v_vat_amount := NULL;
  ELSIF v_vat_treatment = 'exempt' THEN
    v_vat_rate := 0;
    v_net_amount := v_gross_amount;
    v_vat_amount := 0;
  ELSE
    v_vat_rate := coalesce((p_payload->>'vat_rate')::numeric, v_invoice.vat_rate);
    IF v_vat_rate NOT IN (6, 12, 25) THEN
      RAISE EXCEPTION 'Momspliktig kundfaktura kräver momssats 6, 12 eller 25 procent.'
        USING ERRCODE = '22023';
    END IF;
    v_vat_amount := round((v_gross_amount - (v_gross_amount / (1 + v_vat_rate / 100)))::numeric, 2);
    v_net_amount := round((v_gross_amount - v_vat_amount)::numeric, 2);
  END IF;

  v_vat_relevant_changed :=
    v_vat_treatment IS DISTINCT FROM v_invoice.vat_treatment
    OR v_vat_rate IS DISTINCT FROM v_invoice.vat_rate
    OR v_gross_amount IS DISTINCT FROM v_invoice.gross_amount
    OR v_invoice_date IS DISTINCT FROM v_invoice.invoice_date
    OR v_service_date IS DISTINCT FROM v_invoice.service_date
    OR v_attachment_url IS DISTINCT FROM v_invoice.attachment_url;

  IF v_vat_relevant_changed THEN
    v_vat_policy := public.validate_customer_invoice_vat_policy_snapshot(
      v_user_id,
      v_vat_treatment
    );
  END IF;

  UPDATE public.customer_invoices
  SET invoice_number = v_invoice_number,
      customer_name = v_customer_name,
      invoice_date = v_invoice_date,
      service_date = v_service_date,
      due_date = v_due_date,
      gross_amount = v_gross_amount,
      net_amount = v_net_amount,
      vat_amount = v_vat_amount,
      vat_rate = v_vat_rate,
      vat_treatment = v_vat_treatment,
      attachment_url = v_attachment_url,
      vat_policy_snapshot_status = CASE
        WHEN v_vat_relevant_changed THEN v_vat_policy->>'snapshot_status'
        ELSE vat_policy_snapshot_status
      END,
      vat_policy_vat_status = CASE
        WHEN v_vat_relevant_changed THEN v_vat_policy->>'vat_status'
        ELSE vat_policy_vat_status
      END,
      vat_policy_domestic_sales_vat_treatment = CASE
        WHEN v_vat_relevant_changed THEN v_vat_policy->>'domestic_sales_vat_treatment'
        ELSE vat_policy_domestic_sales_vat_treatment
      END,
      vat_policy_captured_at = CASE
        WHEN v_vat_relevant_changed THEN (v_vat_policy->>'captured_at')::timestamptz
        ELSE vat_policy_captured_at
      END,
      vat_policy_source = CASE
        WHEN v_vat_relevant_changed THEN 'vat_edit'
        ELSE vat_policy_source
      END,
      updated_at = now()
  WHERE id = v_invoice.id
    AND user_id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'invoice_id', v_invoice.id,
    'payment_status', 'unpaid'
  );
END;
$function$
;
REVOKE ALL ON FUNCTION public.update_customer_invoice_unbooked_atomic_core_kan153_3e(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.update_customer_invoice_unbooked_atomic(p_invoice_id uuid, p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $wrapper$
DECLARE v_user uuid:=auth.uid(); v_key uuid; v_request jsonb; v_result jsonb;
 v_saved public.standard_booking_idempotency%ROWTYPE;
BEGIN
 PERFORM public.lock_accounting_year_boundary(v_user,false);
 IF v_user IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 v_key:=(p_payload->>'idempotency_key')::uuid;
 IF v_key IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas. Läs in fakturaformuläret igen.' USING ERRCODE='22023'; END IF;
 v_request:=jsonb_build_object('action','update_customer_invoice_unbooked_atomic','p_invoice_id',p_invoice_id,'p_payload',p_payload);
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||v_user::text||':'||v_key::text,0));
 SELECT * INTO v_saved FROM public.standard_booking_idempotency WHERE user_id=v_user AND idempotency_key=v_key;
 IF FOUND THEN
  IF v_saved.booking_kind<>'customer_invoice' OR v_saved.request_payload IS DISTINCT FROM v_request THEN
   RAISE EXCEPTION 'Försöksnyckeln hör till ett annat fakturaunderlag eller en annan åtgärd.' USING ERRCODE='23505'; END IF;
  RETURN v_saved.result || jsonb_build_object('idempotent_replay',true);
 END IF;
 -- Old booking receipts cannot prove the original action/complete request. Never rebook or guess.
 IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
  RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Ingen ny bokning skickas.' USING ERRCODE='23514'; END IF;
 BEGIN
  v_result:=public.update_customer_invoice_unbooked_atomic_core_kan153_3e(p_invoice_id,p_payload);
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008'
  OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' THEN
  -- The complete core subtransaction has rolled back; the key lock remains held.
  IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
   RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Inget avslag är bekräftat.' USING ERRCODE='P0001'; END IF;
  v_result:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'message',SQLERRM);
 END;
 v_result:=v_result || jsonb_build_object('attempt_user',v_user,'attempt_key',v_key,'attempt_request',v_request);
 INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result)
 VALUES(v_user,v_key,'customer_invoice',v_request,v_result);
 RETURN v_result;
END $wrapper$;
REVOKE ALL ON FUNCTION public.update_customer_invoice_unbooked_atomic(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.update_customer_invoice_unbooked_atomic(uuid,jsonb) TO authenticated,service_role;

-- Private lookup; callers must hold the original purchase key lock in the correct lock order.
CREATE OR REPLACE FUNCTION public.purchase_closed_receipt_kan153(p_kind text,p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $lookup$
DECLARE s public.standard_booking_idempotency%ROWTYPE;
BEGIN
 SELECT * INTO s FROM public.standard_booking_idempotency
 WHERE user_id=auth.uid() AND idempotency_key=(p_payload->>'idempotency_key')::uuid;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF s.booking_kind<>p_kind||'_closed' OR s.request_payload IS DISTINCT FROM p_payload THEN
  RAISE EXCEPTION 'Försöksnyckeln hör till ett annat underlag.' USING ERRCODE='23505'; END IF;
 RETURN s.result;
END $lookup$;
REVOKE ALL ON FUNCTION public.purchase_closed_receipt_kan153(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;


CREATE OR REPLACE FUNCTION public.book_vat_v2_eu_service_reverse_charge_atomic(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_closed jsonb;
  v_user_id uuid := auth.uid();
  v_idempotency_key uuid;
  v_deduction_entitlement text;
  v_existing_idempotency boolean := false;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RAISE EXCEPTION 'Ogiltig VAT V2-payload.'
      USING ERRCODE = '22023';
  END IF;

  IF nullif(p_payload->>'idempotency_key', '') IS NULL THEN
    RAISE EXCEPTION 'Idempotency-nyckel saknas.'
      USING ERRCODE = '22023';
  END IF;

  BEGIN
    v_idempotency_key := (p_payload->>'idempotency_key')::uuid;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Ogiltig idempotency-nyckel.'
      USING ERRCODE = '22023';
  END;

  PERFORM pg_advisory_xact_lock(
    hashtextextended(
      'sololedger:vat_v2_booking_idem:'
      || v_user_id::text
      || ':'
      || v_idempotency_key::text,
      0
    )
  );

  v_closed:=public.purchase_closed_receipt_kan153('foreign',p_payload);
  IF v_closed IS NOT NULL THEN RETURN v_closed; END IF;
  SELECT EXISTS (
    SELECT 1
    FROM public.vat_v2_booking_idempotency i
    WHERE i.user_id = v_user_id
      AND i.idempotency_key = v_idempotency_key
  ) INTO v_existing_idempotency;

  IF NOT v_existing_idempotency THEN
    v_deduction_entitlement := coalesce(p_payload->>'deduction_entitlement', '');

    IF v_deduction_entitlement = 'full' THEN
      PERFORM public.assert_full_input_vat_deduction_allowed(
        v_user_id,
        'full',
        'utlandsinköp'
      );
    END IF;
  END IF;

  RETURN public.book_vat_v2_eu_service_reverse_charge_atomic_unchecked_kan55(
    p_payload
  );
END;
$function$
;
REVOKE ALL ON FUNCTION public.book_vat_v2_eu_service_reverse_charge_atomic(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.book_vat_v2_eu_service_reverse_charge_atomic(jsonb) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.book_fixed_asset_acquisition_atomic(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_closed jsonb;
  v_user_id uuid := auth.uid();
  v_idempotency_key uuid;
  v_has_existing_idempotency boolean := false;
  v_vat_deduction_entitlement text;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Inventarieunderlaget är ogiltigt.'
      USING ERRCODE = '22023';
  END IF;

  IF nullif(p_payload->>'idempotency_key', '') IS NULL THEN
    RAISE EXCEPTION 'Idempotency-nyckel saknas för inventarieköpet.'
      USING ERRCODE = '22023';
  END IF;

  BEGIN
    v_idempotency_key := (p_payload->>'idempotency_key')::uuid;
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Ogiltig idempotency-nyckel för inventarieköpet.'
      USING ERRCODE = '22023';
  END;

  PERFORM public.lock_inventory_boundary();
  PERFORM pg_advisory_xact_lock(hashtext(v_user_id::text),hashtext(v_idempotency_key::text));
  v_closed:=public.purchase_closed_receipt_kan153('asset',p_payload);
  IF v_closed IS NOT NULL THEN RETURN v_closed; END IF;
  SELECT EXISTS (
    SELECT 1
    FROM public.fixed_asset_acquisition_idempotency i
    WHERE i.user_id = v_user_id
      AND i.idempotency_key = v_idempotency_key
  ) INTO v_has_existing_idempotency;

  IF NOT v_has_existing_idempotency THEN
    v_vat_deduction_entitlement := btrim(coalesce(p_payload->>'vat_deduction_entitlement', ''));
    PERFORM public.assert_fixed_asset_vat_deduction_allowed(
      v_user_id,
      v_vat_deduction_entitlement
    );
  END IF;

  PERFORM public.lock_inventory_boundary();
  RETURN public.book_fixed_asset_acquisition_atomic_unchecked_kan54(p_payload);
END;
$function$
;
REVOKE ALL ON FUNCTION public.book_fixed_asset_acquisition_atomic(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.book_fixed_asset_acquisition_atomic(jsonb) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.close_purchase_attempt_kan153(p_kind text,p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $close$
DECLARE u uuid:=auth.uid(); k uuid; r jsonb;
BEGIN
 PERFORM public.lock_accounting_year_boundary(u,false);
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_kind NOT IN ('foreign','asset') OR p_kind IS NULL OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'Ogiltigt köpförsök.' USING ERRCODE='22023'; END IF;
 k:=(p_payload->>'idempotency_key')::uuid;
 IF k IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas.' USING ERRCODE='22023'; END IF;
 IF p_kind='asset' THEN
  PERFORM public.lock_inventory_boundary();
  PERFORM pg_advisory_xact_lock(hashtext(u::text),hashtext(k::text));
 ELSE
  PERFORM pg_advisory_xact_lock(hashtextextended('sololedger:vat_v2_booking_idem:'||u::text||':'||k::text,0));
 END IF;
 r:=public.purchase_closed_receipt_kan153(p_kind,p_payload);
 IF r IS NOT NULL THEN RETURN r; END IF;
 -- An existing native receipt wins. Its original request comparison is reused, never bypassed.
 IF p_kind='asset' AND EXISTS(SELECT 1 FROM public.fixed_asset_acquisition_idempotency WHERE user_id=u AND idempotency_key=k) THEN
  RETURN public.book_fixed_asset_acquisition_atomic(p_payload);
 ELSIF p_kind='foreign' AND EXISTS(SELECT 1 FROM public.vat_v2_booking_idempotency WHERE user_id=u AND idempotency_key=k) THEN
  RETURN public.book_vat_v2_eu_service_reverse_charge_atomic(p_payload);
 END IF;
 r:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,
  'attempt_user',u,'attempt_key',k,'attempt_kind',p_kind,'attempt_request',p_payload,
  'message','Köpet bokfördes inte. Det sparade försöket är avslutat.');
 INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result)
 VALUES(u,k,p_kind||'_closed',p_payload,r);
 RETURN r;
END $close$;
REVOKE ALL ON FUNCTION public.close_purchase_attempt_kan153(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.close_purchase_attempt_kan153(text,jsonb) TO authenticated,service_role;

-- Also guard older in-flight economic cores at their atomic receipt INSERT.
-- Their journal writes roll back if a newer closed/result receipt already won.
CREATE OR REPLACE FUNCTION public.guard_attempt_receipt_kan153() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $guard$
BEGIN
 IF TG_TABLE_NAME='customer_invoice_bookings' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||NEW.user_id::text||':'||NEW.idempotency_key::text,0));
 ELSIF TG_TABLE_NAME='fixed_asset_acquisition_idempotency' THEN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text),hashtext(NEW.idempotency_key::text));
 ELSE
  PERFORM pg_advisory_xact_lock(hashtextextended('sololedger:vat_v2_booking_idem:'||NEW.user_id::text||':'||NEW.idempotency_key::text,0));
 END IF;
 IF EXISTS(SELECT 1 FROM public.standard_booking_idempotency s WHERE s.user_id=NEW.user_id AND s.idempotency_key=NEW.idempotency_key) THEN
  RAISE EXCEPTION 'Försöket har redan ett serverkvitto. Återuppta samma sparade försök.' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $guard$;
REVOKE ALL ON FUNCTION public.guard_attempt_receipt_kan153() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE TRIGGER guard_attempt_receipt_kan153 BEFORE INSERT ON public.customer_invoice_bookings
 FOR EACH ROW EXECUTE FUNCTION public.guard_attempt_receipt_kan153();
CREATE OR REPLACE TRIGGER guard_attempt_receipt_kan153 BEFORE INSERT ON public.fixed_asset_acquisition_idempotency
 FOR EACH ROW EXECUTE FUNCTION public.guard_attempt_receipt_kan153();
CREATE OR REPLACE TRIGGER guard_attempt_receipt_kan153 BEFORE INSERT ON public.vat_v2_booking_idempotency
 FOR EACH ROW EXECUTE FUNCTION public.guard_attempt_receipt_kan153();

CREATE OR REPLACE FUNCTION public.get_kan153_attempt_protocol() RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ SELECT 'kan153-3e-v1'::text $$;
REVOKE ALL ON FUNCTION public.get_kan153_attempt_protocol() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_kan153_attempt_protocol() TO authenticated,service_role;
COMMIT;
