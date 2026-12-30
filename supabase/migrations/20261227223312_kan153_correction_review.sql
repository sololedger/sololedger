BEGIN;
DO $pre$ BEGIN
IF md5(pg_get_functiondef('create_correction_transaction_atomic(uuid)'::regprocedure))<>'b867155c4526813d0cba46f959e5eda0' THEN RAISE EXCEPTION 'Stale create_correction_transaction_atomic'; END IF;
IF md5(pg_get_functiondef('correction_year_attempt_internal_kan153(uuid,text,jsonb,text)'::regprocedure))<>'5dcd3a8ec8fd25fe6ed1c4dce07ac481' THEN RAISE EXCEPTION 'Stale correction_year_attempt_internal_kan153'; END IF;
IF md5(pg_get_functiondef('guard_legacy_correction_year_kan153()'::regprocedure))<>'b7043ebbb812f2155e16b7eba070ae76' THEN RAISE EXCEPTION 'Stale guard_legacy_correction_year_kan153'; END IF;
END $pre$;
-- Nonwaiting shared year gate on every mutation of binding facts, including
-- INSERT/DELETE and ownership changes. An exclusive reviewed correction freezes
-- absence/predicates as well as existing rows. Native year-first lock order stays.
CREATE FUNCTION public.guard_correction_review_facts_v1() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid; ids uuid[]:=ARRAY[]::uuid[];BEGIN
 IF TG_OP<>'DELETE' THEN ids:=array_append(ids,NEW.user_id); END IF;
 IF TG_OP<>'INSERT' THEN ids:=array_append(ids,OLD.user_id); END IF;
 FOR u IN SELECT DISTINCT x FROM unnest(ids)x WHERE x IS NOT NULL ORDER BY x LOOP
  IF NOT pg_try_advisory_xact_lock_shared(hashtextextended('sololedger:accounting_year_boundary:'||u::text,0)) THEN RAISE EXCEPTION 'Bokföringsunderlaget granskas eller låses. Försök igen när åtgärden är klar.' USING ERRCODE='40001'; END IF;
 END LOOP;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;END $f$;
CREATE TRIGGER aa_correction_review_facts_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.transactions FOR EACH ROW EXECUTE FUNCTION public.guard_correction_review_facts_v1();
CREATE TRIGGER aa_correction_review_facts_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.journal_entries FOR EACH ROW EXECUTE FUNCTION public.guard_correction_review_facts_v1();
CREATE TRIGGER aa_correction_review_facts_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.ne_sales_classifications FOR EACH ROW EXECUTE FUNCTION public.guard_correction_review_facts_v1();
CREATE TRIGGER aa_correction_review_facts_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.vat_periods FOR EACH ROW EXECUTE FUNCTION public.guard_correction_review_facts_v1();
CREATE TRIGGER aa_correction_review_facts_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.closed_years FOR EACH ROW EXECUTE FUNCTION public.guard_correction_review_facts_v1();
CREATE OR REPLACE FUNCTION public.correction_facts_v1(p_original_tx_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();

  v_original public.transactions%ROWTYPE;
  v_reversal public.transactions%ROWTYPE;

  v_original_ver_nr integer;
  v_reversal_ver_nr integer;

  v_correction_date date;
  v_next_ver_nr integer;
  v_next_reversal_ver_nr integer;

  v_corr_tx_id uuid;
  v_corr_reversal_tx_id uuid;

  v_entry_count integer;
  v_distinct_ver_count integer;
  v_reversal_found boolean := false;

  -- 3B.5a: read-only pre-scan + VAT concurrency state
  v_pre_original public.transactions%ROWTYPE;
  v_pre_reversal public.transactions%ROWTYPE;
  v_pre_reversal_found boolean := false;
  v_pre_original_vat_relevant boolean := false;
  v_pre_reversal_vat_relevant boolean := false;
  v_original_vat_relevant boolean := false;
  v_reversal_vat_relevant boolean := false;
  v_guard_date date;
  v_locked_vat_dates date[] := ARRAY[]::date[];
  v_actual_vat_dates date[] := ARRAY[]::date[];
  v_matching_vat_periods integer := 0;
  v_blocking_vat_periods integer := 0;
  v_sie_dates date[] := ARRAY[]::date[];
  v_pre_sie_ids uuid[] := ARRAY[]::uuid[];
  v_sie_ids uuid[] := ARRAY[]::uuid[];
  v_sie_row record;
  v_sie_period_ok boolean;
  -- KAN-124: native correction package, separate from the SIE lock contract.
  v_pre_a2_ids uuid[] := ARRAY[]::uuid[];
  v_pre_a2_targets date[] := ARRAY[]::date[];
  v_a2_ids uuid[] := ARRAY[]::uuid[];
  v_a2_targets date[] := ARRAY[]::date[];
  v_a2_actual_dates date[] := ARRAY[]::date[];
  v_pre_a2_fingerprint text;
  v_a2_fingerprint text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_original_tx_id IS NULL THEN
    RAISE EXCEPTION 'Originaltransaktion saknas.'
      USING ERRCODE = '22023';
  END IF;

  -- ── READ-ONLY PRE-SCAN ───────────────────────────────────────
  -- We must know every VAT-relevant correction month before taking any
  -- transaction row lock. Global order:
  -- VAT advisory locks -> other advisory locks -> row locks -> writes.
  SELECT *
    INTO v_pre_original
  FROM public.transactions
  WHERE id = p_original_tx_id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kunde inte hämta originaltransaktionen.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Fast fail before VAT advisory locks. The post-lock guard below remains
  -- authoritative for concurrency, but this keeps impossible system
  -- verification corrections out of the lock path.
  IF v_pre_original.source = 'vat_closing' THEN
    RAISE EXCEPTION 'Momsavslut är systemverifikationer och kan inte korrigeras.'
      USING ERRCODE = '23514';
  END IF;

  v_correction_date := greatest(current_date, v_pre_original.date);

  SELECT EXISTS (
    SELECT 1
    FROM public.journal_entries e
    WHERE e.transaction_id = p_original_tx_id
      AND e.user_id = v_user_id
      AND public.vat_concurrency_account(e.account_number)
  )
  INTO v_pre_original_vat_relevant;

  IF v_pre_original_vat_relevant THEN
    v_locked_vat_dates := array_append(v_locked_vat_dates, v_correction_date);
  END IF;

  -- KAN-71: SIE original JOURNAL dates also share the VAT close lock domain.
  -- All 26xx rows matter, including accounts not in the older helper.
  v_pre_sie_ids := public.sie_correction_lineage(v_user_id, p_original_tx_id);
  IF cardinality(v_pre_sie_ids) > 0 THEN
    SELECT coalesce(array_agg(DISTINCT e.date), ARRAY[]::date[]) INTO v_sie_dates
    FROM public.journal_entries e
    WHERE e.transaction_id = ANY(v_pre_sie_ids) AND e.user_id = v_user_id
      AND e.account_number LIKE '26%';
    IF cardinality(v_sie_dates) > 0 THEN
      v_locked_vat_dates := v_locked_vat_dates || v_sie_dates || ARRAY[v_correction_date];
    END IF;
  END IF;

  IF v_pre_original.periodization_group_id IS NOT NULL
     AND coalesce(v_pre_original.is_periodized_reversal, false) = false THEN

    SELECT *
      INTO v_pre_reversal
    FROM public.transactions
    WHERE periodization_group_id = v_pre_original.periodization_group_id
      AND is_periodized_reversal = true
      AND user_id = v_user_id
    LIMIT 1;

    v_pre_reversal_found := FOUND;

    IF v_pre_reversal_found THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.journal_entries e
        WHERE e.transaction_id = v_pre_reversal.id
          AND e.user_id = v_user_id
          AND public.vat_concurrency_account(e.account_number)
      )
      INTO v_pre_reversal_vat_relevant;

      IF v_pre_reversal_vat_relevant THEN
        v_locked_vat_dates := array_append(v_locked_vat_dates, v_pre_reversal.date);
      END IF;
    END IF;
  END IF;

  -- KAN-124: lock native original months as well as target months.
  IF cardinality(v_pre_sie_ids)=0 THEN
    v_pre_a2_ids:=ARRAY[v_pre_original.id];
    v_pre_a2_targets:=ARRAY[v_correction_date];
    IF v_pre_reversal_found THEN
      v_pre_a2_ids:=array_append(v_pre_a2_ids,v_pre_reversal.id);
      v_pre_a2_targets:=array_append(v_pre_a2_targets,v_pre_reversal.date);
    END IF;
    SELECT md5(coalesce(jsonb_agg(jsonb_build_array(t.id,t.date,t.source,t.amount,t.type,t.vat_rate,t.is_correction,t.corrects_ver_nr,t.periodization_group_id,t.is_periodized_reversal,e.id,e.date,e.account_number,e.debit,e.credit,e.ver_nr) ORDER BY t.id,e.id)::text,''))
    INTO v_pre_a2_fingerprint
    FROM public.transactions t LEFT JOIN public.journal_entries e ON e.transaction_id=t.id AND e.user_id=t.user_id
    WHERE t.user_id=v_user_id AND t.id=ANY(v_pre_a2_ids);
    SELECT coalesce(array_agg(DISTINCT d),ARRAY[]::date[])
    INTO v_a2_actual_dates
    FROM unnest(v_pre_a2_ids,v_pre_a2_targets) AS package(tx_id,target_date)
    JOIN public.transactions t ON t.id=package.tx_id AND t.user_id=v_user_id
    JOIN public.journal_entries e ON e.transaction_id=t.id AND e.user_id=v_user_id
    CROSS JOIN LATERAL unnest(ARRAY[e.date,t.date,package.target_date]) AS ds(d)
    WHERE (e.account_number LIKE '261%' OR e.account_number LIKE '262%' OR e.account_number LIKE '263%' OR e.account_number LIKE '264%')
      AND coalesce(e.debit,0)-coalesce(e.credit,0)<>0;
    v_locked_vat_dates:=v_locked_vat_dates||v_a2_actual_dates;
  END IF;

  -- Acquire all VAT month locks in one call. lock_vat_months() deduplicates
  -- calendar months and acquires them in chronological order.
  IF coalesce(array_length(v_locked_vat_dates, 1), 0) > 0 THEN
  END IF;

  -- ── AUTHORITATIVE ROW LOCKS + REVALIDATION ───────────────────
  -- Only after VAT advisory locks are held may we take transaction row locks.
  SELECT *
    INTO v_original
  FROM public.transactions
  WHERE id = p_original_tx_id
    AND user_id = v_user_id
  ;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kunde inte hämta originaltransaktionen.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Authoritative guard after the row lock. This is the real integrity check
  -- if source was changed by a privileged concurrent path after the pre-scan.
  IF v_original.source = 'vat_closing' THEN
    RAISE EXCEPTION 'Momsavslut är systemverifikationer och kan inte korrigeras.'
      USING ERRCODE = '23514';
  END IF;

  -- Fields that determine correction date / linked reversal must still match
  -- the pre-scan. If not, fail closed rather than acquiring a new VAT lock
  -- after a row lock.
  IF v_original.source IS DISTINCT FROM v_pre_original.source
     OR v_original.date IS DISTINCT FROM v_pre_original.date
     OR v_original.periodization_group_id IS DISTINCT FROM v_pre_original.periodization_group_id
     OR coalesce(v_original.is_periodized_reversal, false)
        IS DISTINCT FROM coalesce(v_pre_original.is_periodized_reversal, false) THEN
    RAISE EXCEPTION
      'Originaltransaktionen ändrades under korrigeringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  v_correction_date := greatest(current_date, v_original.date);

  -- Server-side year lock for the actual correction date.
  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = extract(year from v_correction_date)::int
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from v_correction_date)::int
      USING ERRCODE = '23514';
  END IF;

  -- Original journal must still be complete and unambiguous.
  SELECT
    count(*),
    count(DISTINCT ver_nr),
    min(ver_nr)
  INTO
    v_entry_count,
    v_distinct_ver_count,
    v_original_ver_nr
  FROM public.journal_entries
  WHERE transaction_id = p_original_tx_id
    AND user_id = v_user_id;

  IF v_entry_count = 0 OR v_original_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte hämta originalbokföringen.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_distinct_ver_count <> 1 THEN
    RAISE EXCEPTION
      'Originaltransaktionen har inkonsekventa verifikationsnummer och kan inte korrigeras.'
      USING ERRCODE = '23514';
  END IF;

  -- Friendly post-lock duplicate guard. The unique partial index
  -- transactions_one_correction_per_original remains the final DB invariant.
  -- This check runs only after the original transaction row is locked, so two
  -- concurrent corrections of the same original serialize before this read.
  IF EXISTS (
    SELECT 1
    FROM public.transactions t
    WHERE t.user_id = v_user_id
      AND coalesce(t.is_correction, false) = true
      AND t.corrects_ver_nr = v_original_ver_nr
  ) THEN
    RAISE EXCEPTION
      'VER-% har redan korrigerats och kan inte korrigeras igen.',
      v_original_ver_nr
      USING ERRCODE = '23514';
  END IF;

  -- Recompute VAT relevance after the authoritative row lock.
  SELECT EXISTS (
    SELECT 1
    FROM public.journal_entries e
    WHERE e.transaction_id = p_original_tx_id
      AND e.user_id = v_user_id
      AND public.vat_concurrency_account(e.account_number)
  )
  INTO v_original_vat_relevant;

  IF v_original_vat_relevant THEN
    v_actual_vat_dates := array_append(v_actual_vat_dates, v_correction_date);
  END IF;

  -- If original is the first half of a periodization, lock and correct the
  -- linked reversal in the same DB transaction, preserving existing behavior.
  IF v_original.periodization_group_id IS NOT NULL
     AND coalesce(v_original.is_periodized_reversal, false) = false THEN

    SELECT *
      INTO v_reversal
    FROM public.transactions
    WHERE periodization_group_id = v_original.periodization_group_id
      AND is_periodized_reversal = true
      AND user_id = v_user_id
    LIMIT 1
    ;

    v_reversal_found := FOUND;

    IF v_reversal_found IS DISTINCT FROM v_pre_reversal_found
       OR (
         v_reversal_found
         AND (
           v_reversal.id IS DISTINCT FROM v_pre_reversal.id
           OR v_reversal.date IS DISTINCT FROM v_pre_reversal.date
         )
       ) THEN
      RAISE EXCEPTION
        'Periodiseringens vändningsverifikation ändrades under korrigeringen. Försök igen.'
        USING ERRCODE = '40001';
    END IF;

    IF v_reversal_found THEN
      IF EXISTS (
        SELECT 1
        FROM public.closed_years
        WHERE user_id = v_user_id
          AND year = extract(year from v_reversal.date)::int
      ) THEN
        RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
          extract(year from v_reversal.date)::int
          USING ERRCODE = '23514';
      END IF;

      SELECT
        count(*),
        count(DISTINCT ver_nr),
        min(ver_nr)
      INTO
        v_entry_count,
        v_distinct_ver_count,
        v_reversal_ver_nr
      FROM public.journal_entries
      WHERE transaction_id = v_reversal.id
        AND user_id = v_user_id;

      IF v_entry_count = 0 OR v_reversal_ver_nr IS NULL THEN
        RAISE EXCEPTION 'Kunde inte hämta vändningsverifikatets journalposter.'
          USING ERRCODE = 'P0002';
      END IF;

      IF v_distinct_ver_count <> 1 THEN
        RAISE EXCEPTION
          'Vändningsverifikationen har inkonsekventa verifikationsnummer och kan inte korrigeras.'
          USING ERRCODE = '23514';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.journal_entries e
        WHERE e.transaction_id = v_reversal.id
          AND e.user_id = v_user_id
          AND public.vat_concurrency_account(e.account_number)
      )
      INTO v_reversal_vat_relevant;

      IF v_reversal_vat_relevant THEN
        v_actual_vat_dates := array_append(v_actual_vat_dates, v_reversal.date);
      END IF;
    END IF;
  END IF;

  -- Revalidate SIE ancestry, including legacy corrections recorded as
  -- manual. Source/history is never rewritten.
  IF cardinality(v_pre_sie_ids) > 0 THEN
    PERFORM 1 FROM public.transactions t WHERE t.user_id = v_user_id
      AND t.id = ANY(v_pre_sie_ids) ORDER BY t.id ;
    PERFORM 1 FROM public.journal_entries e WHERE e.user_id = v_user_id
      AND e.transaction_id = ANY(v_pre_sie_ids) ORDER BY e.transaction_id, e.id ;
  END IF;
  v_sie_ids := public.sie_correction_lineage(v_user_id, p_original_tx_id);
  IF v_sie_ids IS DISTINCT FROM v_pre_sie_ids THEN
    RAISE EXCEPTION 'SIE-rättelsens originalkedja ändrades under korrigeringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;
  IF cardinality(v_sie_ids) > 0 THEN
    SELECT coalesce(array_agg(DISTINCT e.date), ARRAY[]::date[]) INTO v_sie_dates
    FROM public.journal_entries e
    WHERE e.transaction_id = ANY(v_sie_ids) AND e.user_id = v_user_id
      AND e.account_number LIKE '26%';
    IF cardinality(v_sie_dates) > 0 THEN
      v_actual_vat_dates := v_actual_vat_dates || v_sie_dates || ARRAY[v_correction_date];
    END IF;
  END IF;

  -- KAN-124: stabilize the same package; never take new month locks here.
  IF cardinality(v_sie_ids)=0 THEN
    v_a2_ids:=ARRAY[v_original.id];
    v_a2_targets:=ARRAY[v_correction_date];
    IF v_reversal_found THEN
      v_a2_ids:=array_append(v_a2_ids,v_reversal.id);
      v_a2_targets:=array_append(v_a2_targets,v_reversal.date);
    END IF;
    PERFORM 1 FROM public.journal_entries e WHERE e.user_id=v_user_id
      AND e.transaction_id=ANY(v_a2_ids) ORDER BY e.transaction_id,e.id ;
    SELECT md5(coalesce(jsonb_agg(jsonb_build_array(t.id,t.date,t.source,t.amount,t.type,t.vat_rate,t.is_correction,t.corrects_ver_nr,t.periodization_group_id,t.is_periodized_reversal,e.id,e.date,e.account_number,e.debit,e.credit,e.ver_nr) ORDER BY t.id,e.id)::text,''))
    INTO v_a2_fingerprint
    FROM public.transactions t LEFT JOIN public.journal_entries e ON e.transaction_id=t.id AND e.user_id=t.user_id
    WHERE t.user_id=v_user_id AND t.id=ANY(v_a2_ids);
    IF v_a2_ids IS DISTINCT FROM v_pre_a2_ids OR v_a2_targets IS DISTINCT FROM v_pre_a2_targets
      OR v_a2_fingerprint IS DISTINCT FROM v_pre_a2_fingerprint THEN
      RAISE EXCEPTION 'Rättelseunderlaget ändrades under korrigeringen. Försök igen.' USING ERRCODE='40001';
    END IF;
    SELECT coalesce(array_agg(DISTINCT d),ARRAY[]::date[])
    INTO v_a2_actual_dates
    FROM unnest(v_a2_ids,v_a2_targets) AS package(tx_id,target_date)
    JOIN public.transactions t ON t.id=package.tx_id AND t.user_id=v_user_id
    JOIN public.journal_entries e ON e.transaction_id=t.id AND e.user_id=v_user_id
    CROSS JOIN LATERAL unnest(ARRAY[e.date,t.date,package.target_date]) AS ds(d)
    WHERE (e.account_number LIKE '261%' OR e.account_number LIKE '262%' OR e.account_number LIKE '263%' OR e.account_number LIKE '264%')
      AND coalesce(e.debit,0)-coalesce(e.credit,0)<>0;
  END IF;

  -- The authoritative scan must not require any VAT month that was absent
  -- from the pre-scan. If it does, fail closed instead of violating lock order.
  IF EXISTS (
    SELECT 1
    FROM (
      SELECT DISTINCT date_trunc('month', d)::date AS month_start
      FROM unnest(v_actual_vat_dates||v_a2_actual_dates) AS x(d)
      WHERE d IS NOT NULL
      EXCEPT
      SELECT DISTINCT date_trunc('month', d)::date AS month_start
      FROM unnest(v_locked_vat_dates) AS x(d)
      WHERE d IS NOT NULL
    ) missing
  ) THEN
    RAISE EXCEPTION
      'Momsrelevant bokföringsdata ändrades under korrigeringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  -- KAN-71: the generic RPC may not bypass the atomic SIE undo boundary.
  -- Standard manual/periodized corrections keep their existing behavior.
  IF cardinality(v_sie_ids) > 0 THEN
    FOR v_sie_row IN
      SELECT e.date, e.account_number FROM public.journal_entries e
      WHERE e.transaction_id = ANY(v_sie_ids) AND e.user_id = v_user_id
        AND e.account_number LIKE '26%'
      ORDER BY e.date, e.id
    LOOP
      IF v_sie_row.date IS NULL
         OR extract(year FROM v_sie_row.date) <> extract(year FROM v_correction_date)
         OR v_original.periodization_group_id IS NOT NULL
         OR EXISTS (SELECT 1 FROM public.closed_years cy WHERE cy.user_id = v_user_id
           AND cy.year = extract(year FROM v_sie_row.date)::integer) THEN
        RAISE EXCEPTION 'SIE-rättelsen kan inte göras automatiskt över årsskifte, låst år eller osäkert periodiseringsunderlag. Historiska momsperioder kräver separat hantering.'
          USING ERRCODE = '23514';
      END IF;

      PERFORM 1 FROM public.vat_periods vp WHERE vp.user_id = v_user_id
        AND (v_sie_row.date BETWEEN vp.period_start AND vp.period_end
          OR v_correction_date BETWEEN vp.period_start AND vp.period_end)
      ORDER BY vp.id ;

      SELECT count(*)::integer,
        bool_and(vp.source = 'sololedger' AND vp.status = 'open'
          AND v_sie_row.date BETWEEN vp.period_start AND vp.period_end
          AND v_correction_date BETWEEN vp.period_start AND vp.period_end)
      INTO v_matching_vat_periods, v_sie_period_ok
      FROM public.vat_periods vp WHERE vp.user_id = v_user_id
        AND (v_sie_row.date BETWEEN vp.period_start AND vp.period_end
          OR v_correction_date BETWEEN vp.period_start AND vp.period_end);

      IF v_matching_vat_periods <> 1 OR v_sie_period_ok IS NOT TRUE THEN
        RAISE EXCEPTION 'En momsrelevant SIE-rättelse kräver samma verifierade öppna momsperiod för original och rättelse. Stängda, deklarerade och historiska momsperioder kräver separat hantering.'
          USING ERRCODE = '23514';
      END IF;

      IF v_sie_row.account_number IN ('2614', '2624', '2634', '2645') THEN
        RAISE EXCEPTION 'SIE-underlaget innehåller osäker omvänd moms och kan inte rättas automatiskt. Historiska momsperioder kräver separat hantering.'
          USING ERRCODE = '23514';
      END IF;
    END LOOP;
  END IF;

  -- KAN-124: declaration confirmation uses period row locks, not month locks.
  -- Lock every candidate period before the owner-only helper reads its status.
  IF cardinality(v_sie_ids)=0 THEN
    PERFORM 1 FROM public.vat_periods vp WHERE vp.user_id=v_user_id AND EXISTS (
      SELECT 1 FROM unnest(v_a2_actual_dates) AS ds(d) WHERE d BETWEEN vp.period_start AND vp.period_end
    ) ORDER BY vp.id ;
    PERFORM public.assert_generic_correction_vat_open(v_user_id,v_a2_ids,v_a2_targets);
  END IF;

  -- ── VAT PERIOD STATE GUARD ───────────────────────────────────
  -- Only dates whose correction will actually write a VAT concurrency
  -- account are checked. imported_history does not block this guard.
  FOR v_guard_date IN
    SELECT DISTINCT d
    FROM unnest(v_actual_vat_dates) AS x(d)
    WHERE d IS NOT NULL
    ORDER BY d
  LOOP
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
      AND v_guard_date BETWEEN vp.period_start AND vp.period_end;

    IF v_matching_vat_periods > 1 THEN
      RAISE EXCEPTION
        'Flera överlappande SoloLedger-momsperioder matchar korrigeringsdatum %. Korrigeringen stoppades för manuell kontroll.',
        v_guard_date
        USING ERRCODE = '23514';
    END IF;

    IF v_blocking_vat_periods > 0 THEN
      RAISE EXCEPTION
        'Momsperioden för korrigeringsdatum % är redan stängd eller deklarerad. Korrigeringen kan inte genomföras.',
        v_guard_date
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  RETURN jsonb_build_object('original',to_jsonb(v_original),'original_ver',v_original_ver_nr,'date',v_correction_date,'reversal',CASE WHEN v_reversal_found THEN to_jsonb(v_reversal) ELSE NULL END,'reversal_ver',v_reversal_ver_nr,'sie_ids',v_sie_ids);
END;
$function$;
CREATE FUNCTION public.correction_review_plan_v1(p_target jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid(); f jsonb; tx public.transactions; parent public.transactions; ids uuid[]:=ARRAY[]::uuid[]; chain jsonb:='[]'; bookings jsonb:='[]'; item jsonb; rows jsonb; ctx jsonb; d date; n integer; vers integer; count_group integer;BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_target IS DISTINCT FROM jsonb_build_object('kind','correction','transactionId',(p_target->>'transactionId')::uuid,'verNr',(p_target->>'verNr')::integer) THEN RAISE EXCEPTION 'Ogiltigt rättelsemål.' USING ERRCODE='22023'; END IF;
 f:=public.correction_facts_v1((p_target->>'transactionId')::uuid);
 IF (f->>'original_ver')::int IS DISTINCT FROM (p_target->>'verNr')::int THEN RAISE EXCEPTION 'Originalverifikationen stämmer inte med försöket.' USING ERRCODE='23514'; END IF;
 IF f->'original'->>'periodization_group_id' IS NOT NULL AND coalesce((f->'original'->>'is_periodized_reversal')::boolean,false)=false THEN
  SELECT count(*) INTO count_group FROM transactions WHERE user_id=u AND periodization_group_id=(f->'original'->>'periodization_group_id')::uuid AND is_periodized_reversal=true;
  IF count_group>1 THEN RAISE EXCEPTION 'Periodiseringens vändningsverifikation är inte entydig. Underlaget behöver granskas separat.' USING ERRCODE='23514'; END IF;
 END IF;
 FOR item IN SELECT * FROM jsonb_array_elements(jsonb_build_array(f->'original',f->'reversal')) LOOP
  IF item IS NULL OR item='null'::jsonb THEN CONTINUE; END IF;
  d:=CASE WHEN item->>'id'=f->'original'->>'id' THEN (f->>'date')::date ELSE (item->>'date')::date END;
  vers:=CASE WHEN item->>'id'=f->'original'->>'id' THEN (f->>'original_ver')::int ELSE (f->>'reversal_ver')::int END;
  SELECT coalesce(jsonb_agg(jsonb_build_object('original_row_id',e.id,'account_number',e.account_number,'debit',e.credit,'credit',e.debit,'description','Korrigering av VER-'||vers||': '||coalesce(e.description,'')) ORDER BY e.id),'[]') INTO rows FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=(item->>'id')::uuid;
  bookings:=bookings||jsonb_build_array(jsonb_build_object('original',item,'original_ver',vers,'date',d,'rows',rows,'debit',(SELECT sum((r->>'debit')::numeric) FROM jsonb_array_elements(rows)r),'credit',(SELECT sum((r->>'credit')::numeric) FROM jsonb_array_elements(rows)r)));
  SELECT * INTO tx FROM transactions WHERE id=(item->>'id')::uuid AND user_id=u;
  LOOP
   IF tx.id=ANY(ids) THEN EXIT; END IF;
   ids:=array_append(ids,tx.id);chain:=chain||jsonb_build_array(to_jsonb(tx));
   EXIT WHEN NOT coalesce(tx.is_correction,false);
   SELECT count(DISTINCT t.id) INTO n FROM transactions t JOIN journal_entries e ON e.transaction_id=t.id AND e.user_id=t.user_id WHERE t.user_id=u AND e.ver_nr=tx.corrects_ver_nr;
   IF n<>1 THEN RAISE EXCEPTION 'Rättelsekedjans original är inte entydigt.' USING ERRCODE='23514'; END IF;
   SELECT t.* INTO parent FROM transactions t JOIN journal_entries e ON e.transaction_id=t.id AND e.user_id=t.user_id WHERE t.user_id=u AND e.ver_nr=tx.corrects_ver_nr LIMIT 1;tx:=parent;
  END LOOP;
 END LOOP;
 SELECT jsonb_build_object('chain',chain,'journal',(SELECT coalesce(jsonb_agg(to_jsonb(e) ORDER BY e.id),'[]') FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=ANY(ids)),
 'ne',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.journal_entry_id),'[]') FROM ne_sales_classifications c WHERE c.user_id=u AND c.transaction_id=ANY(ids)),
 'corrections',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id),'[]') FROM transactions t WHERE t.user_id=u AND t.is_correction=true AND t.corrects_ver_nr IN(SELECT e.ver_nr FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=ANY(ids))),
 'years',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.year),'[]') FROM closed_years c WHERE c.user_id=u AND c.year IN(SELECT extract(year FROM x)::int FROM (SELECT e.date x FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=ANY(ids) UNION SELECT (b->>'date')::date FROM jsonb_array_elements(bookings)b)ds)),
 'periods',(SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY v.id),'[]') FROM vat_periods v WHERE v.user_id=u AND EXISTS(SELECT 1 FROM(SELECT e.date x FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=ANY(ids) UNION SELECT (b->>'date')::date FROM jsonb_array_elements(bookings)b)ds WHERE ds.x BETWEEN v.period_start AND v.period_end))) INTO ctx;
 RETURN jsonb_build_object('contract','correction-review-v1','version',1,'user_id',u,'target',p_target,'bookings',bookings,'context',ctx);END $f$;
CREATE FUNCTION public.preview_correction_review(p_target jsonb) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$ SELECT public.correction_review_plan_v1(p_target) $f$;
CREATE OR REPLACE FUNCTION public.correction_execute_v1(p_original_tx_id uuid,p_target jsonb,p_expected_review jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  plan jsonb;

  v_original public.transactions%ROWTYPE;
  v_reversal public.transactions%ROWTYPE;

  v_original_ver_nr integer;
  v_reversal_ver_nr integer;

  v_correction_date date;
  v_next_ver_nr integer;
  v_next_reversal_ver_nr integer;

  v_corr_tx_id uuid;
  v_corr_reversal_tx_id uuid;

  v_entry_count integer;
  v_distinct_ver_count integer;
  v_reversal_found boolean := false;

  -- 3B.5a: read-only pre-scan + VAT concurrency state
  v_pre_original public.transactions%ROWTYPE;
  v_pre_reversal public.transactions%ROWTYPE;
  v_pre_reversal_found boolean := false;
  v_pre_original_vat_relevant boolean := false;
  v_pre_reversal_vat_relevant boolean := false;
  v_original_vat_relevant boolean := false;
  v_reversal_vat_relevant boolean := false;
  v_guard_date date;
  v_locked_vat_dates date[] := ARRAY[]::date[];
  v_actual_vat_dates date[] := ARRAY[]::date[];
  v_matching_vat_periods integer := 0;
  v_blocking_vat_periods integer := 0;
  v_sie_dates date[] := ARRAY[]::date[];
  v_pre_sie_ids uuid[] := ARRAY[]::uuid[];
  v_sie_ids uuid[] := ARRAY[]::uuid[];
  v_sie_row record;
  v_sie_period_ok boolean;
  -- KAN-124: native correction package, separate from the SIE lock contract.
  v_pre_a2_ids uuid[] := ARRAY[]::uuid[];
  v_pre_a2_targets date[] := ARRAY[]::date[];
  v_a2_ids uuid[] := ARRAY[]::uuid[];
  v_a2_targets date[] := ARRAY[]::date[];
  v_a2_actual_dates date[] := ARRAY[]::date[];
  v_pre_a2_fingerprint text;
  v_a2_fingerprint text;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_original_tx_id IS NULL THEN
    RAISE EXCEPTION 'Originaltransaktion saknas.'
      USING ERRCODE = '22023';
  END IF;

  -- ── READ-ONLY PRE-SCAN ───────────────────────────────────────
  -- We must know every VAT-relevant correction month before taking any
  -- transaction row lock. Global order:
  -- VAT advisory locks -> other advisory locks -> row locks -> writes.
  SELECT *
    INTO v_pre_original
  FROM public.transactions
  WHERE id = p_original_tx_id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kunde inte hämta originaltransaktionen.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Fast fail before VAT advisory locks. The post-lock guard below remains
  -- authoritative for concurrency, but this keeps impossible system
  -- verification corrections out of the lock path.
  IF v_pre_original.source = 'vat_closing' THEN
    RAISE EXCEPTION 'Momsavslut är systemverifikationer och kan inte korrigeras.'
      USING ERRCODE = '23514';
  END IF;

  v_correction_date := greatest(current_date, v_pre_original.date);

  SELECT EXISTS (
    SELECT 1
    FROM public.journal_entries e
    WHERE e.transaction_id = p_original_tx_id
      AND e.user_id = v_user_id
      AND public.vat_concurrency_account(e.account_number)
  )
  INTO v_pre_original_vat_relevant;

  IF v_pre_original_vat_relevant THEN
    v_locked_vat_dates := array_append(v_locked_vat_dates, v_correction_date);
  END IF;

  -- KAN-71: SIE original JOURNAL dates also share the VAT close lock domain.
  -- All 26xx rows matter, including accounts not in the older helper.
  v_pre_sie_ids := public.sie_correction_lineage(v_user_id, p_original_tx_id);
  IF cardinality(v_pre_sie_ids) > 0 THEN
    SELECT coalesce(array_agg(DISTINCT e.date), ARRAY[]::date[]) INTO v_sie_dates
    FROM public.journal_entries e
    WHERE e.transaction_id = ANY(v_pre_sie_ids) AND e.user_id = v_user_id
      AND e.account_number LIKE '26%';
    IF cardinality(v_sie_dates) > 0 THEN
      v_locked_vat_dates := v_locked_vat_dates || v_sie_dates || ARRAY[v_correction_date];
    END IF;
  END IF;

  IF v_pre_original.periodization_group_id IS NOT NULL
     AND coalesce(v_pre_original.is_periodized_reversal, false) = false THEN

    SELECT *
      INTO v_pre_reversal
    FROM public.transactions
    WHERE periodization_group_id = v_pre_original.periodization_group_id
      AND is_periodized_reversal = true
      AND user_id = v_user_id
    LIMIT 1;

    v_pre_reversal_found := FOUND;

    IF v_pre_reversal_found THEN
      SELECT EXISTS (
        SELECT 1
        FROM public.journal_entries e
        WHERE e.transaction_id = v_pre_reversal.id
          AND e.user_id = v_user_id
          AND public.vat_concurrency_account(e.account_number)
      )
      INTO v_pre_reversal_vat_relevant;

      IF v_pre_reversal_vat_relevant THEN
        v_locked_vat_dates := array_append(v_locked_vat_dates, v_pre_reversal.date);
      END IF;
    END IF;
  END IF;

  -- KAN-124: lock native original months as well as target months.
  IF cardinality(v_pre_sie_ids)=0 THEN
    v_pre_a2_ids:=ARRAY[v_pre_original.id];
    v_pre_a2_targets:=ARRAY[v_correction_date];
    IF v_pre_reversal_found THEN
      v_pre_a2_ids:=array_append(v_pre_a2_ids,v_pre_reversal.id);
      v_pre_a2_targets:=array_append(v_pre_a2_targets,v_pre_reversal.date);
    END IF;
    SELECT md5(coalesce(jsonb_agg(jsonb_build_array(t.id,t.date,t.source,t.amount,t.type,t.vat_rate,t.is_correction,t.corrects_ver_nr,t.periodization_group_id,t.is_periodized_reversal,e.id,e.date,e.account_number,e.debit,e.credit,e.ver_nr) ORDER BY t.id,e.id)::text,''))
    INTO v_pre_a2_fingerprint
    FROM public.transactions t LEFT JOIN public.journal_entries e ON e.transaction_id=t.id AND e.user_id=t.user_id
    WHERE t.user_id=v_user_id AND t.id=ANY(v_pre_a2_ids);
    SELECT coalesce(array_agg(DISTINCT d),ARRAY[]::date[])
    INTO v_a2_actual_dates
    FROM unnest(v_pre_a2_ids,v_pre_a2_targets) AS package(tx_id,target_date)
    JOIN public.transactions t ON t.id=package.tx_id AND t.user_id=v_user_id
    JOIN public.journal_entries e ON e.transaction_id=t.id AND e.user_id=v_user_id
    CROSS JOIN LATERAL unnest(ARRAY[e.date,t.date,package.target_date]) AS ds(d)
    WHERE (e.account_number LIKE '261%' OR e.account_number LIKE '262%' OR e.account_number LIKE '263%' OR e.account_number LIKE '264%')
      AND coalesce(e.debit,0)-coalesce(e.credit,0)<>0;
    v_locked_vat_dates:=v_locked_vat_dates||v_a2_actual_dates;
  END IF;

  -- Acquire all VAT month locks in one call. lock_vat_months() deduplicates
  -- calendar months and acquires them in chronological order.
  IF coalesce(array_length(v_locked_vat_dates, 1), 0) > 0 THEN
    PERFORM public.lock_vat_months(v_user_id, v_locked_vat_dates);
  END IF;

  -- ── AUTHORITATIVE ROW LOCKS + REVALIDATION ───────────────────
  -- Only after VAT advisory locks are held may we take transaction row locks.
  SELECT *
    INTO v_original
  FROM public.transactions
  WHERE id = p_original_tx_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Kunde inte hämta originaltransaktionen.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Authoritative guard after the row lock. This is the real integrity check
  -- if source was changed by a privileged concurrent path after the pre-scan.
  IF v_original.source = 'vat_closing' THEN
    RAISE EXCEPTION 'Momsavslut är systemverifikationer och kan inte korrigeras.'
      USING ERRCODE = '23514';
  END IF;

  -- Fields that determine correction date / linked reversal must still match
  -- the pre-scan. If not, fail closed rather than acquiring a new VAT lock
  -- after a row lock.
  IF v_original.source IS DISTINCT FROM v_pre_original.source
     OR v_original.date IS DISTINCT FROM v_pre_original.date
     OR v_original.periodization_group_id IS DISTINCT FROM v_pre_original.periodization_group_id
     OR coalesce(v_original.is_periodized_reversal, false)
        IS DISTINCT FROM coalesce(v_pre_original.is_periodized_reversal, false) THEN
    RAISE EXCEPTION
      'Originaltransaktionen ändrades under korrigeringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  v_correction_date := greatest(current_date, v_original.date);

  -- Server-side year lock for the actual correction date.
  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = extract(year from v_correction_date)::int
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from v_correction_date)::int
      USING ERRCODE = '23514';
  END IF;

  -- Original journal must still be complete and unambiguous.
  SELECT
    count(*),
    count(DISTINCT ver_nr),
    min(ver_nr)
  INTO
    v_entry_count,
    v_distinct_ver_count,
    v_original_ver_nr
  FROM public.journal_entries
  WHERE transaction_id = p_original_tx_id
    AND user_id = v_user_id;

  IF v_entry_count = 0 OR v_original_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte hämta originalbokföringen.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_distinct_ver_count <> 1 THEN
    RAISE EXCEPTION
      'Originaltransaktionen har inkonsekventa verifikationsnummer och kan inte korrigeras.'
      USING ERRCODE = '23514';
  END IF;

  -- Friendly post-lock duplicate guard. The unique partial index
  -- transactions_one_correction_per_original remains the final DB invariant.
  -- This check runs only after the original transaction row is locked, so two
  -- concurrent corrections of the same original serialize before this read.
  IF EXISTS (
    SELECT 1
    FROM public.transactions t
    WHERE t.user_id = v_user_id
      AND coalesce(t.is_correction, false) = true
      AND t.corrects_ver_nr = v_original_ver_nr
  ) THEN
    RAISE EXCEPTION
      'VER-% har redan korrigerats och kan inte korrigeras igen.',
      v_original_ver_nr
      USING ERRCODE = '23514';
  END IF;

  -- Recompute VAT relevance after the authoritative row lock.
  SELECT EXISTS (
    SELECT 1
    FROM public.journal_entries e
    WHERE e.transaction_id = p_original_tx_id
      AND e.user_id = v_user_id
      AND public.vat_concurrency_account(e.account_number)
  )
  INTO v_original_vat_relevant;

  IF v_original_vat_relevant THEN
    v_actual_vat_dates := array_append(v_actual_vat_dates, v_correction_date);
  END IF;

  -- If original is the first half of a periodization, lock and correct the
  -- linked reversal in the same DB transaction, preserving existing behavior.
  IF v_original.periodization_group_id IS NOT NULL
     AND coalesce(v_original.is_periodized_reversal, false) = false THEN

    SELECT *
      INTO v_reversal
    FROM public.transactions
    WHERE periodization_group_id = v_original.periodization_group_id
      AND is_periodized_reversal = true
      AND user_id = v_user_id
    LIMIT 1
    FOR UPDATE;

    v_reversal_found := FOUND;

    IF v_reversal_found IS DISTINCT FROM v_pre_reversal_found
       OR (
         v_reversal_found
         AND (
           v_reversal.id IS DISTINCT FROM v_pre_reversal.id
           OR v_reversal.date IS DISTINCT FROM v_pre_reversal.date
         )
       ) THEN
      RAISE EXCEPTION
        'Periodiseringens vändningsverifikation ändrades under korrigeringen. Försök igen.'
        USING ERRCODE = '40001';
    END IF;

    IF v_reversal_found THEN
      IF EXISTS (
        SELECT 1
        FROM public.closed_years
        WHERE user_id = v_user_id
          AND year = extract(year from v_reversal.date)::int
      ) THEN
        RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
          extract(year from v_reversal.date)::int
          USING ERRCODE = '23514';
      END IF;

      SELECT
        count(*),
        count(DISTINCT ver_nr),
        min(ver_nr)
      INTO
        v_entry_count,
        v_distinct_ver_count,
        v_reversal_ver_nr
      FROM public.journal_entries
      WHERE transaction_id = v_reversal.id
        AND user_id = v_user_id;

      IF v_entry_count = 0 OR v_reversal_ver_nr IS NULL THEN
        RAISE EXCEPTION 'Kunde inte hämta vändningsverifikatets journalposter.'
          USING ERRCODE = 'P0002';
      END IF;

      IF v_distinct_ver_count <> 1 THEN
        RAISE EXCEPTION
          'Vändningsverifikationen har inkonsekventa verifikationsnummer och kan inte korrigeras.'
          USING ERRCODE = '23514';
      END IF;

      SELECT EXISTS (
        SELECT 1
        FROM public.journal_entries e
        WHERE e.transaction_id = v_reversal.id
          AND e.user_id = v_user_id
          AND public.vat_concurrency_account(e.account_number)
      )
      INTO v_reversal_vat_relevant;

      IF v_reversal_vat_relevant THEN
        v_actual_vat_dates := array_append(v_actual_vat_dates, v_reversal.date);
      END IF;
    END IF;
  END IF;

  -- Revalidate SIE ancestry, including legacy corrections recorded as
  -- manual. Source/history is never rewritten.
  IF cardinality(v_pre_sie_ids) > 0 THEN
    PERFORM 1 FROM public.transactions t WHERE t.user_id = v_user_id
      AND t.id = ANY(v_pre_sie_ids) ORDER BY t.id FOR UPDATE;
    PERFORM 1 FROM public.journal_entries e WHERE e.user_id = v_user_id
      AND e.transaction_id = ANY(v_pre_sie_ids) ORDER BY e.transaction_id, e.id FOR UPDATE;
  END IF;
  v_sie_ids := public.sie_correction_lineage(v_user_id, p_original_tx_id);
  IF v_sie_ids IS DISTINCT FROM v_pre_sie_ids THEN
    RAISE EXCEPTION 'SIE-rättelsens originalkedja ändrades under korrigeringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;
  IF cardinality(v_sie_ids) > 0 THEN
    SELECT coalesce(array_agg(DISTINCT e.date), ARRAY[]::date[]) INTO v_sie_dates
    FROM public.journal_entries e
    WHERE e.transaction_id = ANY(v_sie_ids) AND e.user_id = v_user_id
      AND e.account_number LIKE '26%';
    IF cardinality(v_sie_dates) > 0 THEN
      v_actual_vat_dates := v_actual_vat_dates || v_sie_dates || ARRAY[v_correction_date];
    END IF;
  END IF;

  -- KAN-124: stabilize the same package; never take new month locks here.
  IF cardinality(v_sie_ids)=0 THEN
    v_a2_ids:=ARRAY[v_original.id];
    v_a2_targets:=ARRAY[v_correction_date];
    IF v_reversal_found THEN
      v_a2_ids:=array_append(v_a2_ids,v_reversal.id);
      v_a2_targets:=array_append(v_a2_targets,v_reversal.date);
    END IF;
    PERFORM 1 FROM public.journal_entries e WHERE e.user_id=v_user_id
      AND e.transaction_id=ANY(v_a2_ids) ORDER BY e.transaction_id,e.id FOR UPDATE;
    SELECT md5(coalesce(jsonb_agg(jsonb_build_array(t.id,t.date,t.source,t.amount,t.type,t.vat_rate,t.is_correction,t.corrects_ver_nr,t.periodization_group_id,t.is_periodized_reversal,e.id,e.date,e.account_number,e.debit,e.credit,e.ver_nr) ORDER BY t.id,e.id)::text,''))
    INTO v_a2_fingerprint
    FROM public.transactions t LEFT JOIN public.journal_entries e ON e.transaction_id=t.id AND e.user_id=t.user_id
    WHERE t.user_id=v_user_id AND t.id=ANY(v_a2_ids);
    IF v_a2_ids IS DISTINCT FROM v_pre_a2_ids OR v_a2_targets IS DISTINCT FROM v_pre_a2_targets
      OR v_a2_fingerprint IS DISTINCT FROM v_pre_a2_fingerprint THEN
      RAISE EXCEPTION 'Rättelseunderlaget ändrades under korrigeringen. Försök igen.' USING ERRCODE='40001';
    END IF;
    SELECT coalesce(array_agg(DISTINCT d),ARRAY[]::date[])
    INTO v_a2_actual_dates
    FROM unnest(v_a2_ids,v_a2_targets) AS package(tx_id,target_date)
    JOIN public.transactions t ON t.id=package.tx_id AND t.user_id=v_user_id
    JOIN public.journal_entries e ON e.transaction_id=t.id AND e.user_id=v_user_id
    CROSS JOIN LATERAL unnest(ARRAY[e.date,t.date,package.target_date]) AS ds(d)
    WHERE (e.account_number LIKE '261%' OR e.account_number LIKE '262%' OR e.account_number LIKE '263%' OR e.account_number LIKE '264%')
      AND coalesce(e.debit,0)-coalesce(e.credit,0)<>0;
  END IF;

  -- The authoritative scan must not require any VAT month that was absent
  -- from the pre-scan. If it does, fail closed instead of violating lock order.
  IF EXISTS (
    SELECT 1
    FROM (
      SELECT DISTINCT date_trunc('month', d)::date AS month_start
      FROM unnest(v_actual_vat_dates||v_a2_actual_dates) AS x(d)
      WHERE d IS NOT NULL
      EXCEPT
      SELECT DISTINCT date_trunc('month', d)::date AS month_start
      FROM unnest(v_locked_vat_dates) AS x(d)
      WHERE d IS NOT NULL
    ) missing
  ) THEN
    RAISE EXCEPTION
      'Momsrelevant bokföringsdata ändrades under korrigeringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  -- KAN-71: the generic RPC may not bypass the atomic SIE undo boundary.
  -- Standard manual/periodized corrections keep their existing behavior.
  IF cardinality(v_sie_ids) > 0 THEN
    FOR v_sie_row IN
      SELECT e.date, e.account_number FROM public.journal_entries e
      WHERE e.transaction_id = ANY(v_sie_ids) AND e.user_id = v_user_id
        AND e.account_number LIKE '26%'
      ORDER BY e.date, e.id
    LOOP
      IF v_sie_row.date IS NULL
         OR extract(year FROM v_sie_row.date) <> extract(year FROM v_correction_date)
         OR v_original.periodization_group_id IS NOT NULL
         OR EXISTS (SELECT 1 FROM public.closed_years cy WHERE cy.user_id = v_user_id
           AND cy.year = extract(year FROM v_sie_row.date)::integer) THEN
        RAISE EXCEPTION 'SIE-rättelsen kan inte göras automatiskt över årsskifte, låst år eller osäkert periodiseringsunderlag. Historiska momsperioder kräver separat hantering.'
          USING ERRCODE = '23514';
      END IF;

      PERFORM 1 FROM public.vat_periods vp WHERE vp.user_id = v_user_id
        AND (v_sie_row.date BETWEEN vp.period_start AND vp.period_end
          OR v_correction_date BETWEEN vp.period_start AND vp.period_end)
      ORDER BY vp.id FOR UPDATE;

      SELECT count(*)::integer,
        bool_and(vp.source = 'sololedger' AND vp.status = 'open'
          AND v_sie_row.date BETWEEN vp.period_start AND vp.period_end
          AND v_correction_date BETWEEN vp.period_start AND vp.period_end)
      INTO v_matching_vat_periods, v_sie_period_ok
      FROM public.vat_periods vp WHERE vp.user_id = v_user_id
        AND (v_sie_row.date BETWEEN vp.period_start AND vp.period_end
          OR v_correction_date BETWEEN vp.period_start AND vp.period_end);

      IF v_matching_vat_periods <> 1 OR v_sie_period_ok IS NOT TRUE THEN
        RAISE EXCEPTION 'En momsrelevant SIE-rättelse kräver samma verifierade öppna momsperiod för original och rättelse. Stängda, deklarerade och historiska momsperioder kräver separat hantering.'
          USING ERRCODE = '23514';
      END IF;

      IF v_sie_row.account_number IN ('2614', '2624', '2634', '2645') THEN
        RAISE EXCEPTION 'SIE-underlaget innehåller osäker omvänd moms och kan inte rättas automatiskt. Historiska momsperioder kräver separat hantering.'
          USING ERRCODE = '23514';
      END IF;
    END LOOP;
  END IF;

  -- KAN-124: declaration confirmation uses period row locks, not month locks.
  -- Lock every candidate period before the owner-only helper reads its status.
  IF cardinality(v_sie_ids)=0 THEN
    PERFORM 1 FROM public.vat_periods vp WHERE vp.user_id=v_user_id AND EXISTS (
      SELECT 1 FROM unnest(v_a2_actual_dates) AS ds(d) WHERE d BETWEEN vp.period_start AND vp.period_end
    ) ORDER BY vp.id FOR UPDATE;
    PERFORM public.assert_generic_correction_vat_open(v_user_id,v_a2_ids,v_a2_targets);
  END IF;

  -- ── VAT PERIOD STATE GUARD ───────────────────────────────────
  -- Only dates whose correction will actually write a VAT concurrency
  -- account are checked. imported_history does not block this guard.
  FOR v_guard_date IN
    SELECT DISTINCT d
    FROM unnest(v_actual_vat_dates) AS x(d)
    WHERE d IS NOT NULL
    ORDER BY d
  LOOP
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
      AND v_guard_date BETWEEN vp.period_start AND vp.period_end;

    IF v_matching_vat_periods > 1 THEN
      RAISE EXCEPTION
        'Flera överlappande SoloLedger-momsperioder matchar korrigeringsdatum %. Korrigeringen stoppades för manuell kontroll.',
        v_guard_date
        USING ERRCODE = '23514';
    END IF;

    IF v_blocking_vat_periods > 0 THEN
      RAISE EXCEPTION
        'Momsperioden för korrigeringsdatum % är redan stängd eller deklarerad. Korrigeringen kan inte genomföras.',
        v_guard_date
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  IF p_expected_review IS NOT NULL THEN
   plan:=public.correction_review_plan_v1(p_target);
   IF plan IS DISTINCT FROM p_expected_review THEN RAISE EXCEPTION 'Rättelseunderlaget har ändrats. Granska hela paketet igen.' USING ERRCODE='23514'; END IF;
  END IF;
  -- ── KORRIGERING AV ORIGINALVERIFIKATION ─────────────────────
  SELECT public.get_next_ver_nr(v_user_id) INTO v_next_ver_nr;

  IF v_next_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte generera verifikationsnummer.';
  END IF;

  INSERT INTO public.transactions (
    date,
    description,
    amount,
    type,
    vat_rate,
    booked,
    is_correction,
    corrects_ver_nr,
    user_id
  ) VALUES (
    v_correction_date,
    '↩ Korrigering av VER-' || v_original_ver_nr || ' (' || coalesce(v_original.description, '') || ')',
    v_original.amount,
    v_original.type,
    v_original.vat_rate,
    true,
    true,
    v_original_ver_nr,
    v_user_id
  )
  RETURNING id INTO v_corr_tx_id;

  IF p_expected_review IS NULL THEN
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
    v_corr_tx_id,
    v_next_ver_nr,
    e.account_number,
    e.credit,
    e.debit,
    'Korrigering av VER-' || v_original_ver_nr || ': ' || coalesce(e.description, ''),
    v_correction_date,
    v_user_id
  FROM public.journal_entries e
  WHERE e.transaction_id = p_original_tx_id
    AND e.user_id = v_user_id;
 ELSE
 INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id) SELECT v_corr_tx_id,v_next_ver_nr,x.account_number,x.debit,x.credit,x.description,v_correction_date,v_user_id FROM jsonb_to_recordset((SELECT b->'rows' FROM jsonb_array_elements(plan->'bookings') b WHERE b->'original'->>'id'=(p_original_tx_id)::text))x(account_number text,debit numeric,credit numeric,description text);
 END IF;

  -- ── PERIODISERINGENS VÄNDNINGSVERIFIKATION ──────────────────
  IF v_reversal_found THEN
    SELECT public.get_next_ver_nr(v_user_id) INTO v_next_reversal_ver_nr;

    IF v_next_reversal_ver_nr IS NULL THEN
      RAISE EXCEPTION 'Kunde inte generera verifikationsnummer för reversalkorrigering.';
    END IF;

    INSERT INTO public.transactions (
      date,
      description,
      amount,
      type,
      vat_rate,
      booked,
      is_correction,
      corrects_ver_nr,
      user_id
    ) VALUES (
      v_reversal.date,
      '↩ Korrigering av VER-' || v_reversal_ver_nr || ' (' || coalesce(v_reversal.description, '') || ')',
      v_reversal.amount,
      v_reversal.type,
      v_reversal.vat_rate,
      true,
      true,
      v_reversal_ver_nr,
      v_user_id
    )
    RETURNING id INTO v_corr_reversal_tx_id;

    IF p_expected_review IS NULL THEN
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
      v_corr_reversal_tx_id,
      v_next_reversal_ver_nr,
      e.account_number,
      e.credit,
      e.debit,
      'Korrigering av VER-' || v_reversal_ver_nr || ': ' || coalesce(e.description, ''),
      v_reversal.date,
      v_user_id
    FROM public.journal_entries e
    WHERE e.transaction_id = v_reversal.id
      AND e.user_id = v_user_id;
 ELSE
 INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id) SELECT v_corr_reversal_tx_id,v_next_reversal_ver_nr,x.account_number,x.debit,x.credit,x.description,v_reversal.date,v_user_id FROM jsonb_to_recordset((SELECT b->'rows' FROM jsonb_array_elements(plan->'bookings') b WHERE b->'original'->>'id'=(v_reversal.id)::text))x(account_number text,debit numeric,credit numeric,description text);
 END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'transaction_id', v_corr_tx_id,
    'ver_nr', v_next_ver_nr,
    'corrects_ver_nr', v_original_ver_nr,
    'reversal_correction_transaction_id', v_corr_reversal_tx_id,
    'reversal_correction_ver_nr', v_next_reversal_ver_nr
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.create_correction_transaction_atomic(p_original_tx_id uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $f$ SELECT public.correction_execute_v1(p_original_tx_id,NULL,NULL) $f$;
CREATE FUNCTION public.correction_review_attempt_v1(p_key uuid,p_target jsonb,p_review_version integer,p_expected_review jsonb,p_resolve boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();req jsonb;s public.standard_booking_idempotency;r jsonb;allowed jsonb;details text;BEGIN
 PERFORM public.lock_accounting_year_boundary(u,true);
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_key IS NULL OR p_review_version IS DISTINCT FROM 1 OR jsonb_typeof(p_expected_review) IS DISTINCT FROM 'object' OR p_target IS DISTINCT FROM jsonb_build_object('kind','correction','transactionId',(p_target->>'transactionId')::uuid,'verNr',(p_target->>'verNr')::int) OR (p_target->>'transactionId') IS NULL OR coalesce((p_target->>'verNr')::int,0)<=0 THEN RAISE EXCEPTION 'Ogiltigt granskat rättelseförsök.' USING ERRCODE='22023'; END IF;
 req:=jsonb_build_object('action','correction','target',p_target,'legacy',false,'review_version',p_review_version,'expected_review',p_expected_review);
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||u::text||':'||p_key::text,0));
 SELECT * INTO s FROM standard_booking_idempotency WHERE user_id=u AND idempotency_key=p_key;
 IF FOUND THEN
  IF s.booking_kind<>'correction_year' OR s.request_payload IS DISTINCT FROM req OR s.result->>'outcome'='reserved' THEN RAISE EXCEPTION 'Försöksnyckeln hör till ett annat underlag.' USING ERRCODE='23505'; END IF;
  RETURN s.result||jsonb_build_object('idempotent_replay',true);
 END IF;
 SELECT coalesce(jsonb_agg(DISTINCT e.ver_nr),'[]') INTO allowed FROM journal_entries e JOIN transactions x ON x.id=e.transaction_id AND x.user_id=e.user_id JOIN transactions main ON main.id=(p_target->>'transactionId')::uuid AND main.user_id=u WHERE e.user_id=u AND(x.id=main.id OR(main.periodization_group_id IS NOT NULL AND coalesce(main.is_periodized_reversal,false)=false AND x.periodization_group_id=main.periodization_group_id AND x.is_periodized_reversal=true));
 INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(u,p_key,'correction_year',req,jsonb_build_object('success',false,'outcome','reserved','authorized_ver_nrs',allowed));
 IF p_resolve THEN r:=jsonb_build_object('success',false,'outcome','rejected','message','Det granskade rättelseförsöket är säkert avslutat. Ingen rättelse genomfördes med denna nyckel.');
 ELSE BEGIN
  r:=public.correction_execute_v1((p_target->>'transactionId')::uuid,p_target,p_expected_review);
  r:=r||jsonb_build_object('outcome','succeeded','package',(SELECT jsonb_agg(jsonb_build_object('transaction_id',t.id,'ver_nr',(SELECT min(e.ver_nr) FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=t.id),'corrects_ver_nr',t.corrects_ver_nr,'date',t.date) ORDER BY t.corrects_ver_nr) FROM transactions t WHERE t.user_id=u AND t.id IN((r->>'transaction_id')::uuid,(r->>'reversal_correction_transaction_id')::uuid)));
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' OR SQLSTATE 'P0001' OR SQLSTATE 'P0002' THEN
  GET STACKED DIAGNOSTICS details=PG_EXCEPTION_DETAIL;r:=jsonb_build_object('success',false,'outcome','rejected','message',SQLERRM,'details',details);
 END; END IF;
 r:=r||jsonb_build_object('attempt_protocol','kan153-correction-year-v2','attempt_user',u,'attempt_key',p_key,'attempt_action','correction','attempt_target',p_target,'attempt_legacy',false,'attempt_closed',true,'review_contract','correction-review-v1','attempt_request',req);
 UPDATE standard_booking_idempotency SET result=r WHERE user_id=u AND idempotency_key=p_key;RETURN r;END $f$;
CREATE FUNCTION public.confirm_correction_review(p_key uuid,p_target jsonb,p_review_version integer,p_expected_review jsonb) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $f$ SELECT public.correction_review_attempt_v1(p_key,p_target,p_review_version,p_expected_review,false) $f$;
CREATE FUNCTION public.resolve_correction_review(p_key uuid,p_target jsonb,p_review_version integer,p_expected_review jsonb) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $f$ SELECT public.correction_review_attempt_v1(p_key,p_target,p_review_version,p_expected_review,true) $f$;
REVOKE ALL ON FUNCTION public.guard_correction_review_facts_v1() FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.correction_facts_v1(uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.correction_review_plan_v1(jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.correction_execute_v1(uuid,jsonb,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.correction_review_attempt_v1(uuid,jsonb,integer,jsonb,boolean) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.preview_correction_review(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_correction_review(jsonb) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.confirm_correction_review(uuid,jsonb,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.confirm_correction_review(uuid,jsonb,integer,jsonb) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.resolve_correction_review(uuid,jsonb,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.resolve_correction_review(uuid,jsonb,integer,jsonb) TO authenticated,service_role;
COMMIT;
