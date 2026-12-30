BEGIN;
DO $pre$ BEGIN
IF md5(pg_get_functiondef('create_customer_invoice_atomic(jsonb)'::regprocedure))<> 'f62afb2f8337f5f31c5ea9f74760d843' THEN RAISE EXCEPTION 'Stale preimage: create_customer_invoice_atomic'; END IF;
IF md5(pg_get_functiondef('record_customer_invoice_payment_atomic(uuid,date,uuid)'::regprocedure))<> '7974d725a3791ff1557becc83232ce41' THEN RAISE EXCEPTION 'Stale preimage: record_customer_invoice_payment_atomic'; END IF;
IF md5(pg_get_functiondef('settle_customer_invoice_receivable_atomic(uuid,date,uuid)'::regprocedure))<> 'cb5d121753d06eafa7bf00a3508e2dea' THEN RAISE EXCEPTION 'Stale preimage: settle_customer_invoice_receivable_atomic'; END IF;
IF md5(pg_get_functiondef('undo_customer_invoice_payment_atomic(uuid,uuid)'::regprocedure))<> 'a4a7b05a6998e09895d91cceeb3d4fb3' THEN RAISE EXCEPTION 'Stale preimage: undo_customer_invoice_payment_atomic'; END IF;
IF md5(pg_get_functiondef('create_customer_invoice_atomic_core_kan153_3e(jsonb)'::regprocedure))<> '8603e15dc0ecc7e0b3fe41fb58285191' THEN RAISE EXCEPTION 'Stale preimage: create_customer_invoice_atomic_core_kan153_3e'; END IF;
IF md5(pg_get_functiondef('record_customer_invoice_payment_atomic_core_kan153_3e(uuid,date,uuid)'::regprocedure))<> '6ad0cab5b9195c9544747e5ece92fba9' THEN RAISE EXCEPTION 'Stale preimage: record_customer_invoice_payment_atomic_core_kan153_3e'; END IF;
IF md5(pg_get_functiondef('settle_customer_invoice_receivable_atomic_core_kan153_3e(uuid,date,uuid)'::regprocedure))<> 'd761e36f3c958de5f9a4253faf439c18' THEN RAISE EXCEPTION 'Stale preimage: settle_customer_invoice_receivable_atomic_core_kan153_3e'; END IF;
IF md5(pg_get_functiondef('undo_customer_invoice_payment_atomic_core_kan153_3e(uuid,uuid)'::regprocedure))<> '317393386fe0be979bcc9d1bf6d9545f' THEN RAISE EXCEPTION 'Stale preimage: undo_customer_invoice_payment_atomic_core_kan153_3e'; END IF;
IF md5(pg_get_functiondef('insert_customer_invoice_transaction(uuid,customer_invoices,text,date,integer,uuid,text,jsonb)'::regprocedure))<> '6c95cd0b7639b05b8a4a691a66ff6d11' THEN RAISE EXCEPTION 'Stale preimage: insert_customer_invoice_transaction'; END IF;
IF md5(pg_get_functiondef('lock_accounting_year_boundary(uuid,boolean)'::regprocedure))<> '11282f888e3bc863ab03f69813c83750' THEN RAISE EXCEPTION 'Stale preimage: lock_accounting_year_boundary'; END IF;
END $pre$;
CREATE FUNCTION public.customer_invoice_registration_plan_v1(p_payload jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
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
END $f$;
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
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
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
CREATE FUNCTION public.customer_invoice_payment_rows_v1(v_invoice public.customer_invoices,p_action text) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE v_output_vat_account text:=public.customer_invoice_output_vat_account(v_invoice.vat_rate);
BEGIN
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
END $f$;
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
    public.customer_invoice_payment_rows_v1(v_invoice,'record_customer_invoice_payment_atomic')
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
    public.customer_invoice_payment_rows_v1(v_invoice,'settle_customer_invoice_receivable_atomic')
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
CREATE FUNCTION public.customer_invoice_reversal_rows_v1(p_invoice public.customer_invoices,p_transaction uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
 SELECT coalesce(jsonb_agg(jsonb_build_object('account_number',je.account_number,'debit',je.credit,'credit',je.debit,'description','Ångrad betalning kundfaktura '||p_invoice.invoice_number||': '||coalesce(je.description,'')) ORDER BY je.id),'[]') FROM public.journal_entries je WHERE je.user_id=auth.uid() AND je.user_id=p_invoice.user_id AND je.transaction_id=p_transaction;
$f$;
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
CREATE FUNCTION public.customer_invoice_action_facts_1_v1(p_invoice_id uuid,p_payment_date date DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
 DECLARE
  v_user_id uuid := auth.uid();
  v_invoice public.customer_invoices%ROWTYPE;
  v_existing jsonb;
  v_year_end_receivable_count integer := 0;
  v_output_vat_account text;
  v_result jsonb;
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


 PERFORM public.assert_customer_invoice_booking_vat_policy_snapshot(v_invoice,'payment_same_year');
 RETURN jsonb_build_object('invoice',to_jsonb(v_invoice),'date',p_payment_date,'rows',public.customer_invoice_payment_rows_v1(v_invoice,'record_customer_invoice_payment_atomic'),'original_ver_nr',NULL,'original_booking',NULL);
 END $f$;
CREATE FUNCTION public.customer_invoice_action_facts_2_v1(p_invoice_id uuid,p_payment_date date DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
 DECLARE
  v_user_id uuid := auth.uid();
  v_invoice public.customer_invoices%ROWTYPE;
  v_existing jsonb;
  v_receivable public.customer_invoice_bookings%ROWTYPE;
  v_result jsonb;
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


 
 RETURN jsonb_build_object('invoice',to_jsonb(v_invoice),'date',p_payment_date,'rows',public.customer_invoice_payment_rows_v1(v_invoice,'settle_customer_invoice_receivable_atomic'),'original_ver_nr',NULL,'original_booking',NULL);
 END $f$;
CREATE FUNCTION public.customer_invoice_action_facts_3_v1(p_invoice_id uuid,p_payment_date date DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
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
 END $f$;
CREATE FUNCTION public.customer_invoice_review_plan_v1(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();v_facts jsonb;v_invoice jsonb;v_date date;v_rows jsonb;v_context jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF jsonb_typeof(p_args) IS DISTINCT FROM 'object' OR p_args ?| ARRAY['p_idempotency_key','p_expected_review','p_review_version'] OR coalesce(p_args->'p_payload','{}') ?| ARRAY['idempotency_key','review_version','expected_review'] THEN RAISE EXCEPTION 'Ogiltigt granskningsunderlag.' USING ERRCODE='22023'; END IF;
 CASE p_action
 WHEN 'create_customer_invoice_atomic' THEN v_facts:=jsonb_build_object('invoice',public.customer_invoice_registration_plan_v1(p_args->'p_payload'),'date',NULL,'rows','[]'::jsonb,'original_ver_nr',NULL,'original_booking',NULL);
  WHEN 'record_customer_invoice_payment_atomic' THEN v_facts:=public.customer_invoice_action_facts_1_v1((p_args->>'p_invoice_id')::uuid,(p_args->>'p_payment_date')::date);
 WHEN 'settle_customer_invoice_receivable_atomic' THEN v_facts:=public.customer_invoice_action_facts_2_v1((p_args->>'p_invoice_id')::uuid,(p_args->>'p_payment_date')::date);
 WHEN 'undo_customer_invoice_payment_atomic' THEN v_facts:=public.customer_invoice_action_facts_3_v1((p_args->>'p_invoice_id')::uuid,(p_args->>'p_payment_date')::date);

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
REVOKE ALL ON FUNCTION public.customer_invoice_registration_plan_v1(jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.customer_invoice_payment_rows_v1(customer_invoices,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.customer_invoice_reversal_rows_v1(customer_invoices,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.customer_invoice_action_facts_1_v1(uuid,date) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.customer_invoice_action_facts_2_v1(uuid,date) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.customer_invoice_action_facts_3_v1(uuid,date) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.customer_invoice_review_plan_v1(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.preview_customer_invoice_review(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.confirm_customer_invoice_review(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_customer_invoice_review(text,jsonb) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.confirm_customer_invoice_review(text,jsonb) TO authenticated,service_role;
COMMIT;
