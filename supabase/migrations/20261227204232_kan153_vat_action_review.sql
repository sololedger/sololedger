BEGIN;
DO $pre$ BEGIN
IF md5(pg_get_functiondef('close_vat_period_atomic(uuid)'::regprocedure))<>'3df8d5116454f7b8e7aea0167083da29' THEN RAISE EXCEPTION 'Stale close_vat_period_atomic'; END IF;
IF md5(pg_get_functiondef('record_vat_settlement_atomic(uuid,date,numeric,uuid)'::regprocedure))<>'0b0b8dc124d4f633b066dcdde959860c' THEN RAISE EXCEPTION 'Stale record_vat_settlement_atomic'; END IF;
IF md5(pg_get_functiondef('record_tax_account_movement_atomic(text,date,numeric,uuid,uuid)'::regprocedure))<>'dd48b4cd04cda6d9dac9fc1767585671' THEN RAISE EXCEPTION 'Stale record_tax_account_movement_atomic'; END IF;
END $pre$;
ALTER TABLE standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_booking_kind_check;
ALTER TABLE standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_booking_kind_check CHECK ((booking_kind = ANY (ARRAY['ordinary'::text, 'periodized'::text, 'customer_invoice'::text, 'foreign_closed'::text, 'asset_closed'::text, 'correction_year'::text, 'correction_year_legacy'::text, 'supplier_year_end'::text, 'vat_action_review'::text])));
ALTER TABLE standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_result_check;
ALTER TABLE standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_result_check CHECK ((((jsonb_typeof(result) = 'object'::text) AND COALESCE((((result ->> 'success'::text) = 'true'::text) OR ((booking_kind = ANY (ARRAY['customer_invoice'::text, 'foreign_closed'::text, 'asset_closed'::text])) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text)) OR ((booking_kind = ANY (ARRAY['correction_year'::text, 'correction_year_legacy'::text])) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'outcome'::text) = ANY (ARRAY['reserved'::text, 'rejected'::text, 'legacy_closed'::text])))), false)) OR COALESCE(((booking_kind = 'ordinary'::text) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'confirmed_rejection'::text) = 'true'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text) AND ((result ->> 'review_contract'::text) = 'ordinary-review-v1'::text) AND ((result ->> 'attempt_user'::text) = (user_id)::text) AND ((result ->> 'attempt_key'::text) = (idempotency_key)::text) AND ((result -> 'attempt_request'::text) = request_payload)), false) OR COALESCE(((booking_kind = 'periodized'::text) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'confirmed_rejection'::text) = 'true'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text) AND ((result ->> 'review_contract'::text) = 'periodized-review-v1'::text) AND ((result ->> 'attempt_user'::text) = (user_id)::text) AND ((result ->> 'attempt_key'::text) = (idempotency_key)::text) AND ((result -> 'attempt_request'::text) = request_payload)), false) OR COALESCE(((booking_kind = 'supplier_year_end'::text) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text) AND ((result ->> 'review_contract'::text) = 'supplier-year-end-review-v1'::text) AND ((result ->> 'attempt_user'::text) = (user_id)::text) AND ((result ->> 'attempt_key'::text) = (idempotency_key)::text) AND ((result -> 'attempt_request'::text) = request_payload)), false)) OR coalesce(booking_kind='vat_action_review' AND result->>'success'='false' AND result->>'outcome'='rejected' AND result->>'attempt_closed'='true' AND result->>'review_contract'='vat-action-review-v1' AND result->>'attempt_user'=user_id::text AND result->>'attempt_key'=idempotency_key::text AND result->'attempt_request'=request_payload,false));
CREATE FUNCTION public.vat_tax_rows_v1(a text,direction text,counter_account text,amount numeric,description text) RETURNS jsonb LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE dr text;cr text;BEGIN
 IF a='settle' AND direction IN ('vat_debit','vat_credit') THEN dr:=CASE WHEN direction='vat_debit' THEN '2650' ELSE '2012' END;cr:=CASE WHEN direction='vat_debit' THEN '2012' ELSE '2650' END;
 ELSIF a='move' AND direction IN ('business_to_tax_account','owner_private_to_tax_account','tax_account_to_business','tax_account_to_owner_private') THEN dr:=CASE WHEN direction IN ('business_to_tax_account','owner_private_to_tax_account') THEN '2012' ELSE counter_account END;cr:=CASE WHEN direction IN ('business_to_tax_account','owner_private_to_tax_account') THEN counter_account ELSE '2012' END;
 ELSE RAISE EXCEPTION 'Okänd momsåtgärd.' USING ERRCODE='22023'; END IF;
 RETURN jsonb_build_array(jsonb_build_object('account_number',dr,'debit',amount,'credit',0,'description',description),jsonb_build_object('account_number',cr,'debit',0,'credit',amount,'description',description));END $f$;
CREATE FUNCTION public.vat_movement_description_v1(k text,p public.vat_periods) RETURNS text LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
 SELECT CASE k WHEN 'business_to_tax_account' THEN 'Överföring till skattekonto för moms' WHEN 'owner_private_to_tax_account' THEN 'Privat betalning till skattekonto för moms' WHEN 'tax_account_to_business' THEN 'Överföring från skattekonto till företagets konto' ELSE 'Privat uttag från skattekonto' END||CASE WHEN p.id IS NULL THEN '' ELSE ' '||p.period_start::text||' - '||p.period_end::text END;
$f$;
CREATE FUNCTION public.vat_closing_facts_v1(v_period public.vat_periods) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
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
  IF v_nonzero_balance_count = 0 THEN
    RAISE EXCEPTION 'Momsperioden har momsaktivitet men alla relevanta momskonton är redan noll. Kontrollera perioden manuellt.'
      USING ERRCODE = '23514';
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
 IF v_closing_amount<>0 THEN rows:=rows||jsonb_build_array(jsonb_build_object('account_number','2650','debit',greatest(-v_closing_amount,0),'credit',greatest(v_closing_amount,0),'description','Momsavslut '||v_period.period_start::text||' - '||v_period.period_end::text)); END IF;
 RETURN jsonb_build_object('period',to_jsonb(v_period),'date',v_period.period_end,'amount',v_closing_amount,'rows',rows,'debit',v_total_debit,'credit',v_total_credit,'row_count',v_closing_scope_row_count,'nonzero_count',v_nonzero_balance_count,'transaction_created',v_closing_scope_row_count>0);END $f$;
CREATE FUNCTION public.vat_settle_facts_v1(p_vat_period_id uuid,p_event_date date,p_amount numeric) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE
  v_user_id uuid := auth.uid();
  v_existing public.tax_account_events%ROWTYPE;
  v_period public.vat_periods%ROWTYPE;
  v_closing_tx public.transactions%ROWTYPE;
  v_event_kind text;
  v_ver_nr integer;
  v_tx_id uuid;
  v_event_id uuid;
  v_cumulative_settled numeric;
  v_remaining_amount numeric;
  v_settlement_state text;
  v_replay_ver_nr integer;
BEGIN IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
  IF p_vat_period_id IS NULL THEN RAISE EXCEPTION 'Momsperiod saknas.' USING ERRCODE='22023'; END IF;

  IF p_event_date IS NULL THEN
    RAISE EXCEPTION 'Datum på skattekontot saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_event_date > current_date THEN
    RAISE EXCEPTION 'Datum på skattekontot kan inte vara i framtiden.'
      USING ERRCODE = '22023';
  END IF;

  IF p_amount IS NULL
     OR p_amount <= 0
     OR p_amount IS DISTINCT FROM round(p_amount, 2) THEN
    RAISE EXCEPTION 'Avräkningsbeloppet måste vara positivt och avrundat till två decimaler.'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.closed_years cy
    WHERE cy.user_id = v_user_id
      AND cy.year = extract(year from p_event_date)::integer
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from p_event_date)::integer
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.vat_periods vp
    WHERE vp.user_id = v_user_id
      AND vp.source = 'sololedger'
      AND vp.status IN ('closed', 'declared')
      AND p_event_date BETWEEN vp.period_start AND vp.period_end
  ) THEN
    RAISE EXCEPTION 'Avräkningsdatumet ligger i en stängd eller deklarerad momsperiod och kan inte användas.'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
    INTO v_period
  FROM public.vat_periods vp
  WHERE vp.id = p_vat_period_id
    AND vp.user_id = v_user_id
;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Momsperioden hittades inte eller tillhör inte dig.'
      USING ERRCODE = '42501';
  END IF;

  IF v_period.source <> 'sololedger' THEN
    RAISE EXCEPTION 'Endast SoloLedger-hanterade momsperioder kan avräknas.'
      USING ERRCODE = '23514';
  END IF;

  IF v_period.status <> 'declared' THEN
    RAISE EXCEPTION 'Endast deklarerade momsperioder kan avräknas (nuvarande status: %).',
      v_period.status
      USING ERRCODE = '23514';
  END IF;

  IF v_period.closing_amount IS NULL OR v_period.closing_amount = 0 THEN
    RAISE EXCEPTION 'Momsperioden har inget momsbelopp att avräkna.'
      USING ERRCODE = '23514';
  END IF;

  IF v_period.closing_transaction_id IS NULL THEN
    RAISE EXCEPTION 'Momsperiodens momsavslut saknas eller är inkonsekvent.'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
    INTO v_closing_tx
  FROM public.transactions t
  WHERE t.id = v_period.closing_transaction_id;

  IF NOT FOUND
     OR v_closing_tx.user_id IS DISTINCT FROM v_user_id
     OR v_closing_tx.source <> 'vat_closing'
     OR coalesce(v_closing_tx.booked, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Momsperiodens momsavslut saknas eller är inkonsekvent.'
      USING ERRCODE = '23514';
  END IF;

  v_event_kind :=
    CASE
      WHEN v_period.closing_amount > 0 THEN 'vat_debit'
      ELSE 'vat_credit'
    END;

  SELECT coalesce(sum(e.amount), 0)::numeric
    INTO v_cumulative_settled
  FROM public.tax_account_events e
  WHERE e.user_id = v_user_id
    AND e.vat_period_id = v_period.id;

  IF v_cumulative_settled + p_amount > abs(v_period.closing_amount) THEN
    RAISE EXCEPTION 'Avräkningen skulle överstiga momsperiodens kvarvarande belopp.'
      USING ERRCODE = '23514';
  END IF;


 RETURN jsonb_build_object('period',to_jsonb(v_period),'date',p_event_date,'amount',p_amount,'direction',v_event_kind,'role',NULL,'counter_account',NULL,'rows',public.vat_tax_rows_v1('settle',v_event_kind,NULL,p_amount,CASE WHEN v_event_kind='vat_debit' THEN 'Skatteverket debiterade moms på skattekontot' ELSE 'Skatteverket krediterade moms på skattekontot' END),'information',jsonb_build_object('total',abs(v_period.closing_amount),'registered',v_cumulative_settled,'remaining',abs(v_period.closing_amount)-coalesce(v_cumulative_settled,0)),'transaction_created',true);END $f$;
CREATE FUNCTION public.vat_move_facts_v1(p_movement_kind text,p_movement_date date,p_amount numeric,p_vat_period_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE
  v_user_id uuid := auth.uid();
  v_existing public.tax_account_movements%ROWTYPE;
  v_period public.vat_periods%ROWTYPE;
  v_payment_account_role text;
  v_counter_account_number text;
  v_description text;
  v_journal_description text;
  v_ver_nr integer;
  v_replay_ver_nr integer;
  v_tx_id uuid;
  v_movement_id uuid;
  v_cumulative_movement numeric := NULL;
  v_remaining_amount numeric := NULL;
  v_movement_state text := NULL;
BEGIN IF v_user_id IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;

  IF p_movement_date IS NULL THEN
    RAISE EXCEPTION 'Datum för överföringen saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_movement_date > current_date THEN
    RAISE EXCEPTION 'Datum för överföringen kan inte vara i framtiden.'
      USING ERRCODE = '22023';
  END IF;

  IF p_amount IS NULL
     OR p_amount <= 0
     OR p_amount IS DISTINCT FROM round(p_amount, 2) THEN
    RAISE EXCEPTION 'Beloppet måste vara positivt och avrundat till två decimaler.'
      USING ERRCODE = '22023';
  END IF;

  IF p_movement_kind NOT IN (
    'business_to_tax_account',
    'owner_private_to_tax_account',
    'tax_account_to_business',
    'tax_account_to_owner_private'
  ) THEN
    RAISE EXCEPTION 'Okänd skattekontorörelse.'
      USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM public.closed_years cy
    WHERE cy.user_id = v_user_id
      AND cy.year = extract(year from p_movement_date)::integer
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from p_movement_date)::integer
      USING ERRCODE = '23514';
  END IF;

  IF p_movement_kind IN ('business_to_tax_account', 'tax_account_to_business') THEN
    v_payment_account_role := 'business_payment_account';
  ELSIF p_movement_kind = 'owner_private_to_tax_account' THEN
    v_payment_account_role := 'owner_private_payment';
  ELSE
    v_payment_account_role := NULL;
    v_counter_account_number := '2013';
  END IF;

  IF v_payment_account_role IS NOT NULL THEN
    SELECT account_number
      INTO v_counter_account_number
    FROM public.company_payment_account_roles r
    WHERE r.user_id = v_user_id
      AND r.role = v_payment_account_role;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Betalningskonto för % är inte inställt.', v_payment_account_role
        USING ERRCODE = '23514';
    END IF;

    IF NOT public.payment_account_is_valid_for_payment_role(
      v_payment_account_role,
      v_counter_account_number
    ) THEN
      RAISE EXCEPTION 'Det konfigurerade betalningskontot är inte giltigt för skattekontorörelsen: %.', v_counter_account_number
        USING ERRCODE = '23514';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.accounts a
      WHERE a.user_id = v_user_id
        AND (
          a.debit_account = v_counter_account_number
          OR a.credit_account = v_counter_account_number
        )
    ) THEN
      RAISE EXCEPTION 'Det konfigurerade betalningskontot finns inte i användarens kontoplan: %.', v_counter_account_number
        USING ERRCODE = '23503';
    END IF;
  END IF;

  IF p_vat_period_id IS NOT NULL THEN
    SELECT *
      INTO v_period
    FROM public.vat_periods vp
    WHERE vp.id = p_vat_period_id
      AND vp.user_id = v_user_id
  ;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Momsperioden hittades inte eller tillhör inte dig.'
        USING ERRCODE = '42501';
    END IF;

    IF v_period.source <> 'sololedger' THEN
      RAISE EXCEPTION 'Endast SoloLedger-hanterade momsperioder kan kopplas till skattekontorörelser.'
        USING ERRCODE = '23514';
    END IF;

    IF v_period.status NOT IN ('closed', 'declared') THEN
      RAISE EXCEPTION 'Endast stängda eller deklarerade momsperioder kan kopplas till skattekontorörelser (nuvarande status: %).',
        v_period.status
        USING ERRCODE = '23514';
    END IF;

    IF v_period.closing_amount IS NULL OR v_period.closing_amount = 0 THEN
      RAISE EXCEPTION 'Momsperioden har inget momsbelopp att koppla överföringen till.'
        USING ERRCODE = '23514';
    END IF;

    IF (
      v_period.closing_amount > 0
      AND p_movement_kind NOT IN ('business_to_tax_account', 'owner_private_to_tax_account')
    )
    OR (
      v_period.closing_amount < 0
      AND p_movement_kind NOT IN ('tax_account_to_business', 'tax_account_to_owner_private')
    ) THEN
      RAISE EXCEPTION 'Överföringen stämmer inte med momsperiodens riktning.'
        USING ERRCODE = '23514';
    END IF;

    SELECT coalesce(sum(m.amount), 0)::numeric
      INTO v_cumulative_movement
    FROM public.tax_account_movements m
    WHERE m.user_id = v_user_id
      AND m.vat_period_id = v_period.id;

    IF v_cumulative_movement + p_amount > abs(v_period.closing_amount) THEN
      RAISE EXCEPTION 'Överföringen skulle överstiga momsperiodens kvarvarande belopp.'
        USING ERRCODE = '23514';
    END IF;
  END IF;


 RETURN jsonb_build_object('period',to_jsonb(v_period),'date',p_movement_date,'amount',p_amount,'direction',p_movement_kind,'role',v_payment_account_role,'counter_account',v_counter_account_number,'rows',public.vat_tax_rows_v1('move',p_movement_kind,v_counter_account_number,p_amount,public.vat_movement_description_v1(p_movement_kind,v_period)),'information',jsonb_build_object('total',abs(v_period.closing_amount),'registered',v_cumulative_movement,'remaining',abs(v_period.closing_amount)-coalesce(v_cumulative_movement,0)),'transaction_created',true);END $f$;
CREATE OR REPLACE FUNCTION public.close_vat_period_atomic_core_kan153_5t(p_vat_period_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();

  -- Read-only lock-domain discovery before any advisory lock.
  v_pre_user_id uuid;
  v_pre_period_start date;
  v_pre_period_end date;
  v_lock_dates date[] := ARRAY[]::date[];

  -- Authoritative row state after VAT advisory locks.
  v_period public.vat_periods%ROWTYPE;

  -- Protected activity/balance state.
  v_has_265_activity boolean := false;
  v_closing_scope_row_count integer := 0;
  v_nonzero_balance_count integer := 0;
  v_closing_amount numeric := 0;
  v_total_debit numeric := 0;
  v_total_credit numeric := 0;

  -- Closing write state.
  v_ver_nr integer;
  v_tx_id uuid;
  v_inserted_vat_rows integer := 0;
  v_inserted_total_rows integer := 0;
  v_written_debit numeric := 0;
  v_written_credit numeric := 0; f jsonb;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_vat_period_id IS NULL THEN
    RAISE EXCEPTION 'Momsperiod saknas.'
      USING ERRCODE = '22023';
  END IF;

  -- ------------------------------------------------------------
  -- Read-only lock-domain discovery.
  --
  -- We must know the calendar months to lock before taking any
  -- vat_periods row lock. The row is revalidated after locks.
  -- ------------------------------------------------------------
  SELECT
    vp.user_id,
    vp.period_start,
    vp.period_end
  INTO
    v_pre_user_id,
    v_pre_period_start,
    v_pre_period_end
  FROM public.vat_periods vp
  WHERE vp.id = p_vat_period_id
    AND vp.user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Momsperioden hittades inte eller tillhör inte dig.'
      USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(array_agg(month_start::date ORDER BY month_start), ARRAY[]::date[])
    INTO v_lock_dates
  FROM generate_series(
    date_trunc('month', v_pre_period_start)::date,
    date_trunc('month', v_pre_period_end)::date,
    interval '1 month'
  ) AS month_start;

  -- Global lock order:
  -- 1. All VAT month advisory locks, chronologically inside lock_vat_months().
  -- 2. Any other advisory locks.
  -- 3. Row locks.
  -- 4. Protected reads/writes and get_next_ver_nr().
  PERFORM public.lock_vat_months(v_user_id, v_lock_dates);

  -- ------------------------------------------------------------
  -- Authoritative row lock + lock-domain revalidation.
  -- ------------------------------------------------------------
  SELECT *
    INTO v_period
  FROM public.vat_periods vp
  WHERE vp.id = p_vat_period_id
    AND vp.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Momsperioden ändrades under stängningen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  IF v_period.user_id IS DISTINCT FROM v_pre_user_id
     OR v_period.period_start IS DISTINCT FROM v_pre_period_start
     OR v_period.period_end IS DISTINCT FROM v_pre_period_end THEN
    RAISE EXCEPTION 'Momsperiodens datum ändrades under stängningen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  -- ------------------------------------------------------------
  -- State and scope guards.
  -- ------------------------------------------------------------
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

  IF v_period.status = 'closed' THEN
    RETURN jsonb_build_object(
      'success', true,
      'already_closed', true,
      'vat_period_id', v_period.id,
      'status', v_period.status,
      'closing_amount', v_period.closing_amount,
      'closing_transaction_id', v_period.closing_transaction_id
    );
  END IF;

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
  f:=public.vat_closing_facts_v1(v_period);v_closing_scope_row_count:=(f->>'row_count')::integer;v_nonzero_balance_count:=(f->>'nonzero_count')::integer;v_closing_amount:=(f->>'amount')::numeric;v_total_debit:=(f->>'debit')::numeric;v_total_credit:=(f->>'credit')::numeric;
  -- No closing-scope activity: close the state only. No transaction and no
  -- ver_nr consumption.
  IF v_closing_scope_row_count = 0 THEN
    UPDATE public.vat_periods
    SET status = 'closed',
        closing_amount = 0,
        closing_transaction_id = NULL,
        updated_at = now()
    WHERE id = v_period.id
      AND user_id = v_user_id;

    RETURN jsonb_build_object(
      'success', true,
      'already_closed', false,
      'vat_period_id', v_period.id,
      'status', 'closed',
      'closing_amount', 0,
      'closing_transaction_id', NULL,
      'transaction_created', false
    );
  END IF;

  -- Activity exists, but all relevant account balances are already zero.
  -- This is not a normal closing candidate: creating fabricated 0/0 rows
  -- would hide the real history instead of documenting a closing.
  IF v_nonzero_balance_count = 0 THEN
    RAISE EXCEPTION 'Momsperioden har momsaktivitet men alla relevanta momskonton är redan noll. Kontrollera perioden manuellt.'
      USING ERRCODE = '23514';
  END IF;

  -- Internal accounting assertion before any ver_nr/write.
  IF v_total_debit IS DISTINCT FROM v_total_credit THEN
    RAISE EXCEPTION 'Momsavslutet balanserar inte (debet %, kredit %).',
      v_total_debit, v_total_credit
      USING ERRCODE = '23514';
  END IF;

  -- ------------------------------------------------------------
  -- Real VAT closing transaction.
  --
  -- transactions.amount follows the existing verification-summary
  -- pattern used by SIE import: total debit in the verification.
  -- ------------------------------------------------------------
  SELECT public.get_next_ver_nr(v_user_id)
    INTO v_ver_nr;

  IF v_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte generera verifikationsnummer för momsavslutet.';
  END IF;

  INSERT INTO public.transactions (
    user_id,
    date,
    description,
    amount,
    type,
    vat_rate,
    booked,
    source
  ) VALUES (
    v_user_id,
    v_period.period_end,
    'Momsavslut ' || v_period.period_start::text || ' - ' || v_period.period_end::text,
    v_total_debit,
    NULL,
    NULL,
    true,
    'vat_closing'
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id) SELECT v_tx_id,v_ver_nr,x.account_number,x.debit,x.credit,x.description,v_period.period_end,v_user_id FROM jsonb_to_recordset(f->'rows') x(account_number text,debit numeric,credit numeric,description text) WHERE account_number<>'2650';
  GET DIAGNOSTICS v_inserted_vat_rows = ROW_COUNT;

  IF v_inserted_vat_rows <> v_nonzero_balance_count THEN
    RAISE EXCEPTION 'Momsavslutet kunde inte skapa förväntade momsrader.'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id) SELECT v_tx_id,v_ver_nr,x.account_number,x.debit,x.credit,x.description,v_period.period_end,v_user_id FROM jsonb_to_recordset(f->'rows') x(account_number text,debit numeric,credit numeric,description text) WHERE account_number='2650';
  SELECT
    count(*)::integer,
    coalesce(sum(coalesce(je.debit, 0)), 0)::numeric,
    coalesce(sum(coalesce(je.credit, 0)), 0)::numeric
  INTO
    v_inserted_total_rows,
    v_written_debit,
    v_written_credit
  FROM public.journal_entries je
  WHERE je.transaction_id = v_tx_id
    AND je.user_id = v_user_id;

  IF v_inserted_total_rows = 0 THEN
    RAISE EXCEPTION 'Momsavslutet skapade inga journalrader.'
      USING ERRCODE = '23514';
  END IF;

  IF v_written_debit IS DISTINCT FROM v_written_credit THEN
    RAISE EXCEPTION 'Momsavslutets journalrader balanserar inte (debet %, kredit %).',
      v_written_debit, v_written_credit
      USING ERRCODE = '23514';
  END IF;

  UPDATE public.vat_periods
  SET status = 'closed',
      closing_amount = v_closing_amount,
      closing_transaction_id = v_tx_id,
      updated_at = now()
  WHERE id = v_period.id
    AND user_id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'already_closed', false,
    'vat_period_id', v_period.id,
    'status', 'closed',
    'closing_amount', v_closing_amount,
    'closing_transaction_id', v_tx_id,
    'transaction_created', true,
    'ver_nr', v_ver_nr
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.record_vat_settlement_atomic_core_kan153_5t(p_vat_period_id uuid, p_event_date date, p_amount numeric, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_existing public.tax_account_events%ROWTYPE;
  v_period public.vat_periods%ROWTYPE;
  v_closing_tx public.transactions%ROWTYPE;
  v_event_kind text;
  v_ver_nr integer;
  v_tx_id uuid;
  v_event_id uuid;
  v_cumulative_settled numeric;
  v_remaining_amount numeric;
  v_settlement_state text;
  v_replay_ver_nr integer;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_vat_period_id IS NULL THEN
    RAISE EXCEPTION 'Momsperiod saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency-nyckel saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_event_date IS NULL THEN
    RAISE EXCEPTION 'Datum på skattekontot saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_event_date > current_date THEN
    RAISE EXCEPTION 'Datum på skattekontot kan inte vara i framtiden.'
      USING ERRCODE = '22023';
  END IF;

  IF p_amount IS NULL
     OR p_amount <= 0
     OR p_amount IS DISTINCT FROM round(p_amount, 2) THEN
    RAISE EXCEPTION 'Avräkningsbeloppet måste vara positivt och avrundat till två decimaler.'
      USING ERRCODE = '22023';
  END IF;
  -- The settlement writes 2650, so use the same VAT-month lock domain before
  -- any row locks or protected accounting reads/writes.
  PERFORM public.lock_vat_months(v_user_id, ARRAY[p_event_date]::date[]);

  -- Serialize same-key attempts after the VAT lock and before row locks.
  PERFORM pg_advisory_xact_lock(
    hashtextextended(
      'sololedger:vat_settlement_idem:'
      || v_user_id::text
      || ':'
      || p_idempotency_key::text,
      0
    )
  );

  SELECT *
    INTO v_existing
  FROM public.tax_account_events e
  WHERE e.user_id = v_user_id
    AND e.idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.vat_period_id IS DISTINCT FROM p_vat_period_id
       OR v_existing.event_date IS DISTINCT FROM p_event_date
       OR v_existing.amount IS DISTINCT FROM p_amount THEN
      RAISE EXCEPTION 'Idempotency-nyckeln har redan använts med andra avräkningsuppgifter.'
        USING ERRCODE = '23505';
    END IF;

    SELECT min(je.ver_nr)
      INTO v_replay_ver_nr
    FROM public.journal_entries je
    WHERE je.user_id = v_user_id
      AND je.transaction_id = v_existing.transaction_id;

    SELECT *
      INTO v_period
    FROM public.vat_periods vp
    WHERE vp.id = v_existing.vat_period_id
      AND vp.user_id = v_user_id;

    SELECT coalesce(sum(e.amount), 0)::numeric
      INTO v_cumulative_settled
    FROM public.tax_account_events e
    WHERE e.user_id = v_user_id
      AND e.vat_period_id = v_existing.vat_period_id;

    v_remaining_amount := greatest(abs(v_period.closing_amount) - v_cumulative_settled, 0);
    v_settlement_state :=
      CASE
        WHEN v_cumulative_settled = 0 THEN 'unsettled'
        WHEN v_cumulative_settled = abs(v_period.closing_amount) THEN 'fully_settled'
        ELSE 'partially_settled'
      END;

    RETURN jsonb_build_object(
      'success', true,
      'idempotent_replay', true,
      'event_id', v_existing.id,
      'transaction_id', v_existing.transaction_id,
      'ver_nr', v_replay_ver_nr,
      'event_kind', v_existing.event_kind,
      'event_date', v_existing.event_date,
      'amount', v_existing.amount,
      'cumulative_settled', v_cumulative_settled,
      'remaining_amount', v_remaining_amount,
      'settlement_state', v_settlement_state
    );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years cy
    WHERE cy.user_id = v_user_id
      AND cy.year = extract(year from p_event_date)::integer
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from p_event_date)::integer
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.vat_periods vp
    WHERE vp.user_id = v_user_id
      AND vp.source = 'sololedger'
      AND vp.status IN ('closed', 'declared')
      AND p_event_date BETWEEN vp.period_start AND vp.period_end
  ) THEN
    RAISE EXCEPTION 'Avräkningsdatumet ligger i en stängd eller deklarerad momsperiod och kan inte användas.'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
    INTO v_period
  FROM public.vat_periods vp
  WHERE vp.id = p_vat_period_id
    AND vp.user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Momsperioden hittades inte eller tillhör inte dig.'
      USING ERRCODE = '42501';
  END IF;

  IF v_period.source <> 'sololedger' THEN
    RAISE EXCEPTION 'Endast SoloLedger-hanterade momsperioder kan avräknas.'
      USING ERRCODE = '23514';
  END IF;

  IF v_period.status <> 'declared' THEN
    RAISE EXCEPTION 'Endast deklarerade momsperioder kan avräknas (nuvarande status: %).',
      v_period.status
      USING ERRCODE = '23514';
  END IF;

  IF v_period.closing_amount IS NULL OR v_period.closing_amount = 0 THEN
    RAISE EXCEPTION 'Momsperioden har inget momsbelopp att avräkna.'
      USING ERRCODE = '23514';
  END IF;

  IF v_period.closing_transaction_id IS NULL THEN
    RAISE EXCEPTION 'Momsperiodens momsavslut saknas eller är inkonsekvent.'
      USING ERRCODE = '23514';
  END IF;

  SELECT *
    INTO v_closing_tx
  FROM public.transactions t
  WHERE t.id = v_period.closing_transaction_id;

  IF NOT FOUND
     OR v_closing_tx.user_id IS DISTINCT FROM v_user_id
     OR v_closing_tx.source <> 'vat_closing'
     OR coalesce(v_closing_tx.booked, false) IS NOT TRUE THEN
    RAISE EXCEPTION 'Momsperiodens momsavslut saknas eller är inkonsekvent.'
      USING ERRCODE = '23514';
  END IF;

  v_event_kind :=
    CASE
      WHEN v_period.closing_amount > 0 THEN 'vat_debit'
      ELSE 'vat_credit'
    END;

  SELECT coalesce(sum(e.amount), 0)::numeric
    INTO v_cumulative_settled
  FROM public.tax_account_events e
  WHERE e.user_id = v_user_id
    AND e.vat_period_id = v_period.id;

  IF v_cumulative_settled + p_amount > abs(v_period.closing_amount) THEN
    RAISE EXCEPTION 'Avräkningen skulle överstiga momsperiodens kvarvarande belopp.'
      USING ERRCODE = '23514';
  END IF;

  SELECT public.get_next_ver_nr(v_user_id)
    INTO v_ver_nr;

  IF v_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte generera verifikationsnummer för momsavräkningen.';
  END IF;

  INSERT INTO public.transactions (
    user_id,
    date,
    description,
    amount,
    type,
    vat_rate,
    booked,
    source
  ) VALUES (
    v_user_id,
    p_event_date,
    'Momsavräkning skattekonto ' || v_period.period_start::text || ' - ' || v_period.period_end::text,
    p_amount,
    NULL,
    NULL,
    true,
    'vat_settlement'
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id) SELECT v_tx_id,v_ver_nr,x.account_number,x.debit,x.credit,x.description,p_event_date,v_user_id FROM jsonb_to_recordset(public.vat_tax_rows_v1('settle',v_event_kind,NULL,p_amount,CASE WHEN v_event_kind='vat_debit' THEN 'Skatteverket debiterade moms på skattekontot' ELSE 'Skatteverket krediterade moms på skattekontot' END)) x(account_number text,debit numeric,credit numeric,description text);
  INSERT INTO public.tax_account_events (
    user_id,
    vat_period_id,
    transaction_id,
    event_kind,
    event_date,
    amount,
    idempotency_key
  ) VALUES (
    v_user_id,
    v_period.id,
    v_tx_id,
    v_event_kind,
    p_event_date,
    p_amount,
    p_idempotency_key
  )
  RETURNING id INTO v_event_id;

  v_cumulative_settled := v_cumulative_settled + p_amount;
  v_remaining_amount := greatest(abs(v_period.closing_amount) - v_cumulative_settled, 0);
  v_settlement_state :=
    CASE
      WHEN v_cumulative_settled = 0 THEN 'unsettled'
      WHEN v_cumulative_settled = abs(v_period.closing_amount) THEN 'fully_settled'
      ELSE 'partially_settled'
    END;

  RETURN jsonb_build_object(
    'success', true,
    'idempotent_replay', false,
    'event_id', v_event_id,
    'transaction_id', v_tx_id,
    'ver_nr', v_ver_nr,
    'event_kind', v_event_kind,
    'event_date', p_event_date,
    'amount', p_amount,
    'cumulative_settled', v_cumulative_settled,
    'remaining_amount', v_remaining_amount,
    'settlement_state', v_settlement_state
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.record_tax_account_movement_atomic_core_kan153_5t(p_movement_kind text, p_movement_date date, p_amount numeric, p_vat_period_id uuid, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_existing public.tax_account_movements%ROWTYPE;
  v_period public.vat_periods%ROWTYPE;
  v_payment_account_role text;
  v_counter_account_number text;
  v_description text;
  v_journal_description text;
  v_ver_nr integer;
  v_replay_ver_nr integer;
  v_tx_id uuid;
  v_movement_id uuid;
  v_cumulative_movement numeric := NULL;
  v_remaining_amount numeric := NULL;
  v_movement_state text := NULL;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_idempotency_key IS NULL THEN
    RAISE EXCEPTION 'Idempotency-nyckel saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_movement_date IS NULL THEN
    RAISE EXCEPTION 'Datum för överföringen saknas.'
      USING ERRCODE = '22023';
  END IF;

  IF p_movement_date > current_date THEN
    RAISE EXCEPTION 'Datum för överföringen kan inte vara i framtiden.'
      USING ERRCODE = '22023';
  END IF;

  IF p_amount IS NULL
     OR p_amount <= 0
     OR p_amount IS DISTINCT FROM round(p_amount, 2) THEN
    RAISE EXCEPTION 'Beloppet måste vara positivt och avrundat till två decimaler.'
      USING ERRCODE = '22023';
  END IF;

  IF p_movement_kind NOT IN (
    'business_to_tax_account',
    'owner_private_to_tax_account',
    'tax_account_to_business',
    'tax_account_to_owner_private'
  ) THEN
    RAISE EXCEPTION 'Okänd skattekontorörelse.'
      USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(
    hashtextextended(
      'sololedger:tax_account_movement_idem:'
      || v_user_id::text
      || ':'
      || p_idempotency_key::text,
      0
    )
  );

  SELECT *
    INTO v_existing
  FROM public.tax_account_movements m
  WHERE m.user_id = v_user_id
    AND m.idempotency_key = p_idempotency_key;

  IF FOUND THEN
    IF v_existing.movement_kind IS DISTINCT FROM p_movement_kind
       OR v_existing.movement_date IS DISTINCT FROM p_movement_date
       OR v_existing.amount IS DISTINCT FROM p_amount
       OR v_existing.vat_period_id IS DISTINCT FROM p_vat_period_id THEN
      RAISE EXCEPTION 'Idempotency-nyckeln har redan använts med andra överföringsuppgifter.'
        USING ERRCODE = '23505';
    END IF;

    SELECT min(je.ver_nr)
      INTO v_replay_ver_nr
    FROM public.journal_entries je
    WHERE je.user_id = v_user_id
      AND je.transaction_id = v_existing.transaction_id;

    IF v_existing.vat_period_id IS NOT NULL THEN
      SELECT *
        INTO v_period
      FROM public.vat_periods vp
      WHERE vp.id = v_existing.vat_period_id
        AND vp.user_id = v_user_id;

      SELECT coalesce(sum(m.amount), 0)::numeric
        INTO v_cumulative_movement
      FROM public.tax_account_movements m
      WHERE m.user_id = v_user_id
        AND m.vat_period_id = v_existing.vat_period_id;

      v_remaining_amount := greatest(abs(v_period.closing_amount) - v_cumulative_movement, 0);
      v_movement_state :=
        CASE
          WHEN v_cumulative_movement = 0 THEN 'unmoved'
          WHEN v_cumulative_movement = abs(v_period.closing_amount) THEN 'fully_moved'
          ELSE 'partially_moved'
        END;
    END IF;

    RETURN jsonb_build_object(
      'success', true,
      'idempotent_replay', true,
      'movement_id', v_existing.id,
      'transaction_id', v_existing.transaction_id,
      'ver_nr', v_replay_ver_nr,
      'vat_period_id', v_existing.vat_period_id,
      'movement_kind', v_existing.movement_kind,
      'movement_date', v_existing.movement_date,
      'amount', v_existing.amount,
      'payment_account_role', v_existing.payment_account_role,
      'counter_account_number', v_existing.counter_account_number,
      'cumulative_movement', v_cumulative_movement,
      'remaining_amount', v_remaining_amount,
      'movement_state', v_movement_state
    );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years cy
    WHERE cy.user_id = v_user_id
      AND cy.year = extract(year from p_movement_date)::integer
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from p_movement_date)::integer
      USING ERRCODE = '23514';
  END IF;

  IF p_movement_kind IN ('business_to_tax_account', 'tax_account_to_business') THEN
    v_payment_account_role := 'business_payment_account';
  ELSIF p_movement_kind = 'owner_private_to_tax_account' THEN
    v_payment_account_role := 'owner_private_payment';
  ELSE
    v_payment_account_role := NULL;
    v_counter_account_number := '2013';
  END IF;

  IF v_payment_account_role IS NOT NULL THEN
    SELECT account_number
      INTO v_counter_account_number
    FROM public.company_payment_account_roles r
    WHERE r.user_id = v_user_id
      AND r.role = v_payment_account_role;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Betalningskonto för % är inte inställt.', v_payment_account_role
        USING ERRCODE = '23514';
    END IF;

    IF NOT public.payment_account_is_valid_for_payment_role(
      v_payment_account_role,
      v_counter_account_number
    ) THEN
      RAISE EXCEPTION 'Det konfigurerade betalningskontot är inte giltigt för skattekontorörelsen: %.', v_counter_account_number
        USING ERRCODE = '23514';
    END IF;

    IF NOT EXISTS (
      SELECT 1
      FROM public.accounts a
      WHERE a.user_id = v_user_id
        AND (
          a.debit_account = v_counter_account_number
          OR a.credit_account = v_counter_account_number
        )
    ) THEN
      RAISE EXCEPTION 'Det konfigurerade betalningskontot finns inte i användarens kontoplan: %.', v_counter_account_number
        USING ERRCODE = '23503';
    END IF;
  END IF;

  IF p_vat_period_id IS NOT NULL THEN
    SELECT *
      INTO v_period
    FROM public.vat_periods vp
    WHERE vp.id = p_vat_period_id
      AND vp.user_id = v_user_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Momsperioden hittades inte eller tillhör inte dig.'
        USING ERRCODE = '42501';
    END IF;

    IF v_period.source <> 'sololedger' THEN
      RAISE EXCEPTION 'Endast SoloLedger-hanterade momsperioder kan kopplas till skattekontorörelser.'
        USING ERRCODE = '23514';
    END IF;

    IF v_period.status NOT IN ('closed', 'declared') THEN
      RAISE EXCEPTION 'Endast stängda eller deklarerade momsperioder kan kopplas till skattekontorörelser (nuvarande status: %).',
        v_period.status
        USING ERRCODE = '23514';
    END IF;

    IF v_period.closing_amount IS NULL OR v_period.closing_amount = 0 THEN
      RAISE EXCEPTION 'Momsperioden har inget momsbelopp att koppla överföringen till.'
        USING ERRCODE = '23514';
    END IF;

    IF (
      v_period.closing_amount > 0
      AND p_movement_kind NOT IN ('business_to_tax_account', 'owner_private_to_tax_account')
    )
    OR (
      v_period.closing_amount < 0
      AND p_movement_kind NOT IN ('tax_account_to_business', 'tax_account_to_owner_private')
    ) THEN
      RAISE EXCEPTION 'Överföringen stämmer inte med momsperiodens riktning.'
        USING ERRCODE = '23514';
    END IF;

    SELECT coalesce(sum(m.amount), 0)::numeric
      INTO v_cumulative_movement
    FROM public.tax_account_movements m
    WHERE m.user_id = v_user_id
      AND m.vat_period_id = v_period.id;

    IF v_cumulative_movement + p_amount > abs(v_period.closing_amount) THEN
      RAISE EXCEPTION 'Överföringen skulle överstiga momsperiodens kvarvarande belopp.'
        USING ERRCODE = '23514';
    END IF;
  END IF;

  SELECT public.get_next_ver_nr(v_user_id)
    INTO v_ver_nr;

  IF v_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte generera verifikationsnummer för skattekontorörelsen.';
  END IF;

  v_description:=public.vat_movement_description_v1(p_movement_kind,v_period);
  v_journal_description := v_description;

  INSERT INTO public.transactions (
    user_id,
    date,
    description,
    amount,
    type,
    vat_rate,
    booked,
    source
  ) VALUES (
    v_user_id,
    p_movement_date,
    v_description,
    p_amount,
    NULL,
    NULL,
    true,
    'tax_account_movement'
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id) SELECT v_tx_id,v_ver_nr,x.account_number,x.debit,x.credit,x.description,p_movement_date,v_user_id FROM jsonb_to_recordset(public.vat_tax_rows_v1('move',p_movement_kind,v_counter_account_number,p_amount,v_description)) x(account_number text,debit numeric,credit numeric,description text);
  INSERT INTO public.tax_account_movements (
    user_id,
    vat_period_id,
    transaction_id,
    movement_kind,
    movement_date,
    amount,
    payment_account_role,
    counter_account_number,
    idempotency_key
  ) VALUES (
    v_user_id,
    p_vat_period_id,
    v_tx_id,
    p_movement_kind,
    p_movement_date,
    p_amount,
    v_payment_account_role,
    v_counter_account_number,
    p_idempotency_key
  )
  RETURNING id INTO v_movement_id;

  IF p_vat_period_id IS NOT NULL THEN
    v_cumulative_movement := v_cumulative_movement + p_amount;
    v_remaining_amount := greatest(abs(v_period.closing_amount) - v_cumulative_movement, 0);
    v_movement_state :=
      CASE
        WHEN v_cumulative_movement = 0 THEN 'unmoved'
        WHEN v_cumulative_movement = abs(v_period.closing_amount) THEN 'fully_moved'
        ELSE 'partially_moved'
      END;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'idempotent_replay', false,
    'movement_id', v_movement_id,
    'transaction_id', v_tx_id,
    'ver_nr', v_ver_nr,
    'vat_period_id', p_vat_period_id,
    'movement_kind', p_movement_kind,
    'movement_date', p_movement_date,
    'amount', p_amount,
    'payment_account_role', v_payment_account_role,
    'counter_account_number', v_counter_account_number,
    'cumulative_movement', v_cumulative_movement,
    'remaining_amount', v_remaining_amount,
    'movement_state', v_movement_state
  );
END;
$function$
;
CREATE FUNCTION public.vat_review_locks_v1(a text,args jsonb,k uuid) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();p public.vat_periods;ds date[];prefix text;BEGIN
 PERFORM public.lock_accounting_year_boundary(u,false);
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF k IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas.' USING ERRCODE='22023'; END IF;
 IF a='close' THEN SELECT * INTO p FROM vat_periods WHERE user_id=u AND id=(args->>'p_vat_period_id')::uuid;SELECT array_agg(d::date ORDER BY d) INTO ds FROM generate_series(date_trunc('month',p.period_start),date_trunc('month',p.period_end),'1 month'::interval)d;PERFORM public.lock_vat_months(u,ds);prefix:='sololedger:vat_closing_review:';
 ELSIF a='settle' THEN PERFORM public.lock_vat_months(u,ARRAY[(args->>'p_event_date')::date]);prefix:='sololedger:vat_settlement_idem:';
 ELSIF a='move' THEN prefix:='sololedger:tax_account_movement_idem:';
 ELSE RAISE EXCEPTION 'Okänd momsåtgärd.' USING ERRCODE='22023'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(prefix||u::text||':'||k::text,0));END $f$;
CREATE FUNCTION public.vat_review_plan_v1(a text,args jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();p public.vat_periods;f jsonb;ctx jsonb;rows jsonb;signature text;role_name text;allowed text[];BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 allowed:=CASE a WHEN 'close' THEN ARRAY['p_vat_period_id'] WHEN 'settle' THEN ARRAY['p_vat_period_id','p_event_date','p_amount'] WHEN 'move' THEN ARRAY['p_vat_period_id','p_movement_kind','p_movement_date','p_amount'] END;
 IF allowed IS NULL OR jsonb_typeof(args) IS DISTINCT FROM 'object' OR (args-allowed)<>'{}'::jsonb THEN RAISE EXCEPTION 'Ogiltigt granskningsunderlag.' USING ERRCODE='22023'; END IF;
 SELECT * INTO p FROM vat_periods WHERE user_id=u AND id=(args->>'p_vat_period_id')::uuid;
 IF a='close' THEN
  IF p.id IS NULL THEN RAISE EXCEPTION 'Momsperioden hittades inte eller tillhör inte dig.' USING ERRCODE='42501'; END IF;
  f:=public.vat_closing_facts_v1(p);
  SELECT encode(sha256(convert_to(jsonb_build_object('journal',(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id),'[]') FROM journal_entries e WHERE e.user_id=u AND (e.date BETWEEN p.period_start AND p.period_end OR e.transaction_id IN(SELECT t.id FROM transactions t WHERE t.user_id=u AND t.import_batch_id IN(SELECT t2.import_batch_id FROM transactions t2 JOIN journal_entries j ON j.transaction_id=t2.id AND j.user_id=u WHERE t2.user_id=u AND j.date BETWEEN p.period_start AND p.period_end)))),
  'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id),'[]') FROM transactions t WHERE t.user_id=u AND (t.id IN(SELECT transaction_id FROM journal_entries WHERE user_id=u AND date BETWEEN p.period_start AND p.period_end) OR t.import_batch_id IN(SELECT t2.import_batch_id FROM transactions t2 JOIN journal_entries j ON j.transaction_id=t2.id AND j.user_id=u WHERE t2.user_id=u AND j.date BETWEEN p.period_start AND p.period_end))),
  'imports',(SELECT coalesce(jsonb_agg(to_jsonb(b) ORDER BY b.id),'[]') FROM import_batches b WHERE b.user_id=u AND b.id IN(SELECT t.import_batch_id FROM transactions t JOIN journal_entries j ON j.transaction_id=t.id AND j.user_id=u WHERE t.user_id=u AND j.date BETWEEN p.period_start AND p.period_end)))::text,'UTF8')),'hex') INTO signature;
  ctx:=jsonb_build_object('period',to_jsonb(p),'ledger_sha256',signature);
 ELSIF a='settle' THEN
  f:=public.vat_settle_facts_v1((args->>'p_vat_period_id')::uuid,(args->>'p_event_date')::date,(args->>'p_amount')::numeric);
  ctx:=jsonb_build_object('period',jsonb_build_object('id',p.id,'user_id',p.user_id,'period_start',p.period_start,'period_end',p.period_end,'source',p.source,'status',p.status,'closing_amount',p.closing_amount,'closing_transaction_id',p.closing_transaction_id));
 ELSE
  f:=public.vat_move_facts_v1(args->>'p_movement_kind',(args->>'p_movement_date')::date,(args->>'p_amount')::numeric,(args->>'p_vat_period_id')::uuid);
  role_name:=f->>'role';ctx:=jsonb_build_object('period',jsonb_build_object('id',p.id,'user_id',p.user_id,'period_start',p.period_start,'period_end',p.period_end,'source',p.source,'status',p.status,'closing_amount',p.closing_amount,'closing_transaction_id',p.closing_transaction_id),'payment_role',(SELECT to_jsonb(r) FROM company_payment_account_roles r WHERE r.user_id=u AND r.role=role_name),'accounts',(SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.id),'[]') FROM accounts x WHERE x.user_id=u AND (x.debit_account=f->>'counter_account' OR x.credit_account=f->>'counter_account')));
 END IF;
 ctx:=ctx||jsonb_build_object('user_id',u,'closed_years',(SELECT coalesce(jsonb_agg(year ORDER BY year),'[]') FROM closed_years WHERE user_id=u));rows:=f->'rows';
 RETURN jsonb_build_object('contract','vat-action-review-v1','version',1,'action',a,'input',args,'context',ctx,'period',CASE WHEN p.id IS NULL THEN NULL ELSE jsonb_build_object('id',p.id,'start',p.period_start,'end',p.period_end,'closing_amount',p.closing_amount) END,'date',f->'date','amount',f->'amount','direction',f->'direction','payment_role',f->'role','counter_account',f->'counter_account','transaction_created',f->'transaction_created','journal_rows',rows,'total_debit',(SELECT coalesce(sum((x->>'debit')::numeric),0) FROM jsonb_array_elements(rows)x),'total_credit',(SELECT coalesce(sum((x->>'credit')::numeric),0) FROM jsonb_array_elements(rows)x),'information',f->'information');END $f$;
CREATE FUNCTION public.preview_vat_action_review(p_action text,p_args jsonb) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$ SELECT public.vat_review_plan_v1(p_action,p_args); $f$;
CREATE FUNCTION public.confirm_vat_action_review(p_action text,p_args jsonb,p_key uuid,p_review_version integer,p_expected_review jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();old public.standard_booking_idempotency;req jsonb;actual jsonb;r jsonb;p public.vat_periods;role_name text;account text;BEGIN
 PERFORM public.vat_review_locks_v1(p_action,p_args,p_key);
 req:=jsonb_build_object('action',p_action,'args',p_args,'review_version',p_review_version,'expected_review',p_expected_review);
 SELECT * INTO old FROM standard_booking_idempotency WHERE user_id=u AND idempotency_key=p_key;
 IF FOUND THEN IF old.booking_kind<>'vat_action_review' OR old.request_payload IS DISTINCT FROM req THEN RAISE EXCEPTION 'Försöksnyckeln hör till annat underlag.' USING ERRCODE='23505'; END IF;RETURN old.result||jsonb_build_object('idempotent_replay',true);END IF;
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
 INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(u,p_key,'vat_action_review',req,r);RETURN r;END $f$;
CREATE FUNCTION public.get_vat_action_review_receipt(p_key uuid,p_request jsonb) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$ SELECT result FROM standard_booking_idempotency WHERE user_id=auth.uid() AND idempotency_key=p_key AND booking_kind='vat_action_review' AND request_payload=p_request; $f$;
CREATE OR REPLACE FUNCTION public.record_vat_settlement_atomic(p_vat_period_id uuid, p_event_date date, p_amount numeric, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE old public.standard_booking_idempotency;args jsonb:=jsonb_build_object('p_vat_period_id',p_vat_period_id,'p_event_date',p_event_date,'p_amount',p_amount);BEGIN PERFORM public.vat_review_locks_v1('settle',args,p_idempotency_key);SELECT * INTO old FROM standard_booking_idempotency WHERE user_id=auth.uid() AND idempotency_key=p_idempotency_key AND booking_kind='vat_action_review';IF FOUND THEN IF old.request_payload IS DISTINCT FROM jsonb_build_object('action','settle','args',args,'legacy',true) THEN RAISE EXCEPTION 'Nyckeln hör till ett granskat försök. Återuppta samma försök.' USING ERRCODE='23514';END IF;RETURN old.result||jsonb_build_object('idempotent_replay',true);END IF;RETURN public.record_vat_settlement_atomic_core_kan153_5t(p_vat_period_id,p_event_date,p_amount,p_idempotency_key);END $function$;
CREATE OR REPLACE FUNCTION public.record_tax_account_movement_atomic(p_movement_kind text, p_movement_date date, p_amount numeric, p_vat_period_id uuid, p_idempotency_key uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE old public.standard_booking_idempotency;args jsonb:=jsonb_build_object('p_vat_period_id',p_vat_period_id,'p_movement_kind',p_movement_kind,'p_movement_date',p_movement_date,'p_amount',p_amount);BEGIN PERFORM public.vat_review_locks_v1('move',args,p_idempotency_key);SELECT * INTO old FROM standard_booking_idempotency WHERE user_id=auth.uid() AND idempotency_key=p_idempotency_key AND booking_kind='vat_action_review';IF FOUND THEN IF old.request_payload IS DISTINCT FROM jsonb_build_object('action','move','args',args,'legacy',true) THEN RAISE EXCEPTION 'Nyckeln hör till ett granskat försök. Återuppta samma försök.' USING ERRCODE='23514';END IF;RETURN old.result||jsonb_build_object('idempotent_replay',true);END IF;RETURN public.record_tax_account_movement_atomic_core_kan153_5t(p_movement_kind,p_movement_date,p_amount,p_vat_period_id,p_idempotency_key);END $function$;
CREATE OR REPLACE FUNCTION public.close_vat_period_atomic(p_vat_period_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN RETURN public.close_vat_period_atomic_core_kan153_5t(p_vat_period_id);END $function$;
CREATE FUNCTION public.resolve_legacy_vat_attempt(p_action text,p_args jsonb,p_key uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();req jsonb:=jsonb_build_object('action',p_action,'args',p_args,'legacy',true);old public.standard_booking_idempotency;r jsonb;found_native boolean;BEGIN
 IF p_action NOT IN ('settle','move') THEN RAISE EXCEPTION 'Okänt äldre försök.' USING ERRCODE='22023'; END IF;PERFORM public.vat_review_locks_v1(p_action,p_args,p_key);
 SELECT * INTO old FROM standard_booking_idempotency WHERE user_id=u AND idempotency_key=p_key;IF FOUND THEN IF old.booking_kind<>'vat_action_review' OR old.request_payload IS DISTINCT FROM req THEN RAISE EXCEPTION 'Försöksnyckeln hör till annat underlag.' USING ERRCODE='23505'; END IF;RETURN old.result||jsonb_build_object('idempotent_replay',true);END IF;
 IF p_action='settle' THEN
  SELECT EXISTS(SELECT 1 FROM tax_account_events WHERE user_id=u AND idempotency_key=p_key) INTO found_native;
  IF found_native THEN r:=public.record_vat_settlement_atomic_core_kan153_5t((p_args->>'p_vat_period_id')::uuid,(p_args->>'p_event_date')::date,(p_args->>'p_amount')::numeric,p_key);END IF;
 ELSE SELECT EXISTS(SELECT 1 FROM tax_account_movements WHERE user_id=u AND idempotency_key=p_key) INTO found_native;IF found_native THEN r:=public.record_tax_account_movement_atomic_core_kan153_5t(p_args->>'p_movement_kind',(p_args->>'p_movement_date')::date,(p_args->>'p_amount')::numeric,(p_args->>'p_vat_period_id')::uuid,p_key);END IF;END IF;
 IF NOT found_native THEN r:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'message','Det äldre försöket är nu säkert avslutat utan ny bokföring. Inget genomfört resultat hittades för denna nyckel. Sena anrop är spärrade.');END IF;
 r:=r||jsonb_build_object('review_contract','vat-action-review-v1','attempt_user',u,'attempt_key',p_key,'attempt_request',req);INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(u,p_key,'vat_action_review',req,r);RETURN r;END $f$;
REVOKE ALL ON FUNCTION public.vat_tax_rows_v1(text,text,text,numeric,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.vat_movement_description_v1(text,vat_periods) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.vat_closing_facts_v1(vat_periods) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.vat_settle_facts_v1(uuid,date,numeric) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.vat_move_facts_v1(text,date,numeric,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.close_vat_period_atomic_core_kan153_5t(uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.record_vat_settlement_atomic_core_kan153_5t(uuid,date,numeric,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.record_tax_account_movement_atomic_core_kan153_5t(text,date,numeric,uuid,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.vat_review_locks_v1(text,jsonb,uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.vat_review_plan_v1(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.preview_vat_action_review(text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.confirm_vat_action_review(text,jsonb,uuid,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.get_vat_action_review_receipt(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.resolve_legacy_vat_attempt(text,jsonb,uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_vat_action_review(text,jsonb) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.confirm_vat_action_review(text,jsonb,uuid,integer,jsonb) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_vat_action_review_receipt(uuid,jsonb) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.resolve_legacy_vat_attempt(text,jsonb,uuid) TO authenticated,service_role;
COMMIT;
