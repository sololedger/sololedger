-- KAN-161: stop unsupported invoice year transitions; protect final VAT close.
-- No historical data updates, new tables, grants or report arithmetic.
DO $pre$ BEGIN IF md5(pg_get_functiondef('customer_invoice_action_facts_3_v1(uuid,date)'::regprocedure)) <> '1ce66b87fb3c3ee5c3548068d76a0535' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: customer_invoice_action_facts_3_v1'; END IF; END $pre$;
CREATE OR REPLACE FUNCTION public.customer_invoice_action_facts_3_v1(p_invoice_id uuid, p_payment_date date DEFAULT NULL::date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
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
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
   SELECT *
    INTO v_invoice
  FROM public.customer_invoices
  WHERE id = p_invoice_id
    AND user_id = v_user_id;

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
  LIMIT 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Det finns ingen registrerad betalning att ångra, eller betalningen är redan ångrad.'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
    INTO v_original_tx
  FROM public.transactions
  WHERE id = v_payment.transaction_id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Betalningens verifikation saknas.'
      USING ERRCODE = '23503';
  END IF;

  v_reversal_date := greatest(current_date, v_payment.booking_date);

  -- KAN-161 / 157-01: no automatic reversal into another fiscal year.
  IF extract(year from v_reversal_date) <> extract(year from v_payment.booking_date) THEN
    RAISE EXCEPTION 'Betalningen kan inte ångras automatiskt över ett årsskifte. Intäkt, moms och kundfordran behöver stämmas av och rättas tillsammans. Ingen bokföring har ändrats.' USING ERRCODE='23514';
  END IF;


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



 RETURN jsonb_build_object('invoice',to_jsonb(v_invoice),'date',v_reversal_date,'rows',public.customer_invoice_reversal_rows_v1(v_invoice,v_payment.transaction_id),'original_ver_nr',v_original_ver_nr,'original_booking',to_jsonb(v_payment));
 END $function$
;
DO $pre$ BEGIN IF md5(pg_get_functiondef('undo_customer_invoice_payment_atomic_core_kan153_3e(uuid,uuid)'::regprocedure)) <> '62748a9dd5c903369db1e2b9e5064bc3' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: undo_customer_invoice_payment_atomic_core_kan153_3e'; END IF; END $pre$;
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

  -- KAN-161 / 157-01: no automatic reversal into another fiscal year.
  IF extract(year from v_reversal_date) <> extract(year from v_payment.booking_date) THEN
    RAISE EXCEPTION 'Betalningen kan inte ångras automatiskt över ett årsskifte. Intäkt, moms och kundfordran behöver stämmas av och rättas tillsammans. Ingen bokföring har ändrats.' USING ERRCODE='23514';
  END IF;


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
  SELECT v_reversal_tx_id,v_reversal_ver_nr,x.account_number,x.debit,x.credit,x.description,v_reversal_date,v_user_id
  FROM jsonb_to_recordset(public.customer_invoice_reversal_rows_v1(v_invoice,v_payment.transaction_id)) x(account_number text,debit numeric,credit numeric,description text);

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
DO $pre$ BEGIN IF md5(pg_get_functiondef('create_customer_invoice_atomic_core_kan153_3e(jsonb)'::regprocedure)) <> '6c790def12eafb5c4d555a3bf2ee0092' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: create_customer_invoice_atomic_core_kan153_3e'; END IF; END $pre$;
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
  v_vat_policy jsonb; v_plan jsonb;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false);
  PERFORM pg_advisory_xact_lock(hashtextextended('sololedger:invoice_vat_close:'||auth.uid()::text,0)); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE = '28000';
  END IF;

  v_plan:=public.customer_invoice_registration_plan_v1(p_payload);
  SELECT invoice_number,customer_name,invoice_date,service_date,due_date,gross_amount,net_amount,vat_amount,vat_rate,vat_treatment,attachment_url INTO v_invoice_number,v_customer_name,v_invoice_date,v_service_date,v_due_date,v_gross_amount,v_net_amount,v_vat_amount,v_vat_rate,v_vat_treatment,v_attachment_url FROM jsonb_populate_record(NULL::public.customer_invoices,v_plan);
  v_vat_policy:=v_plan->'vat_policy'||jsonb_build_object('captured_at',now());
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
DO $pre$ BEGIN IF md5(pg_get_functiondef('update_customer_invoice_unbooked_atomic_core_kan153_3e(uuid,jsonb)'::regprocedure)) <> '7bc7ddd7c5e0b25c9314f3309c27f3b5' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: update_customer_invoice_unbooked_atomic_core_kan153_3e'; END IF; END $pre$;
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
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false);
  PERFORM pg_advisory_xact_lock(hashtextextended('sololedger:invoice_vat_close:'||auth.uid()::text,0)); -- KAN-75: first lock domain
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


  -- New facts must not appear behind an already closed final VAT period.
  IF EXISTS(SELECT 1 FROM public.vat_periods vp WHERE vp.user_id=v_user_id
    AND vp.source='sololedger' AND vp.status IN ('closed','declared')
    AND vp.period_end IN (make_date(extract(year from v_invoice_date)::integer,12,31),make_date(extract(year from v_invoice.invoice_date)::integer,12,31))) THEN
    RAISE EXCEPTION 'Årets sista momsperiod är redan stängd eller deklarerad. Kundfakturan kräver separat avstämning och eventuell historisk rättelse. Ingen bokföring har ändrats.' USING ERRCODE='23514';
  END IF;

IF extract(year from v_invoice_date) <> extract(year from v_service_date) THEN RAISE EXCEPTION 'Kundfaktura med fakturadatum och tjänstedatum i olika år stöds inte. Förskott för arbete som inte har påbörjats kan kräva skuld i stället för intäkt. Hantera fakturan med redovisningshjälp; ändra inte datumen för att komma förbi spärren.' USING ERRCODE='23514'; END IF;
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
DO $pre$ BEGIN IF md5(pg_get_functiondef('confirm_vat_action_review(text,jsonb,uuid,integer,jsonb)'::regprocedure)) <> '7c4d3f2acfc0aee38c46bf708203f8d9' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: confirm_vat_action_review'; END IF; END $pre$;
CREATE OR REPLACE FUNCTION public.confirm_vat_action_review(p_action text, p_args jsonb, p_key uuid, p_review_version integer, p_expected_review jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE u uuid:=auth.uid();old public.standard_booking_idempotency;req jsonb;actual jsonb;r jsonb;p public.vat_periods;role_name text;account text;BEGIN
 PERFORM public.lock_accounting_year_boundary(u,false);
 IF p_action='close' THEN PERFORM pg_advisory_xact_lock(hashtextextended('sololedger:invoice_vat_close:'||auth.uid()::text,0)); END IF;
 PERFORM public.vat_review_locks_v1(p_action,p_args,p_key);
 req:=jsonb_build_object('action',p_action,'args',p_args,'review_version',p_review_version,'expected_review',p_expected_review);
 SELECT * INTO old FROM standard_booking_idempotency WHERE user_id=u AND idempotency_key=p_key;
 IF FOUND THEN IF old.booking_kind<>'vat_action_review' OR old.request_payload IS DISTINCT FROM req THEN RAISE EXCEPTION 'Försöksnyckeln hör till annat underlag.' USING ERRCODE='23505'; END IF;RETURN old.result||jsonb_build_object('idempotent_replay',true);END IF;
 IF (p_action='settle' AND EXISTS(SELECT 1 FROM tax_account_events WHERE user_id=u AND idempotency_key=p_key)) OR (p_action='move' AND EXISTS(SELECT 1 FROM tax_account_movements WHERE user_id=u AND idempotency_key=p_key)) THEN RAISE EXCEPTION 'Nyckeln har ett äldre kvitto. Kontrollera det äldre försöket utan ny bokföring.' USING ERRCODE='23514'; END IF;
 BEGIN
  IF p_review_version IS DISTINCT FROM 1 OR jsonb_typeof(p_expected_review) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Granskningsversionen stöds inte.' USING ERRCODE='22023'; END IF;
  IF p_action='move' THEN
   role_name:=CASE WHEN p_args->>'p_movement_kind' IN ('business_to_tax_account','tax_account_to_business') THEN 'business_payment_account' WHEN p_args->>'p_movement_kind'='owner_private_to_tax_account' THEN 'owner_private_payment' END;
   IF role_name IS NOT NULL THEN SELECT account_number INTO account FROM company_payment_account_roles WHERE user_id=u AND role=role_name FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'Betalningskontot kunde inte låsas. Granska igen.' USING ERRCODE='23514'; END IF;PERFORM 1 FROM accounts WHERE user_id=u AND (debit_account=account OR credit_account=account) ORDER BY id FOR SHARE;IF NOT FOUND THEN RAISE EXCEPTION 'Betalningskontot saknas i kontoplanen.' USING ERRCODE='23514'; END IF;END IF;
  END IF;
  SELECT * INTO p FROM vat_periods WHERE user_id=u AND id=(p_args->>'p_vat_period_id')::uuid FOR UPDATE;
  IF p_action='close' THEN
   PERFORM 1 FROM import_batches WHERE user_id=u AND id IN(SELECT t.import_batch_id FROM transactions t JOIN journal_entries j ON j.transaction_id=t.id AND j.user_id=u WHERE t.user_id=u AND j.date BETWEEN p.period_start AND p.period_end) ORDER BY id FOR SHARE;
   PERFORM 1 FROM transactions t WHERE t.user_id=u AND (t.id IN(SELECT transaction_id FROM journal_entries WHERE user_id=u AND date BETWEEN p.period_start AND p.period_end) OR t.import_batch_id IN(SELECT t2.import_batch_id FROM transactions t2 JOIN journal_entries j ON j.transaction_id=t2.id AND j.user_id=u WHERE t2.user_id=u AND j.date BETWEEN p.period_start AND p.period_end)) ORDER BY id FOR SHARE;
   PERFORM 1 FROM journal_entries e WHERE e.user_id=u AND (e.date BETWEEN p.period_start AND p.period_end OR e.transaction_id IN(SELECT t.id FROM transactions t WHERE t.user_id=u AND t.import_batch_id IN(SELECT t2.import_batch_id FROM transactions t2 JOIN journal_entries j ON j.transaction_id=t2.id AND j.user_id=u WHERE t2.user_id=u AND j.date BETWEEN p.period_start AND p.period_end))) ORDER BY id FOR SHARE;
  END IF;
  actual:=public.vat_review_plan_v1(p_action,p_args);
  IF actual-'information' IS DISTINCT FROM p_expected_review-'information' THEN RAISE EXCEPTION 'Momsunderlaget har ändrats. Uppdatera och granska igen.' USING ERRCODE='23514'; END IF;
  IF p_action='close' THEN r:=public.close_vat_period_atomic_core_kan153_5t((p_args->>'p_vat_period_id')::uuid);
  ELSIF p_action='settle' THEN r:=public.record_vat_settlement_atomic_core_kan153_5t((p_args->>'p_vat_period_id')::uuid,(p_args->>'p_event_date')::date,(p_args->>'p_amount')::numeric,p_key);
  ELSE r:=public.record_tax_account_movement_atomic_core_kan153_5t(p_args->>'p_movement_kind',(p_args->>'p_movement_date')::date,(p_args->>'p_amount')::numeric,(p_args->>'p_vat_period_id')::uuid,p_key);END IF;
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' OR SQLSTATE '42501' THEN r:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'message',SQLERRM,'error_code',SQLSTATE);
 END;
 r:=r||jsonb_build_object('review_contract','vat-action-review-v1','attempt_user',u,'attempt_key',p_key,'attempt_request',req);
 INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(u,p_key,'vat_action_review',req,r);RETURN r;END $function$
;
DO $pre$ BEGIN IF md5(pg_get_functiondef('close_vat_period_atomic(uuid)'::regprocedure)) <> 'e24dff8bda1ec8b027e2f5b5ef180fa2' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: close_vat_period_atomic'; END IF; END $pre$;
CREATE OR REPLACE FUNCTION public.close_vat_period_atomic(p_vat_period_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN PERFORM public.lock_accounting_year_boundary(auth.uid(),false); PERFORM pg_advisory_xact_lock(hashtextextended('sololedger:invoice_vat_close:'||auth.uid()::text,0)); RETURN public.close_vat_period_atomic_core_kan153_5t(p_vat_period_id);END $function$
;
DO $pre$ BEGIN IF md5(pg_get_functiondef('customer_invoice_registration_plan_v1(jsonb)'::regprocedure)) <> '23d2200479c6f17ad882b926503ea757' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: customer_invoice_registration_plan_v1'; END IF; END $pre$;
CREATE OR REPLACE FUNCTION public.customer_invoice_registration_plan_v1(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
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
 IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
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
  IF extract(year from v_invoice_date) <> extract(year from v_service_date) THEN RAISE EXCEPTION 'Kundfaktura med fakturadatum och tjänstedatum i olika år stöds inte. Förskott för arbete som inte har påbörjats kan kräva skuld i stället för intäkt. Hantera fakturan med redovisningshjälp; ändra inte datumen för att komma förbi spärren.' USING ERRCODE='23514'; END IF;

  -- New facts must not appear behind an already closed final VAT period.
  IF EXISTS(SELECT 1 FROM public.vat_periods vp WHERE vp.user_id=v_user_id
    AND vp.source='sololedger' AND vp.status IN ('closed','declared')
    AND vp.period_end=make_date(extract(year from v_invoice_date)::integer,12,31)) THEN
    RAISE EXCEPTION 'Årets sista momsperiod är redan stängd eller deklarerad. Kundfakturan kräver separat avstämning och eventuell historisk rättelse. Ingen bokföring har ändrats.' USING ERRCODE='23514';
  END IF;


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


 RETURN jsonb_build_object('invoice_number',v_invoice_number,'customer_name',v_customer_name,'customer_country','SE','currency','SEK','invoice_date',v_invoice_date,'service_date',v_service_date,'due_date',v_due_date,'gross_amount',v_gross_amount,'net_amount',v_net_amount,'vat_amount',v_vat_amount,'vat_rate',v_vat_rate,'vat_treatment',v_vat_treatment,'attachment_url',v_attachment_url,'vat_policy',v_vat_policy-'captured_at');
END $function$
;
DO $pre$ BEGIN IF md5(pg_get_functiondef('vat_closing_facts_v1(vat_periods)'::regprocedure)) <> 'd61998c201e22f8a7fe324ba18552a8e' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: vat_closing_facts_v1'; END IF; END $pre$;
CREATE OR REPLACE FUNCTION public.vat_closing_facts_v1(v_period vat_periods)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();

  -- Read-only lock-domain discovery before any advisory lock.
  v_pre_user_id uuid;
  v_pre_period_start date;
  v_pre_period_end date;
  v_lock_dates date[] := ARRAY[]::date[];

  -- Authoritative row state after VAT advisory locks.


  -- Protected activity/balance state.
  v_has_265_activity boolean := false;
  v_closing_scope_row_count integer := 0;
  v_nonzero_balance_count integer := 0;
  v_closing_amount numeric := 0;
  v_exact_amount numeric := 0;
  v_rounding numeric := 0;
  v_total_debit numeric := 0;
  v_total_credit numeric := 0;

  -- Closing write state.
  v_ver_nr integer;
  v_tx_id uuid;
  v_inserted_vat_rows integer := 0;
  v_inserted_total_rows integer := 0;
  v_written_debit numeric := 0;
  v_written_credit numeric := 0;
rows jsonb;BEGIN IF v_user_id IS NULL OR v_period.user_id IS DISTINCT FROM v_user_id THEN RAISE EXCEPTION 'Momsperioden hittades inte eller tillhör inte dig.' USING ERRCODE='42501'; END IF;
  IF v_period.source = 'imported_history' THEN
    RAISE EXCEPTION 'Importerad historik kan inte stängas som en normal SoloLedger-momsperiod.'
      USING ERRCODE = '23514';
  END IF;

  IF v_period.source <> 'sololedger' THEN
    RAISE EXCEPTION 'Endast SoloLedger-hanterade momsperioder kan stängas.'
      USING ERRCODE = '23514';
  END IF;

  IF v_period.status = 'declared' THEN
    RAISE EXCEPTION 'Momsperioden är redan deklarerad och kan inte stängas igen.'
      USING ERRCODE = '23514';
  END IF;

  IF v_period.status='closed' THEN RAISE EXCEPTION 'Momsperioden är redan stängd. Läs det befintliga avslutet.' USING ERRCODE='23514'; END IF;
  IF v_period.status <> 'open' THEN
    RAISE EXCEPTION 'Momsperioden har en okänd status: %.', v_period.status
      USING ERRCODE = '23514';
  END IF;

  IF v_period.period_end > current_date THEN
    RAISE EXCEPTION 'Framtida momsperioder kan inte stängas.'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years cy
    WHERE cy.user_id = v_user_id
      AND cy.year = extract(year from v_period.period_end)::integer
  ) THEN
    RAISE EXCEPTION 'Momsperioden kan inte stängas eftersom räkenskapsår % är låst.',
      extract(year from v_period.period_end)::integer
      USING ERRCODE = '23514';
  END IF;



  IF EXISTS(SELECT 1 FROM public.customer_invoices i WHERE i.user_id=v_user_id
    AND i.payment_status<>'cancelled' AND i.invoice_date<=v_period.period_end
    AND extract(year from i.invoice_date)<>extract(year from i.service_date)
    AND v_period.period_end=make_date(extract(year from i.invoice_date)::integer,12,31)) THEN
    RAISE EXCEPTION 'Kundfaktura med fakturadatum och tjänstedatum i olika år stöds inte. Förskott för arbete som inte har påbörjats kan kräva skuld i stället för intäkt. Hantera fakturan med redovisningshjälp; ändra inte datumen för att komma förbi spärren.' USING ERRCODE='23514';
  END IF;

  IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings r
 JOIN public.customer_invoice_bookings o ON o.id=r.reverses_booking_id AND o.user_id=r.user_id
 WHERE r.user_id=v_user_id AND r.booking_kind='payment_same_year_reversal'
 AND extract(year from r.booking_date)<>extract(year from o.booking_date) AND (r.booking_date BETWEEN v_period.period_start AND v_period.period_end OR o.booking_date BETWEEN v_period.period_start AND v_period.period_end)) THEN RAISE EXCEPTION 'En tidigare ångrad fakturabetalning berör olika år. Intäkt, moms, bank och kundfordran måste stämmas av före fortsatt bokslutshantering. Historisk rättelse kräver separat beslut.' USING ERRCODE='23514'; END IF;
  -- KAN-161: resolve known invoices before final VAT close, even if currently zero.
  IF v_period.period_end=make_date(extract(year from v_period.period_end)::integer,12,31)
    AND EXISTS(SELECT 1 FROM public.customer_invoices i WHERE i.user_id=v_user_id
      AND i.invoice_date<=v_period.period_end AND i.service_date<=v_period.period_end
      AND i.payment_status<>'cancelled'
      AND (i.payment_status='unpaid' OR i.paid_at>v_period.period_end)
      AND NOT EXISTS(SELECT 1 FROM public.customer_invoice_bookings b
        WHERE b.user_id=v_user_id AND b.invoice_id=i.id AND b.booking_kind='year_end_receivable'
          AND b.booking_date<=v_period.period_end)) THEN
    RAISE EXCEPTION 'Obetalda kundfakturor behöver stämmas av och bokföras som kundfordran före årets sista momsavslut. Gå till Kundfakturor och hantera bokslutet först.' USING ERRCODE='23514';
  END IF;

  -- KAN-159: opening balances remain ledger balances, never new VAT.
  IF EXISTS (SELECT 1 FROM public.journal_entries e JOIN public.transactions t
    ON t.id=e.transaction_id AND t.user_id=e.user_id
    WHERE e.user_id=v_user_id AND e.date BETWEEN v_period.period_start AND v_period.period_end
      AND t.source='sie_opening_balance' AND public.vat_account_is_close_balance_participant(e.account_number)) THEN
    RAISE EXCEPTION 'Ingående momsbalanser är inte periodens moms. Tidigare redovisning måste utredas innan momsavslut.' USING ERRCODE='23514';
  END IF;

  IF NOT public.vat_legacy_sales_bases_valid_v1(v_period) THEN
    RAISE EXCEPTION 'Försäljningsbasen kan inte styrkas från fullständiga verifikationer med en momssats. Granska underlaget före momsavslut.' USING ERRCODE='23514';
  END IF;

  -- KAN-71: legacy cross-period undo is reconciliation evidence, not an
  -- automatic decision to move VAT between declarations. Closed periods
  -- returned above remain untouched. Block only new closing decisions.
  IF EXISTS (
    SELECT 1 FROM public.journal_entries je
    JOIN public.transactions tx ON tx.id = je.transaction_id AND tx.user_id = je.user_id
    JOIN public.import_batches b ON b.id = tx.import_batch_id AND b.user_id = v_user_id
    WHERE je.user_id = v_user_id AND je.date BETWEEN v_period.period_start AND v_period.period_end
      AND je.account_number LIKE '26%' AND b.status = 'undone'
      AND (
        NOT EXISTS (SELECT 1 FROM public.transactions c
          WHERE c.user_id = v_user_id AND c.import_batch_id = b.id AND c.source = 'sie_import_undo')
        OR EXISTS (
          SELECT 1 FROM public.transactions related
          JOIN public.journal_entries other_row ON other_row.transaction_id = related.id AND other_row.user_id = v_user_id
          WHERE related.user_id = v_user_id AND related.import_batch_id = b.id
            AND other_row.account_number LIKE '26%'
            AND (other_row.date IS NULL OR other_row.date NOT BETWEEN v_period.period_start AND v_period.period_end)
        )
      )
  ) THEN
    RAISE EXCEPTION 'En tidigare SIE-återställning berör olika momsperioder. Historiska momsperioder kräver separat hantering innan ett nytt momsavslut kan göras.'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.journal_entries je
    JOIN public.transactions tx ON tx.id = je.transaction_id AND tx.user_id = je.user_id
    WHERE je.user_id = v_user_id AND je.date BETWEEN v_period.period_start AND v_period.period_end
      AND tx.source IN ('sie_import', 'sie_opening_balance', 'sie_import_undo')
      AND je.account_number IN ('2614', '2624', '2634', '2645')
  ) THEN
    RAISE EXCEPTION 'SIE-underlaget innehåller osäker omvänd moms. Kontrollera momsunderlaget före momsavslut; historiska momsperioder kräver separat hantering.'
      USING ERRCODE = '23514';
  END IF;

  -- Existing month locks serialize this read with undo/correction writes.
  -- Already closed/declared periods return/reject above, without recalculation.
  IF public.sie_vat_history_requires_review(v_user_id, v_period.period_start, v_period.period_end) THEN
    RAISE EXCEPTION 'Tidigare återställningar eller rättelser har osäker momshistorik. Historiska momsperioder och deklarationer kräver separat hantering före nytt momsavslut.'
      USING ERRCODE = '23514';
  END IF;

  -- ------------------------------------------------------------
  -- Protected activity/balance reads.
  --
  -- Period membership is based on journal_entries.date.
  -- 265x blocks normal auto-close/manual review, but never enters
  -- closing_amount.
  -- ------------------------------------------------------------
  SELECT EXISTS (
    SELECT 1
    FROM public.journal_entries je
    JOIN public.transactions tx
      ON tx.id = je.transaction_id
     AND tx.user_id = je.user_id
    WHERE je.user_id = v_user_id
      AND je.date BETWEEN v_period.period_start AND v_period.period_end
      AND public.transaction_source_is_ordinary_vat_guard_activity(tx.source)
      AND public.vat_account_requires_close_manual_review(je.account_number)
  )
  INTO v_has_265_activity;

  IF v_has_265_activity THEN
    RAISE EXCEPTION 'Momsperioden innehåller aktivitet på 265x och behöver manuell kontroll före stängning.'
      USING ERRCODE = '23514';
  END IF;

  WITH per_account AS (
    SELECT
      je.account_number,
      sum(coalesce(je.debit, 0) - coalesce(je.credit, 0))::numeric AS balance,
      count(*)::integer AS row_count
    FROM public.journal_entries je
    WHERE je.user_id = v_user_id
      AND je.date BETWEEN v_period.period_start AND v_period.period_end
      AND public.vat_account_is_close_balance_participant(je.account_number)
    GROUP BY je.account_number
  )
  SELECT
    coalesce(sum(row_count), 0)::integer,
    coalesce(count(*) FILTER (WHERE balance <> 0), 0)::integer,
    coalesce(-sum(balance), 0)::numeric,
    coalesce(sum(CASE WHEN balance < 0 THEN -balance ELSE 0 END), 0)::numeric
      + greatest(-coalesce(-sum(balance), 0)::numeric, 0),
    coalesce(sum(CASE WHEN balance > 0 THEN balance ELSE 0 END), 0)::numeric
      + greatest(coalesce(-sum(balance), 0)::numeric, 0)
  INTO
    v_closing_scope_row_count,
    v_nonzero_balance_count,
    v_closing_amount,
    v_total_debit,
    v_total_credit
  FROM per_account;


 IF v_closing_scope_row_count>0 THEN   -- Activity exists, but all relevant account balances are already zero.
  -- This is not a normal closing candidate: creating fabricated 0/0 rows
  -- would hide the real history instead of documenting a closing.
  IF v_nonzero_balance_count = 0 AND NOT public.vat_zero_activity_is_paired_v1(v_period) THEN
    RAISE EXCEPTION 'Nollsaldo med momsaktivitet kräver parvis avstämda, fullständiga verifikationer i samma period.' USING ERRCODE='23514';
  END IF;

  -- Internal accounting assertion before any ver_nr/write.
  IF v_total_debit IS DISTINCT FROM v_total_credit THEN
    RAISE EXCEPTION 'Momsavslutet balanserar inte (debet %, kredit %).',
      v_total_debit, v_total_credit
      USING ERRCODE = '23514';
  END IF;

  -- ------------------------------------------------------------
 END IF;
 WITH per_account AS (SELECT account_number,sum(coalesce(debit,0)-coalesce(credit,0))::numeric balance FROM journal_entries WHERE user_id=v_user_id AND date BETWEEN v_period.period_start AND v_period.period_end AND public.vat_account_is_close_balance_participant(account_number) GROUP BY account_number)
 SELECT coalesce(jsonb_agg(jsonb_build_object('account_number',account_number,'debit',CASE WHEN balance<0 THEN -balance ELSE 0 END,'credit',CASE WHEN balance>0 THEN balance ELSE 0 END,'description','Momsavslut '||v_period.period_start::text||' - '||v_period.period_end::text) ORDER BY account_number),'[]') INTO rows FROM per_account WHERE balance<>0;
 v_exact_amount:=v_closing_amount;
 SELECT coalesce(sum(CASE WHEN field='48' THEN -trunc(amount) ELSE trunc(amount) END),0)
 INTO v_closing_amount FROM (
   SELECT CASE WHEN account_number LIKE '264%' THEN '48'
     WHEN account_number IN ('2614','2624','2634') THEN account_number
     ELSE left(account_number,3) END field,
     sum(CASE WHEN account_number LIKE '264%' THEN debit-credit ELSE credit-debit END)::numeric amount
   FROM public.journal_entries WHERE user_id=v_user_id
     AND date BETWEEN v_period.period_start AND v_period.period_end
     AND public.vat_account_is_close_balance_participant(account_number)
   GROUP BY 1
 ) declaration_fields;
 v_rounding:=v_closing_amount-v_exact_amount;
 IF v_rounding<>0 THEN
   rows:=rows||jsonb_build_array(jsonb_build_object('account_number','3740','debit',greatest(v_rounding,0),'credit',greatest(-v_rounding,0),'description','Öresavrundning momsdeklaration '||v_period.period_start::text||' - '||v_period.period_end::text));
 END IF;
 IF v_closing_amount<>0 THEN rows:=rows||jsonb_build_array(jsonb_build_object('account_number','2650','debit',greatest(-v_closing_amount,0),'credit',greatest(v_closing_amount,0),'description','Momsavslut '||v_period.period_start::text||' - '||v_period.period_end::text)); END IF;
 SELECT coalesce(sum((x->>'debit')::numeric),0),coalesce(sum((x->>'credit')::numeric),0)
 INTO v_total_debit,v_total_credit FROM jsonb_array_elements(rows) x;
 IF v_total_debit IS DISTINCT FROM v_total_credit THEN
   RAISE EXCEPTION 'Avrundat momsavslut balanserar inte.' USING ERRCODE='23514';
 END IF;
 RETURN jsonb_build_object('information',jsonb_build_object('total',v_exact_amount,'registered',v_closing_amount,'remaining',v_rounding),'period',to_jsonb(v_period),'date',v_period.period_end,'amount',v_closing_amount,'rows',rows,'debit',v_total_debit,'credit',v_total_credit,'row_count',v_closing_scope_row_count,'nonzero_count',v_nonzero_balance_count,'transaction_created',v_nonzero_balance_count>0);END $function$
;
DO $pre$ BEGIN IF md5(pg_get_functiondef('customer_invoice_payment_rows_v1(customer_invoices,text)'::regprocedure)) <> 'e4eacb04c4f74b405975b9e33756e644' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: customer_invoice_payment_rows_v1'; END IF; END $pre$;
CREATE OR REPLACE FUNCTION public.customer_invoice_payment_rows_v1(v_invoice customer_invoices, p_action text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_output_vat_account text:=public.customer_invoice_output_vat_account(v_invoice.vat_rate);
BEGIN
 IF extract(year from v_invoice.invoice_date) <> extract(year from v_invoice.service_date) THEN RAISE EXCEPTION 'Kundfaktura med fakturadatum och tjänstedatum i olika år stöds inte. Förskott för arbete som inte har påbörjats kan kräva skuld i stället för intäkt. Hantera fakturan med redovisningshjälp; ändra inte datumen för att komma förbi spärren.' USING ERRCODE='23514'; END IF;
 IF p_action='record_customer_invoice_payment_atomic' THEN RETURN     jsonb_build_array(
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
    END;
 ELSIF p_action='settle_customer_invoice_receivable_atomic' THEN RETURN     jsonb_build_array(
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
    );
 ELSE RAISE EXCEPTION 'Ogiltig betalningsåtgärd.' USING ERRCODE='22023'; END IF;
END $function$
;
DO $pre$ BEGIN IF md5(pg_get_functiondef('customer_invoice_receivable_rows_v1(customer_invoices)'::regprocedure)) <> '24b6ea118d2a5c9e2aa6d104e8ec09b4' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: customer_invoice_receivable_rows_v1'; END IF; END $pre$;
CREATE OR REPLACE FUNCTION public.customer_invoice_receivable_rows_v1(v_invoice customer_invoices)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE v_output_vat_account text:=public.customer_invoice_output_vat_account(v_invoice.vat_rate);
BEGIN IF extract(year from v_invoice.invoice_date) <> extract(year from v_invoice.service_date) THEN RAISE EXCEPTION 'Kundfaktura med fakturadatum och tjänstedatum i olika år stöds inte. Förskott för arbete som inte har påbörjats kan kräva skuld i stället för intäkt. Hantera fakturan med redovisningshjälp; ändra inte datumen för att komma förbi spärren.' USING ERRCODE='23514'; END IF; RETURN     jsonb_build_array(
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
    END; END $function$
;
DO $pre$ BEGIN IF md5(pg_get_functiondef('customer_invoice_review_plan_v1(text,jsonb)'::regprocedure)) <> '26034ffb3f2f90d3ebc606154f1a6b7e' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: customer_invoice_review_plan_v1'; END IF; END $pre$;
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
 SELECT to_jsonb(i) INTO v_invoice FROM public.customer_invoices i WHERE i.user_id=u AND i.id=(p_args->>'p_invoice_id')::uuid;
 IF extract(year from (v_invoice->>'invoice_date')::date) <> extract(year from (v_invoice->>'service_date')::date) THEN RAISE EXCEPTION 'Kundfaktura med fakturadatum och tjänstedatum i olika år stöds inte. Förskott för arbete som inte har påbörjats kan kräva skuld i stället för intäkt. Hantera fakturan med redovisningshjälp; ändra inte datumen för att komma förbi spärren.' USING ERRCODE='23514'; END IF;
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
DO $pre$ BEGIN IF md5(pg_get_functiondef('customer_invoice_receivable_facts_v1(uuid,integer)'::regprocedure)) <> 'fd764fc933efc91b732896a83b2d4166' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: customer_invoice_receivable_facts_v1'; END IF; END $pre$;
CREATE OR REPLACE FUNCTION public.customer_invoice_receivable_facts_v1(p_invoice_id uuid, p_fiscal_year integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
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

  IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings r
 JOIN public.customer_invoice_bookings o ON o.id=r.reverses_booking_id AND o.user_id=r.user_id
 WHERE r.user_id=v_user_id AND r.booking_kind='payment_same_year_reversal'
 AND extract(year from r.booking_date)<>extract(year from o.booking_date) AND r.invoice_id=v_invoice.id) THEN RAISE EXCEPTION 'En tidigare ångrad fakturabetalning berör olika år. Intäkt, moms, bank och kundfordran måste stämmas av före fortsatt bokslutshantering. Historisk rättelse kräver separat beslut.' USING ERRCODE='23514'; END IF;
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
END $function$
;
DO $pre$ BEGIN IF md5(pg_get_functiondef('close_year_unchecked_inventory(integer)'::regprocedure)) <> 'b9416dc08d6dabfe1a12446260524c6d' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: close_year_unchecked_inventory'; END IF; END $pre$;
CREATE OR REPLACE FUNCTION public.close_year_unchecked_inventory(p_year integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid;
  v_existing_closed_at timestamptz;
  v_open_vat_period record;
  v_unhandled_invoice record;
  v_year_end date;
  v_unhandled_fixed_asset_count integer := 0;
  v_fixed_asset_basis numeric := 0;
  v_unclassified_negative_bank numeric := 0;
  v_balance_diff numeric := 0;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), true); -- KAN-75: first lock domain
  v_user_id := auth.uid();

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Du måste vara inloggad för att låsa ett räkenskapsår.';
  END IF;

  IF p_year IS NULL OR p_year < 1900 OR p_year > 9999 THEN
    RAISE EXCEPTION 'Ogiltigt räkenskapsår.';
  END IF;

  v_year_end := make_date(p_year, 12, 31);
  IF EXISTS(SELECT 1 FROM public.customer_invoices i WHERE i.user_id=v_user_id AND i.payment_status<>'cancelled'
    AND extract(year from i.invoice_date)<>extract(year from i.service_date)
    AND p_year BETWEEN least(extract(year from i.invoice_date),extract(year from i.service_date)) AND greatest(extract(year from i.invoice_date),extract(year from i.service_date))) THEN
    RAISE EXCEPTION 'Kundfaktura med fakturadatum och tjänstedatum i olika år stöds inte. Förskott för arbete som inte har påbörjats kan kräva skuld i stället för intäkt. Hantera fakturan med redovisningshjälp; ändra inte datumen för att komma förbi spärren.' USING ERRCODE='23514';
  END IF;
  IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings r
 JOIN public.customer_invoice_bookings o ON o.id=r.reverses_booking_id AND o.user_id=r.user_id
 WHERE r.user_id=v_user_id AND r.booking_kind='payment_same_year_reversal'
 AND extract(year from r.booking_date)<>extract(year from o.booking_date) AND p_year IN (extract(year from r.booking_date),extract(year from o.booking_date))) THEN RAISE EXCEPTION 'En tidigare ångrad fakturabetalning berör olika år. Intäkt, moms, bank och kundfordran måste stämmas av före fortsatt bokslutshantering. Historisk rättelse kräver separat beslut.' USING ERRCODE='23514'; END IF;

  SELECT cy.closed_at
    INTO v_existing_closed_at
  FROM public.closed_years cy
  WHERE cy.user_id = v_user_id
    AND cy.year = p_year
  FOR UPDATE;

  IF FOUND THEN
    RAISE EXCEPTION 'År % är redan låst.', p_year;
  END IF;

  SELECT
    vp.id,
    vp.period_start,
    vp.period_end,
    vp.period_type
    INTO v_open_vat_period
  FROM public.vat_periods vp
  WHERE vp.user_id = v_user_id
    AND vp.source = 'sololedger'
    AND vp.status = 'open'
    AND vp.period_end >= make_date(p_year, 1, 1)
    AND vp.period_end < make_date(p_year + 1, 1, 1)
  ORDER BY vp.period_end
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION
      'År % kan inte låsas eftersom momsperioden % – % fortfarande är öppen.',
      p_year,
      v_open_vat_period.period_start,
      v_open_vat_period.period_end;
  END IF;

  SELECT
    ci.id,
    ci.invoice_number,
    ci.vat_treatment
    INTO v_unhandled_invoice
  FROM public.customer_invoices ci
  WHERE ci.user_id = v_user_id
    AND ci.payment_status = 'unpaid'
    AND public.customer_invoice_year_end_fiscal_year(ci.invoice_date, ci.service_date) = p_year
    AND ci.invoice_date <= v_year_end
    AND ci.service_date <= v_year_end
    AND ci.vat_treatment = 'unknown'
  ORDER BY ci.invoice_date, ci.invoice_number
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION
      'År % kan inte låsas eftersom kundfaktura % har osäker momsstatus. Slutför momsfakta eller hantera fakturan innan årslås.',
      p_year,
      v_unhandled_invoice.invoice_number;
  END IF;

  SELECT
    ci.id,
    ci.invoice_number,
    ci.vat_treatment
    INTO v_unhandled_invoice
  FROM public.customer_invoices ci
  WHERE ci.user_id = v_user_id
    AND ci.payment_status = 'unpaid'
    AND public.customer_invoice_year_end_fiscal_year(ci.invoice_date, ci.service_date) = p_year
    AND ci.invoice_date <= v_year_end
    AND ci.service_date <= v_year_end
    AND ci.vat_treatment <> 'unknown'
    AND NOT EXISTS (
      SELECT 1
      FROM public.customer_invoice_bookings cib
      WHERE cib.user_id = ci.user_id
        AND cib.invoice_id = ci.id
        AND cib.booking_kind = 'year_end_receivable'
        AND cib.fiscal_year = p_year
    )
  ORDER BY ci.invoice_date, ci.invoice_number
  LIMIT 1;

  IF FOUND THEN
    RAISE EXCEPTION
      'År % kan inte låsas eftersom kundfaktura % är obetald och ännu inte bokförd som kundfordran per 31/12.',
      p_year,
      v_unhandled_invoice.invoice_number;
  END IF;

  SELECT count(*)::integer
    INTO v_unhandled_fixed_asset_count
  FROM public.fixed_assets fa
  WHERE fa.user_id = v_user_id
    AND fa.decision_type = 'capitalized'
    AND fa.status = 'active'
    AND fa.acquisition_date <= v_year_end;

  SELECT round(coalesce(sum(coalesce(je.debit, 0) - coalesce(je.credit, 0)), 0), 2)
    INTO v_fixed_asset_basis
  FROM public.journal_entries je
  WHERE je.user_id = v_user_id
    AND je.date <= v_year_end
    AND je.account_number BETWEEN '1220' AND '1249';

  IF v_unhandled_fixed_asset_count > 0
     AND coalesce(v_fixed_asset_basis, 0) > 0
     AND NOT EXISTS (
       SELECT 1
       FROM public.fixed_asset_depreciation_runs r
       WHERE r.user_id = v_user_id
         AND r.fiscal_year = p_year
     ) THEN
    RAISE EXCEPTION
      'År % kan inte låsas eftersom inventarier behöver årsavskrivning.',
      p_year
      USING ERRCODE = '23514';
  END IF;

  WITH account_balances AS (
    SELECT
      je.account_number,
      round(sum(coalesce(je.debit, 0) - coalesce(je.credit, 0)), 2)::numeric AS balance,
      substring(je.account_number from 1 for 1) AS account_class,
      CASE
        WHEN je.account_number ~ '^[0-9]{4}$' THEN je.account_number::integer
        ELSE NULL
      END AS account_number_int
    FROM public.journal_entries je
    WHERE je.user_id = v_user_id
      AND je.date <= v_year_end
    GROUP BY je.account_number
  ),
  sums AS (
    SELECT
      coalesce(sum(balance) FILTER (WHERE account_number_int BETWEEN 1000 AND 1099), 0) AS raw_b1,
      coalesce(sum(balance) FILTER (
        WHERE account_number_int BETWEEN 1110 AND 1119
           OR account_number_int BETWEEN 1150 AND 1159
      ), 0) AS raw_b2,
      coalesce(sum(balance) FILTER (
        WHERE account_number_int BETWEEN 1130 AND 1139
           OR account_number_int BETWEEN 1180 AND 1189
      ), 0) AS raw_b3,
      coalesce(sum(balance) FILTER (WHERE account_number_int BETWEEN 1220 AND 1249), 0) AS raw_b4,
      coalesce(sum(balance) FILTER (WHERE account_number_int BETWEEN 1300 AND 1399), 0) AS raw_b5,
      coalesce(sum(balance) FILTER (WHERE account_number_int BETWEEN 1400 AND 1499), 0) AS raw_b6,
      coalesce(sum(balance) FILTER (WHERE account_number_int BETWEEN 1500 AND 1599), 0) AS raw_b7,
      coalesce(sum(balance) FILTER (WHERE account_number_int BETWEEN 1600 AND 1899), 0) AS raw_b8,
      coalesce(sum(greatest(balance, 0)) FILTER (WHERE account_number_int BETWEEN 1900 AND 1999), 0) AS b9,
      coalesce(sum(-balance) FILTER (
        WHERE account_number_int BETWEEN 1900 AND 1999
          AND balance < -0.005
      ), 0) AS unclassified_negative_bank,
      coalesce(sum(balance) FILTER (WHERE account_number_int BETWEEN 2300 AND 2399), 0) AS raw_b13,
      coalesce(sum(balance) FILTER (
        WHERE account_number LIKE '261%'
           OR account_number LIKE '262%'
           OR account_number LIKE '263%'
           OR account_number LIKE '264%'
           OR account_number LIKE '265%'
           OR account_number LIKE '266%'
           OR account_number LIKE '271%'
           OR account_number LIKE '273%'
      ), 0) AS tax_raw,
      coalesce(sum(balance) FILTER (WHERE account_number_int BETWEEN 2440 AND 2449), 0) AS raw_b15,
      coalesce(sum(balance) FILTER (WHERE account_number_int BETWEEN 2900 AND 2999), 0) AS raw_b16,
      coalesce(sum(balance) FILTER (WHERE account_number = '2010'), 0) AS balance_2010,
      coalesce(sum(balance) FILTER (WHERE account_number = '2019'), 0) AS balance_2019,
      coalesce(sum(balance) FILTER (WHERE account_number IN ('2011', '2012', '2013', '2014')), 0) AS withdrawals,
      coalesce(sum(balance) FILTER (WHERE account_number IN ('2017', '2018')), 0) AS owner_deposits_raw,
      coalesce(sum(-balance) FILTER (
        WHERE account_class IN ('3', '4', '5', '6', '7', '8')
      ), 0) AS cumulative_result
    FROM account_balances
  ),
  ne_rows AS (
    SELECT
      round(greatest(raw_b1, 0), 2) AS b1,
      round(greatest(raw_b2, 0), 2) AS b2,
      round(greatest(raw_b3, 0), 2) AS b3,
      round(greatest(raw_b4, 0), 2) AS b4,
      round(greatest(raw_b5, 0), 2) AS b5,
      round(greatest(raw_b6, 0), 2) AS b6,
      round(greatest(raw_b7, 0), 2) AS b7,
      round(greatest(raw_b8 + greatest(tax_raw, 0), 0), 2) AS b8,
      round(greatest(b9, 0), 2) AS b9,
      round(
        (-balance_2010 - balance_2019)
        + cumulative_result
        + (-owner_deposits_raw)
        - withdrawals,
        2
      ) AS b10_total,
      round(greatest(-raw_b13, 0), 2) AS b13,
      round(greatest(-tax_raw, 0), 2) AS b14,
      round(greatest(-raw_b15, 0), 2) AS b15,
      round(greatest(-raw_b16, 0), 2) AS b16,
      round(unclassified_negative_bank, 2) AS unclassified_negative_bank
    FROM sums
  )
  SELECT
    coalesce(unclassified_negative_bank, 0),
    round(
      coalesce(b1, 0) + coalesce(b2, 0) + coalesce(b3, 0) + coalesce(b4, 0)
      + coalesce(b5, 0) + coalesce(b6, 0) + coalesce(b7, 0)
      + coalesce(b8, 0) + coalesce(b9, 0)
      - (
        coalesce(b10_total, 0) + coalesce(b13, 0) + coalesce(b14, 0)
        + coalesce(b15, 0) + coalesce(b16, 0)
      ),
      2
    )
    INTO v_unclassified_negative_bank, v_balance_diff
  FROM ne_rows;

  IF coalesce(v_unclassified_negative_bank, 0) > 0 THEN
    RAISE EXCEPTION
      'År % kan inte låsas eftersom ett eller flera 19xx-konton har negativt saldo som inte kan placeras säkert i förenklat årsbokslut.',
      p_year
      USING ERRCODE = '23514';
  END IF;

  IF abs(coalesce(v_balance_diff, 0)) > 0.01 THEN
    RAISE EXCEPTION
      'År % kan inte låsas eftersom förenklat årsbokslut inte balanserar (diff % kr).',
      p_year,
      v_balance_diff
      USING ERRCODE = '23514';
  END IF;

  BEGIN
    INSERT INTO public.closed_years (
      user_id,
      year
    ) VALUES (
      v_user_id,
      p_year
    );
  EXCEPTION WHEN unique_violation THEN
    RAISE EXCEPTION 'År % är redan låst.', p_year;
  END;

  RETURN jsonb_build_object(
    'success', true,
    'year', p_year,
    'closed_at', now()
  );
END;
$function$
;
