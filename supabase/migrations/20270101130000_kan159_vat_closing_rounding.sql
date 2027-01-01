-- KAN-159: reviewed zero closing, opening-VAT stop, whole-krona liability.
-- Historical periods/data are not rewritten. Existing locking, receipts and
-- write cores retain their authorization boundaries. No new table/source.
DO $preimage$ BEGIN
  IF encode(sha256(convert_to(pg_get_functiondef('public.vat_closing_facts_v1(vat_periods)'::regprocedure),'UTF8')),'hex') IS DISTINCT FROM '3d75a88a3cd7c966d758ae206a0dab38edd86b59ea227a3888e0e75ba1c6fb27'
    OR encode(sha256(convert_to(pg_get_functiondef('public.close_vat_period_atomic_core_kan153_5t(uuid)'::regprocedure),'UTF8')),'hex') IS DISTINCT FROM '2c13b6d136f1d281ca1da11e72e00273aade34e47c306c27cf0146b356ff85e6'
    OR to_regprocedure('public.vat_legacy_sales_bases_valid_v1(vat_periods)') IS NOT NULL
    OR to_regprocedure('public.vat_zero_activity_is_paired_v1(vat_periods)') IS NOT NULL THEN
    RAISE EXCEPTION 'KAN159: oväntad funktionsversion; ingen ändring får göras.' USING ERRCODE='23514';
  END IF;
END $preimage$;
CREATE OR REPLACE FUNCTION public.vat_legacy_sales_bases_valid_v1(p public.vat_periods)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $sales$
 WITH candidates AS (
   SELECT DISTINCT t.id FROM transactions t JOIN journal_entries e ON e.transaction_id=t.id AND e.user_id=t.user_id
   WHERE t.user_id=auth.uid() AND t.user_id=p.user_id AND (t.source IS NULL OR t.source IN ('manual','sie_import','sie_import_undo'))
     AND e.date BETWEEN p.period_start AND p.period_end AND left(e.account_number,3) IN ('261','262','263')
     AND NOT EXISTS(SELECT 1 FROM journal_entries other WHERE other.transaction_id=t.id AND other.user_id=t.user_id AND other.account_number LIKE '265%')
 ), checked AS (
   SELECT e.transaction_id,
     coalesce(bool_and(coalesce(e.date BETWEEN p.period_start AND p.period_end,false)
       AND e.debit>=0 AND e.credit>=0 AND NOT(e.debit>0 AND e.credit>0)
       AND e.account_number ~ '^(30[0-9]{2}|31[0-9]{2}|19[0-9]{2}|1510|2018|2611|2621|2631)$'),false)
     AND sum(e.debit-e.credit)=0
     AND count(*) FILTER(WHERE e.account_number ~ '^(30|31)[0-9]{2}$')>0
     AND count(DISTINCT e.account_number) FILTER(WHERE left(e.account_number,3) IN ('261','262','263'))=1
     AND sum(CASE WHEN left(e.account_number,3) IN ('261','262','263') THEN e.credit-e.debit ELSE 0 END)
       =round(sum(CASE WHEN e.account_number ~ '^(30|31)[0-9]{2}$' THEN e.credit-e.debit ELSE 0 END)
         *max(CASE e.account_number WHEN '2611' THEN 0.25 WHEN '2621' THEN 0.12 WHEN '2631' THEN 0.06 ELSE 0 END),2) valid
   FROM journal_entries e JOIN candidates c ON c.id=e.transaction_id WHERE e.user_id=auth.uid() GROUP BY e.transaction_id
 ) SELECT auth.uid() IS NOT NULL AND p.user_id=auth.uid() AND NOT EXISTS(SELECT 1 FROM checked WHERE valid IS NOT TRUE);
$sales$;
REVOKE ALL ON FUNCTION public.vat_legacy_sales_bases_valid_v1(public.vat_periods) FROM PUBLIC,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION public.vat_zero_activity_is_paired_v1(p public.vat_periods)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $paired$
 WITH candidates AS (
   SELECT DISTINCT t.id,t.source,t.booked FROM transactions t JOIN journal_entries e
     ON e.transaction_id=t.id AND e.user_id=t.user_id
   WHERE t.user_id=auth.uid() AND t.user_id=p.user_id AND e.date BETWEEN p.period_start AND p.period_end
     AND public.vat_account_is_close_balance_participant(e.account_number)
 ), entries AS (
   SELECT e.* FROM journal_entries e JOIN candidates c ON c.id=e.transaction_id WHERE e.user_id=auth.uid()
 ), checks AS (
   SELECT c.id,coalesce(c.booked,false) AND c.source IN ('manual','sie_import','sie_import_undo','customer_invoice','supplier_invoice')
     AND coalesce(bool_and(coalesce(e.date BETWEEN p.period_start AND p.period_end,false)
       AND e.debit>=0 AND e.credit>=0 AND NOT(e.debit>0 AND e.credit>0)),false)
     AND sum(e.debit-e.credit)=0 valid
   FROM candidates c JOIN entries e ON e.transaction_id=c.id GROUP BY c.id,c.source,c.booked
 ), balances AS (
   SELECT transaction_id,account_number,sum(debit-credit)::numeric balance FROM entries GROUP BY 1,2 HAVING sum(debit-credit)<>0
 ), signatures AS (
   SELECT transaction_id,jsonb_agg(jsonb_build_array(account_number,balance) ORDER BY account_number) forward,
     jsonb_agg(jsonb_build_array(account_number,-balance) ORDER BY account_number) inverse
   FROM balances GROUP BY 1
 ), counts AS (SELECT forward,inverse,count(*) n FROM signatures GROUP BY 1,2)
 SELECT auth.uid() IS NOT NULL AND p.user_id=auth.uid() AND EXISTS(SELECT 1 FROM candidates)
   AND NOT EXISTS(SELECT 1 FROM checks WHERE valid IS NOT TRUE)
   AND (SELECT count(*) FROM candidates)=(SELECT count(*) FROM signatures)
   AND NOT EXISTS(SELECT 1 FROM counts a LEFT JOIN counts b ON b.forward=a.inverse WHERE b.n IS DISTINCT FROM a.n);
$paired$;
REVOKE ALL ON FUNCTION public.vat_zero_activity_is_paired_v1(public.vat_periods) FROM PUBLIC,anon,authenticated,service_role;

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
CREATE OR REPLACE FUNCTION public.close_vat_period_atomic_core_kan153_5t(p_vat_period_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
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
  IF v_closing_scope_row_count = 0 OR v_nonzero_balance_count = 0 THEN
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
  -- Zero activity has already been checked by the shared read-only facts.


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

  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id) SELECT v_tx_id,v_ver_nr,x.account_number,x.debit,x.credit,x.description,v_period.period_end,v_user_id FROM jsonb_to_recordset(f->'rows') x(account_number text,debit numeric,credit numeric,description text) WHERE account_number NOT IN ('2650','3740');
  GET DIAGNOSTICS v_inserted_vat_rows = ROW_COUNT;

  IF v_inserted_vat_rows <> v_nonzero_balance_count THEN
    RAISE EXCEPTION 'Momsavslutet kunde inte skapa förväntade momsrader.'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id) SELECT v_tx_id,v_ver_nr,x.account_number,x.debit,x.credit,x.description,v_period.period_end,v_user_id FROM jsonb_to_recordset(f->'rows') x(account_number text,debit numeric,credit numeric,description text) WHERE account_number IN ('2650','3740');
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
REVOKE ALL ON FUNCTION public.vat_closing_facts_v1(public.vat_periods) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.close_vat_period_atomic_core_kan153_5t(uuid) FROM PUBLIC,anon,authenticated,service_role;
