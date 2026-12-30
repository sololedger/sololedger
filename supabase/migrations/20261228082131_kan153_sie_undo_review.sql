BEGIN;
DO $pre$ BEGIN IF md5(pg_get_functiondef('public.undo_sie_import_atomic(uuid)'::regprocedure))<>'e3c91dd21367723fce63c0a431a7be4d' OR to_regprocedure('public.guard_correction_review_facts_v1()') IS NULL THEN RAISE EXCEPTION 'Stale SIE/5U prerequisite';END IF;END $pre$;
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_booking_kind_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_booking_kind_check CHECK ((booking_kind = ANY (ARRAY['ordinary'::text, 'periodized'::text, 'customer_invoice'::text, 'foreign_closed'::text, 'asset_closed'::text, 'correction_year'::text, 'correction_year_legacy'::text, 'supplier_year_end'::text, 'vat_action_review'::text, 'sie_undo_review'::text])));
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_result_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_result_check CHECK ((((jsonb_typeof(result) = 'object'::text) AND COALESCE((((result ->> 'success'::text) = 'true'::text) OR ((booking_kind = ANY (ARRAY['customer_invoice'::text, 'foreign_closed'::text, 'asset_closed'::text])) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text)) OR ((booking_kind = ANY (ARRAY['correction_year'::text, 'correction_year_legacy'::text])) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'outcome'::text) = ANY (ARRAY['reserved'::text, 'rejected'::text, 'legacy_closed'::text])))), false)) OR COALESCE(((booking_kind = 'ordinary'::text) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'confirmed_rejection'::text) = 'true'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text) AND ((result ->> 'review_contract'::text) = 'ordinary-review-v1'::text) AND ((result ->> 'attempt_user'::text) = (user_id)::text) AND ((result ->> 'attempt_key'::text) = (idempotency_key)::text) AND ((result -> 'attempt_request'::text) = request_payload)), false) OR COALESCE(((booking_kind = 'periodized'::text) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'confirmed_rejection'::text) = 'true'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text) AND ((result ->> 'review_contract'::text) = 'periodized-review-v1'::text) AND ((result ->> 'attempt_user'::text) = (user_id)::text) AND ((result ->> 'attempt_key'::text) = (idempotency_key)::text) AND ((result -> 'attempt_request'::text) = request_payload)), false) OR COALESCE(((booking_kind = 'supplier_year_end'::text) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text) AND ((result ->> 'review_contract'::text) = 'supplier-year-end-review-v1'::text) AND ((result ->> 'attempt_user'::text) = (user_id)::text) AND ((result ->> 'attempt_key'::text) = (idempotency_key)::text) AND ((result -> 'attempt_request'::text) = request_payload)), false) OR COALESCE(((booking_kind = 'vat_action_review'::text) AND ((result ->> 'success'::text) = 'false'::text) AND ((result ->> 'outcome'::text) = 'rejected'::text) AND ((result ->> 'attempt_closed'::text) = 'true'::text) AND ((result ->> 'review_contract'::text) = 'vat-action-review-v1'::text) AND ((result ->> 'attempt_user'::text) = (user_id)::text) AND ((result ->> 'attempt_key'::text) = (idempotency_key)::text) AND ((result -> 'attempt_request'::text) = request_payload)), false)) OR coalesce(booking_kind='sie_undo_review' AND result->>'success'='false' AND result->>'outcome'='rejected' AND result->>'attempt_closed'='true' AND result->>'review_contract'='sie-undo-review-v1' AND result->>'attempt_user'=user_id::text AND result->>'attempt_key'=idempotency_key::text AND result->'attempt_request'=request_payload,false));
CREATE OR REPLACE FUNCTION public.sie_undo_facts_v1(p_import_batch_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_batch public.import_batches%ROWTYPE;
  v_original public.transactions%ROWTYPE;

  v_original_ver_nr integer;
  v_next_ver_nr integer;
  v_correction_date date;
  v_corr_tx_id uuid;

  v_entry_count integer;
  v_distinct_ver_count integer;
  v_linked_tx_count integer;
  v_normal_import_count integer;
  v_opening_balance_count integer;
  v_correction_count integer := 0;

  -- 3B.5a: read-only pre-scan + VAT concurrency state
  v_pre_batch public.import_batches%ROWTYPE;
  v_pre_linked_tx_count integer := 0;
  v_pre_transaction_fingerprint jsonb := '[]'::jsonb;
  v_actual_transaction_fingerprint jsonb := '[]'::jsonb;
  v_locked_vat_dates date[] := ARRAY[]::date[];
  v_actual_vat_dates date[] := ARRAY[]::date[];
  v_vat_row record;
  v_period_ok boolean;
  v_matching_vat_periods integer := 0;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_import_batch_id IS NULL THEN
    RAISE EXCEPTION 'Import-ID saknas.'
      USING ERRCODE = '22023';
  END IF;

  -- ── READ-ONLY PRE-SCAN ───────────────────────────────────────
  -- Discover every VAT-relevant undo month before taking any row lock.
  -- Global order:
  -- VAT advisory locks -> other advisory locks -> row locks -> protected writes.
  SELECT *
    INTO v_pre_batch
  FROM public.import_batches
  WHERE id = p_import_batch_id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SIE-importen hittades inte eller tillhör inte dig.'
      USING ERRCODE = '42501';
  END IF;

  SELECT count(*)
    INTO v_pre_linked_tx_count
  FROM public.transactions
  WHERE user_id = v_user_id
    AND import_batch_id = p_import_batch_id
    AND source IN ('sie_import', 'sie_opening_balance');

  SELECT coalesce(
           jsonb_agg(
             jsonb_build_object(
               'id', t.id,
               'date', t.date,
               'source', t.source,
               'import_batch_id', t.import_batch_id
             )
             ORDER BY t.id
           ),
           '[]'::jsonb
         )
    INTO v_pre_transaction_fingerprint
  FROM public.transactions t
  WHERE t.user_id = v_user_id
    AND t.import_batch_id = p_import_batch_id
    AND t.source IN ('sie_import', 'sie_opening_balance');

  -- KAN-71: lock original JOURNAL months as well as correction months.
  -- All 26xx rows count here, including ambiguous 2645/other VAT accounts.
  SELECT coalesce(array_agg(DISTINCT d), ARRAY[]::date[])
    INTO v_locked_vat_dates
  FROM public.transactions t
  JOIN public.journal_entries e ON e.transaction_id = t.id AND e.user_id = v_user_id
  CROSS JOIN LATERAL unnest(ARRAY[e.date, greatest(current_date, t.date)]) AS dates(d)
  WHERE t.user_id = v_user_id
    AND t.import_batch_id = p_import_batch_id
    AND t.source IN ('sie_import', 'sie_opening_balance')
    AND e.account_number LIKE '26%';

  IF coalesce(array_length(v_locked_vat_dates, 1), 0) > 0 THEN
  END IF;

  -- ── AUTHORITATIVE ROW LOCKS ──────────────────────────────────
  -- Batch row lock comes only after every required VAT month lock.
  SELECT *
    INTO v_batch
  FROM public.import_batches
  WHERE id = p_import_batch_id
    AND user_id = v_user_id
  ;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SIE-importen hittades inte eller tillhör inte dig.'
      USING ERRCODE = '42501';
  END IF;

  -- Fail closed if batch identity/state used during pre-scan changed.
  IF v_batch.status IS DISTINCT FROM v_pre_batch.status
     OR v_batch.imported_count IS DISTINCT FROM v_pre_batch.imported_count
     OR v_batch.file_hash IS DISTINCT FROM v_pre_batch.file_hash THEN
    RAISE EXCEPTION
      'SIE-importens status eller innehåll ändrades under ångringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  IF v_batch.status = 'undone' THEN
    RAISE EXCEPTION 'SIE-importen är redan ångrad.'
      USING ERRCODE = '23514';
  END IF;

  IF v_batch.status <> 'completed' THEN
    RAISE EXCEPTION 'Endast en slutförd SIE-import kan ångras (status: %).', v_batch.status
      USING ERRCODE = '23514';
  END IF;

  -- A previous/partial undo must never be hidden behind batch status.
  IF EXISTS (
    SELECT 1
    FROM public.transactions
    WHERE user_id = v_user_id
      AND import_batch_id = p_import_batch_id
      AND source = 'sie_import_undo'
  ) THEN
    RAISE EXCEPTION 'Importen har redan automatiska rättelser och kan inte ångras igen.'
      USING ERRCODE = '23514';
  END IF;

  -- Lock every imported original deterministically, after the batch row lock.
  PERFORM 1
  FROM public.transactions
  WHERE user_id = v_user_id
    AND import_batch_id = p_import_batch_id
    AND source IN ('sie_import', 'sie_opening_balance')
  ORDER BY id
  ;

  -- Revalidate the authoritative transaction set after row locking.
  SELECT count(*)
    INTO v_linked_tx_count
  FROM public.transactions
  WHERE user_id = v_user_id
    AND import_batch_id = p_import_batch_id
    AND source IN ('sie_import', 'sie_opening_balance');

  IF v_linked_tx_count IS DISTINCT FROM v_pre_linked_tx_count THEN
    RAISE EXCEPTION
      'SIE-importens transaktioner ändrades under ångringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  SELECT coalesce(
           jsonb_agg(
             jsonb_build_object(
               'id', t.id,
               'date', t.date,
               'source', t.source,
               'import_batch_id', t.import_batch_id
             )
             ORDER BY t.id
           ),
           '[]'::jsonb
         )
    INTO v_actual_transaction_fingerprint
  FROM public.transactions t
  WHERE t.user_id = v_user_id
    AND t.import_batch_id = p_import_batch_id
    AND t.source IN ('sie_import', 'sie_opening_balance');

  IF v_actual_transaction_fingerprint IS DISTINCT FROM v_pre_transaction_fingerprint THEN
    RAISE EXCEPTION
      'SIE-importens transaktionsuppsättning ändrades under ångringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  -- Stabilize original journal rows after transaction row locks and before protected VAT reads/writes.
  PERFORM 1
  FROM public.journal_entries e
  JOIN public.transactions t ON t.id = e.transaction_id
  WHERE t.user_id = v_user_id
    AND t.import_batch_id = p_import_batch_id
    AND t.source IN ('sie_import', 'sie_opening_balance')
    AND e.user_id = v_user_id
  ORDER BY e.transaction_id, e.id
  ;

  -- Recompute every VAT-relevant undo date from authoritative data.
  -- KAN-71: lock original JOURNAL months as well as correction months.
  -- All 26xx rows count here, including ambiguous 2645/other VAT accounts.
  SELECT coalesce(array_agg(DISTINCT d), ARRAY[]::date[])
    INTO v_actual_vat_dates
  FROM public.transactions t
  JOIN public.journal_entries e ON e.transaction_id = t.id AND e.user_id = v_user_id
  CROSS JOIN LATERAL unnest(ARRAY[e.date, greatest(current_date, t.date)]) AS dates(d)
  WHERE t.user_id = v_user_id
    AND t.import_batch_id = p_import_batch_id
    AND t.source IN ('sie_import', 'sie_opening_balance')
    AND e.account_number LIKE '26%';

  -- Never acquire a new VAT lock after row locks. If authoritative data would
  -- require a month absent from pre-scan, fail closed and let the caller retry.
  IF EXISTS (
    SELECT 1
    FROM (
      SELECT DISTINCT date_trunc('month', d)::date AS month_start
      FROM unnest(v_actual_vat_dates) AS x(d)
      WHERE d IS NOT NULL
      EXCEPT
      SELECT DISTINCT date_trunc('month', d)::date AS month_start
      FROM unnest(v_locked_vat_dates) AS x(d)
      WHERE d IS NOT NULL
    ) missing
  ) THEN
    RAISE EXCEPTION
      'Momsrelevant importdata ändrades under ångringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  -- KAN-71: after all month, batch, transaction and journal locks,
  -- verify every original VAT row and its correction share ONE open period.
  -- Period rows are locked before checking state; close/declare use the same
  -- month lock domain. No original history or period state is rewritten.
  FOR v_vat_row IN
    SELECT e.date AS original_date, greatest(current_date, t.date) AS correction_date,
           e.account_number
    FROM public.transactions t
    JOIN public.journal_entries e ON e.transaction_id = t.id AND e.user_id = v_user_id
    WHERE t.user_id = v_user_id AND t.import_batch_id = p_import_batch_id
      AND t.source IN ('sie_import', 'sie_opening_balance')
      AND e.account_number LIKE '26%'
    ORDER BY e.date, t.id, e.id
  LOOP
    IF v_vat_row.original_date IS NULL
       OR extract(year FROM v_vat_row.original_date) <> extract(year FROM v_vat_row.correction_date)
       OR EXISTS (SELECT 1 FROM public.closed_years cy WHERE cy.user_id = v_user_id
         AND cy.year IN (extract(year FROM v_vat_row.original_date)::integer,
                         extract(year FROM v_vat_row.correction_date)::integer)) THEN
      RAISE EXCEPTION 'SIE-importen kan inte återställas automatiskt över ett årsskifte eller ett låst år. Historiska momsperioder kräver separat hantering.'
        USING ERRCODE = '23514';
    END IF;

    PERFORM 1 FROM public.vat_periods vp
    WHERE vp.user_id = v_user_id
      AND (v_vat_row.original_date BETWEEN vp.period_start AND vp.period_end
        OR v_vat_row.correction_date BETWEEN vp.period_start AND vp.period_end)
    ORDER BY vp.id ;

    SELECT count(*)::integer,
      bool_and(vp.source = 'sololedger' AND vp.status = 'open'
        AND v_vat_row.original_date BETWEEN vp.period_start AND vp.period_end
        AND v_vat_row.correction_date BETWEEN vp.period_start AND vp.period_end)
    INTO v_matching_vat_periods, v_period_ok
    FROM public.vat_periods vp
    WHERE vp.user_id = v_user_id
      AND (v_vat_row.original_date BETWEEN vp.period_start AND vp.period_end
        OR v_vat_row.correction_date BETWEEN vp.period_start AND vp.period_end);

    IF v_matching_vat_periods <> 1 OR v_period_ok IS NOT TRUE THEN
      RAISE EXCEPTION 'SIE-importen kan bara återställas automatiskt när original och rättelse hör till samma verifierade öppna momsperiod. Stängda, deklarerade eller historiska momsperioder kräver separat hantering.'
        USING ERRCODE = '23514';
    END IF;

    IF v_vat_row.account_number IN ('2614', '2624', '2634', '2645') THEN
      RAISE EXCEPTION 'SIE-importen innehåller osäker omvänd moms och kan inte återställas automatiskt. Momsunderlaget behöver kontrolleras; historiska momsperioder kräver separat hantering.'
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  -- ── EXISTING FULL-BATCH VALIDATION ───────────────────────────
  -- Keep the existing all-or-nothing checks before the first correction write.
  SELECT count(*)
    INTO v_normal_import_count
  FROM public.transactions
  WHERE user_id = v_user_id
    AND import_batch_id = p_import_batch_id
    AND source = 'sie_import'
    AND NOT (
      description = 'Öppningsbalans'
      AND source_ver_series IS NULL
      AND source_ver_number IS NULL
    );

  IF v_normal_import_count <> v_batch.imported_count THEN
    RAISE EXCEPTION
      'Importen kan inte ångras automatiskt eftersom dess importerade verifikationer inte längre är kompletta (% av % hittades).',
      v_normal_import_count, v_batch.imported_count
      USING ERRCODE = '23514';
  END IF;

  SELECT count(*)
    INTO v_opening_balance_count
  FROM public.transactions
  WHERE user_id = v_user_id
    AND import_batch_id = p_import_batch_id
    AND (
      source = 'sie_opening_balance'
      OR (
        source = 'sie_import'
        AND description = 'Öppningsbalans'
        AND source_ver_series IS NULL
        AND source_ver_number IS NULL
      )
    );

  IF v_opening_balance_count > 1 THEN
    RAISE EXCEPTION 'Importen innehåller fler än en ingående balans och kan inte ångras automatiskt.'
      USING ERRCODE = '23514';
  END IF;

  IF v_linked_tx_count = 0 THEN
    RAISE EXCEPTION 'Importen saknar bokförda transaktioner och kan inte ångras automatiskt.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Validate the entire authoritative batch before the first correction write.
  FOR v_original IN
    SELECT *
    FROM public.transactions
    WHERE user_id = v_user_id
      AND import_batch_id = p_import_batch_id
      AND source IN ('sie_import', 'sie_opening_balance')
    ORDER BY date, id
  LOOP
    SELECT
      count(*),
      count(DISTINCT ver_nr),
      min(ver_nr)
    INTO
      v_entry_count,
      v_distinct_ver_count,
      v_original_ver_nr
    FROM public.journal_entries
    WHERE transaction_id = v_original.id
      AND user_id = v_user_id;

    IF v_entry_count = 0 OR v_original_ver_nr IS NULL THEN
      RAISE EXCEPTION
        'Importen kan inte ångras automatiskt eftersom en importerad verifikation saknar journalposter.'
        USING ERRCODE = 'P0002';
    END IF;

    IF v_distinct_ver_count <> 1 THEN
      RAISE EXCEPTION
        'Importen kan inte ångras automatiskt eftersom en importerad transaktion har inkonsekventa verifikationsnummer.'
        USING ERRCODE = '23514';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.transactions c
      WHERE c.user_id = v_user_id
        AND coalesce(c.is_correction, false) = true
        AND c.corrects_ver_nr = v_original_ver_nr
    ) THEN
      RAISE EXCEPTION
        'Importen kan inte ångras automatiskt eftersom VER-% redan har korrigerats.',
        v_original_ver_nr
        USING ERRCODE = '23514';
    END IF;

    v_correction_date := greatest(current_date, v_original.date);

    IF EXISTS (
      SELECT 1
      FROM public.closed_years
      WHERE user_id = v_user_id
        AND year = extract(year from v_correction_date)::int
    ) THEN
      RAISE EXCEPTION
        'Importen kan inte ångras eftersom korrigeringsåret % är låst (VER-%).',
        extract(year from v_correction_date)::int,
        v_original_ver_nr
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  RETURN to_jsonb(v_batch);
END;
$function$;
CREATE FUNCTION public.sie_undo_rows_v1(u uuid,tx uuid,ver integer,filename text) RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
 SELECT coalesce(jsonb_agg(jsonb_build_object('original_row_id',e.id,'account_number',e.account_number,'debit',e.credit,'credit',e.debit,'description','Ångrad SIE-import '||filename||' – korrigering av VER-'||ver||': '||coalesce(e.description,'')) ORDER BY e.id),'[]') FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=tx;
$f$;
CREATE FUNCTION public.sie_undo_plan_v1(p_import_batch_id uuid) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();b jsonb;t public.transactions;journal jsonb;rows jsonb;bookings jsonb:='[]';ctx jsonb;ids uuid[];vers integer[];ver integer;BEGIN
 b:=public.sie_undo_facts_v1(p_import_batch_id);
 FOR t IN SELECT * FROM transactions WHERE user_id=u AND import_batch_id=p_import_batch_id AND source IN('sie_import','sie_opening_balance') ORDER BY date,id LOOP
  SELECT min(ver_nr),jsonb_agg(to_jsonb(e) ORDER BY e.id) INTO ver,journal FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=t.id;
  ids:=array_append(ids,t.id);vers:=array_append(vers,ver);rows:=public.sie_undo_rows_v1(u,t.id,ver,b->>'filename');
  bookings:=bookings||jsonb_build_array(jsonb_build_object('original',to_jsonb(t),'original_ver',ver,'original_journal',journal,'opening_balance',t.source='sie_opening_balance' OR(t.description='Öppningsbalans' AND t.source_ver_series IS NULL AND t.source_ver_number IS NULL),'date',greatest(current_date,t.date),'rows',rows,'debit',(SELECT sum((r->>'debit')::numeric) FROM jsonb_array_elements(rows)r),'credit',(SELECT sum((r->>'credit')::numeric) FROM jsonb_array_elements(rows)r)));
 END LOOP;
 SELECT jsonb_build_object('ne',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.journal_entry_id),'[]') FROM ne_sales_classifications c WHERE c.user_id=u AND c.transaction_id=ANY(ids)),
 'corrections',(SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY t.id),'[]') FROM transactions t WHERE t.user_id=u AND t.is_correction=true AND t.corrects_ver_nr=ANY(vers)),
 'periods',(SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY v.id),'[]') FROM vat_periods v WHERE v.user_id=u AND EXISTS(SELECT 1 FROM(SELECT e.date d FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=ANY(ids) UNION SELECT (b->>'date')::date FROM jsonb_array_elements(bookings)b)ds WHERE ds.d BETWEEN v.period_start AND v.period_end)),
 'years',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.year),'[]') FROM closed_years c WHERE c.user_id=u AND c.year IN(SELECT extract(year FROM d)::int FROM(SELECT e.date d FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=ANY(ids) UNION SELECT (b->>'date')::date FROM jsonb_array_elements(bookings)b)ds))) INTO ctx;
 RETURN jsonb_build_object('contract','sie-undo-review-v1','version',1,'user_id',u,'import_batch_id',p_import_batch_id,'batch',b,'bookings',bookings,'context',ctx);END $f$;
CREATE FUNCTION public.preview_sie_undo_review(p_import_batch_id uuid) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$ SELECT public.sie_undo_plan_v1(p_import_batch_id) $f$;
CREATE OR REPLACE FUNCTION public.sie_undo_execute_v1(p_import_batch_id uuid,p_expected_review jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY INVOKER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  plan jsonb;
  v_batch public.import_batches%ROWTYPE;
  v_original public.transactions%ROWTYPE;

  v_original_ver_nr integer;
  v_next_ver_nr integer;
  v_correction_date date;
  v_corr_tx_id uuid;

  v_entry_count integer;
  v_distinct_ver_count integer;
  v_linked_tx_count integer;
  v_normal_import_count integer;
  v_opening_balance_count integer;
  v_correction_count integer := 0;

  -- 3B.5a: read-only pre-scan + VAT concurrency state
  v_pre_batch public.import_batches%ROWTYPE;
  v_pre_linked_tx_count integer := 0;
  v_pre_transaction_fingerprint jsonb := '[]'::jsonb;
  v_actual_transaction_fingerprint jsonb := '[]'::jsonb;
  v_locked_vat_dates date[] := ARRAY[]::date[];
  v_actual_vat_dates date[] := ARRAY[]::date[];
  v_vat_row record;
  v_period_ok boolean;
  v_matching_vat_periods integer := 0;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_import_batch_id IS NULL THEN
    RAISE EXCEPTION 'Import-ID saknas.'
      USING ERRCODE = '22023';
  END IF;

  -- ── READ-ONLY PRE-SCAN ───────────────────────────────────────
  -- Discover every VAT-relevant undo month before taking any row lock.
  -- Global order:
  -- VAT advisory locks -> other advisory locks -> row locks -> protected writes.
  SELECT *
    INTO v_pre_batch
  FROM public.import_batches
  WHERE id = p_import_batch_id
    AND user_id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SIE-importen hittades inte eller tillhör inte dig.'
      USING ERRCODE = '42501';
  END IF;

  SELECT count(*)
    INTO v_pre_linked_tx_count
  FROM public.transactions
  WHERE user_id = v_user_id
    AND import_batch_id = p_import_batch_id
    AND source IN ('sie_import', 'sie_opening_balance');

  SELECT coalesce(
           jsonb_agg(
             jsonb_build_object(
               'id', t.id,
               'date', t.date,
               'source', t.source,
               'import_batch_id', t.import_batch_id
             )
             ORDER BY t.id
           ),
           '[]'::jsonb
         )
    INTO v_pre_transaction_fingerprint
  FROM public.transactions t
  WHERE t.user_id = v_user_id
    AND t.import_batch_id = p_import_batch_id
    AND t.source IN ('sie_import', 'sie_opening_balance');

  -- KAN-71: lock original JOURNAL months as well as correction months.
  -- All 26xx rows count here, including ambiguous 2645/other VAT accounts.
  SELECT coalesce(array_agg(DISTINCT d), ARRAY[]::date[])
    INTO v_locked_vat_dates
  FROM public.transactions t
  JOIN public.journal_entries e ON e.transaction_id = t.id AND e.user_id = v_user_id
  CROSS JOIN LATERAL unnest(ARRAY[e.date, greatest(current_date, t.date)]) AS dates(d)
  WHERE t.user_id = v_user_id
    AND t.import_batch_id = p_import_batch_id
    AND t.source IN ('sie_import', 'sie_opening_balance')
    AND e.account_number LIKE '26%';

  IF coalesce(array_length(v_locked_vat_dates, 1), 0) > 0 THEN
    PERFORM public.lock_vat_months(v_user_id, v_locked_vat_dates);
  END IF;

  -- ── AUTHORITATIVE ROW LOCKS ──────────────────────────────────
  -- Batch row lock comes only after every required VAT month lock.
  SELECT *
    INTO v_batch
  FROM public.import_batches
  WHERE id = p_import_batch_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'SIE-importen hittades inte eller tillhör inte dig.'
      USING ERRCODE = '42501';
  END IF;

  -- Fail closed if batch identity/state used during pre-scan changed.
  IF v_batch.status IS DISTINCT FROM v_pre_batch.status
     OR v_batch.imported_count IS DISTINCT FROM v_pre_batch.imported_count
     OR v_batch.file_hash IS DISTINCT FROM v_pre_batch.file_hash THEN
    RAISE EXCEPTION
      'SIE-importens status eller innehåll ändrades under ångringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  IF v_batch.status = 'undone' THEN
    RAISE EXCEPTION 'SIE-importen är redan ångrad.'
      USING ERRCODE = '23514';
  END IF;

  IF v_batch.status <> 'completed' THEN
    RAISE EXCEPTION 'Endast en slutförd SIE-import kan ångras (status: %).', v_batch.status
      USING ERRCODE = '23514';
  END IF;

  -- A previous/partial undo must never be hidden behind batch status.
  IF EXISTS (
    SELECT 1
    FROM public.transactions
    WHERE user_id = v_user_id
      AND import_batch_id = p_import_batch_id
      AND source = 'sie_import_undo'
  ) THEN
    RAISE EXCEPTION 'Importen har redan automatiska rättelser och kan inte ångras igen.'
      USING ERRCODE = '23514';
  END IF;

  -- Lock every imported original deterministically, after the batch row lock.
  PERFORM 1
  FROM public.transactions
  WHERE user_id = v_user_id
    AND import_batch_id = p_import_batch_id
    AND source IN ('sie_import', 'sie_opening_balance')
  ORDER BY id
  FOR UPDATE;

  -- Revalidate the authoritative transaction set after row locking.
  SELECT count(*)
    INTO v_linked_tx_count
  FROM public.transactions
  WHERE user_id = v_user_id
    AND import_batch_id = p_import_batch_id
    AND source IN ('sie_import', 'sie_opening_balance');

  IF v_linked_tx_count IS DISTINCT FROM v_pre_linked_tx_count THEN
    RAISE EXCEPTION
      'SIE-importens transaktioner ändrades under ångringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  SELECT coalesce(
           jsonb_agg(
             jsonb_build_object(
               'id', t.id,
               'date', t.date,
               'source', t.source,
               'import_batch_id', t.import_batch_id
             )
             ORDER BY t.id
           ),
           '[]'::jsonb
         )
    INTO v_actual_transaction_fingerprint
  FROM public.transactions t
  WHERE t.user_id = v_user_id
    AND t.import_batch_id = p_import_batch_id
    AND t.source IN ('sie_import', 'sie_opening_balance');

  IF v_actual_transaction_fingerprint IS DISTINCT FROM v_pre_transaction_fingerprint THEN
    RAISE EXCEPTION
      'SIE-importens transaktionsuppsättning ändrades under ångringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  -- Stabilize original journal rows after transaction row locks and before protected VAT reads/writes.
  PERFORM 1
  FROM public.journal_entries e
  JOIN public.transactions t ON t.id = e.transaction_id
  WHERE t.user_id = v_user_id
    AND t.import_batch_id = p_import_batch_id
    AND t.source IN ('sie_import', 'sie_opening_balance')
    AND e.user_id = v_user_id
  ORDER BY e.transaction_id, e.id
  FOR UPDATE OF e;

  -- Recompute every VAT-relevant undo date from authoritative data.
  -- KAN-71: lock original JOURNAL months as well as correction months.
  -- All 26xx rows count here, including ambiguous 2645/other VAT accounts.
  SELECT coalesce(array_agg(DISTINCT d), ARRAY[]::date[])
    INTO v_actual_vat_dates
  FROM public.transactions t
  JOIN public.journal_entries e ON e.transaction_id = t.id AND e.user_id = v_user_id
  CROSS JOIN LATERAL unnest(ARRAY[e.date, greatest(current_date, t.date)]) AS dates(d)
  WHERE t.user_id = v_user_id
    AND t.import_batch_id = p_import_batch_id
    AND t.source IN ('sie_import', 'sie_opening_balance')
    AND e.account_number LIKE '26%';

  -- Never acquire a new VAT lock after row locks. If authoritative data would
  -- require a month absent from pre-scan, fail closed and let the caller retry.
  IF EXISTS (
    SELECT 1
    FROM (
      SELECT DISTINCT date_trunc('month', d)::date AS month_start
      FROM unnest(v_actual_vat_dates) AS x(d)
      WHERE d IS NOT NULL
      EXCEPT
      SELECT DISTINCT date_trunc('month', d)::date AS month_start
      FROM unnest(v_locked_vat_dates) AS x(d)
      WHERE d IS NOT NULL
    ) missing
  ) THEN
    RAISE EXCEPTION
      'Momsrelevant importdata ändrades under ångringen. Försök igen.'
      USING ERRCODE = '40001';
  END IF;

  -- KAN-71: after all month, batch, transaction and journal locks,
  -- verify every original VAT row and its correction share ONE open period.
  -- Period rows are locked before checking state; close/declare use the same
  -- month lock domain. No original history or period state is rewritten.
  FOR v_vat_row IN
    SELECT e.date AS original_date, greatest(current_date, t.date) AS correction_date,
           e.account_number
    FROM public.transactions t
    JOIN public.journal_entries e ON e.transaction_id = t.id AND e.user_id = v_user_id
    WHERE t.user_id = v_user_id AND t.import_batch_id = p_import_batch_id
      AND t.source IN ('sie_import', 'sie_opening_balance')
      AND e.account_number LIKE '26%'
    ORDER BY e.date, t.id, e.id
  LOOP
    IF v_vat_row.original_date IS NULL
       OR extract(year FROM v_vat_row.original_date) <> extract(year FROM v_vat_row.correction_date)
       OR EXISTS (SELECT 1 FROM public.closed_years cy WHERE cy.user_id = v_user_id
         AND cy.year IN (extract(year FROM v_vat_row.original_date)::integer,
                         extract(year FROM v_vat_row.correction_date)::integer)) THEN
      RAISE EXCEPTION 'SIE-importen kan inte återställas automatiskt över ett årsskifte eller ett låst år. Historiska momsperioder kräver separat hantering.'
        USING ERRCODE = '23514';
    END IF;

    PERFORM 1 FROM public.vat_periods vp
    WHERE vp.user_id = v_user_id
      AND (v_vat_row.original_date BETWEEN vp.period_start AND vp.period_end
        OR v_vat_row.correction_date BETWEEN vp.period_start AND vp.period_end)
    ORDER BY vp.id FOR UPDATE;

    SELECT count(*)::integer,
      bool_and(vp.source = 'sololedger' AND vp.status = 'open'
        AND v_vat_row.original_date BETWEEN vp.period_start AND vp.period_end
        AND v_vat_row.correction_date BETWEEN vp.period_start AND vp.period_end)
    INTO v_matching_vat_periods, v_period_ok
    FROM public.vat_periods vp
    WHERE vp.user_id = v_user_id
      AND (v_vat_row.original_date BETWEEN vp.period_start AND vp.period_end
        OR v_vat_row.correction_date BETWEEN vp.period_start AND vp.period_end);

    IF v_matching_vat_periods <> 1 OR v_period_ok IS NOT TRUE THEN
      RAISE EXCEPTION 'SIE-importen kan bara återställas automatiskt när original och rättelse hör till samma verifierade öppna momsperiod. Stängda, deklarerade eller historiska momsperioder kräver separat hantering.'
        USING ERRCODE = '23514';
    END IF;

    IF v_vat_row.account_number IN ('2614', '2624', '2634', '2645') THEN
      RAISE EXCEPTION 'SIE-importen innehåller osäker omvänd moms och kan inte återställas automatiskt. Momsunderlaget behöver kontrolleras; historiska momsperioder kräver separat hantering.'
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  -- ── EXISTING FULL-BATCH VALIDATION ───────────────────────────
  -- Keep the existing all-or-nothing checks before the first correction write.
  SELECT count(*)
    INTO v_normal_import_count
  FROM public.transactions
  WHERE user_id = v_user_id
    AND import_batch_id = p_import_batch_id
    AND source = 'sie_import'
    AND NOT (
      description = 'Öppningsbalans'
      AND source_ver_series IS NULL
      AND source_ver_number IS NULL
    );

  IF v_normal_import_count <> v_batch.imported_count THEN
    RAISE EXCEPTION
      'Importen kan inte ångras automatiskt eftersom dess importerade verifikationer inte längre är kompletta (% av % hittades).',
      v_normal_import_count, v_batch.imported_count
      USING ERRCODE = '23514';
  END IF;

  SELECT count(*)
    INTO v_opening_balance_count
  FROM public.transactions
  WHERE user_id = v_user_id
    AND import_batch_id = p_import_batch_id
    AND (
      source = 'sie_opening_balance'
      OR (
        source = 'sie_import'
        AND description = 'Öppningsbalans'
        AND source_ver_series IS NULL
        AND source_ver_number IS NULL
      )
    );

  IF v_opening_balance_count > 1 THEN
    RAISE EXCEPTION 'Importen innehåller fler än en ingående balans och kan inte ångras automatiskt.'
      USING ERRCODE = '23514';
  END IF;

  IF v_linked_tx_count = 0 THEN
    RAISE EXCEPTION 'Importen saknar bokförda transaktioner och kan inte ångras automatiskt.'
      USING ERRCODE = 'P0002';
  END IF;

  -- Validate the entire authoritative batch before the first correction write.
  FOR v_original IN
    SELECT *
    FROM public.transactions
    WHERE user_id = v_user_id
      AND import_batch_id = p_import_batch_id
      AND source IN ('sie_import', 'sie_opening_balance')
    ORDER BY date, id
  LOOP
    SELECT
      count(*),
      count(DISTINCT ver_nr),
      min(ver_nr)
    INTO
      v_entry_count,
      v_distinct_ver_count,
      v_original_ver_nr
    FROM public.journal_entries
    WHERE transaction_id = v_original.id
      AND user_id = v_user_id;

    IF v_entry_count = 0 OR v_original_ver_nr IS NULL THEN
      RAISE EXCEPTION
        'Importen kan inte ångras automatiskt eftersom en importerad verifikation saknar journalposter.'
        USING ERRCODE = 'P0002';
    END IF;

    IF v_distinct_ver_count <> 1 THEN
      RAISE EXCEPTION
        'Importen kan inte ångras automatiskt eftersom en importerad transaktion har inkonsekventa verifikationsnummer.'
        USING ERRCODE = '23514';
    END IF;

    IF EXISTS (
      SELECT 1
      FROM public.transactions c
      WHERE c.user_id = v_user_id
        AND coalesce(c.is_correction, false) = true
        AND c.corrects_ver_nr = v_original_ver_nr
    ) THEN
      RAISE EXCEPTION
        'Importen kan inte ångras automatiskt eftersom VER-% redan har korrigerats.',
        v_original_ver_nr
        USING ERRCODE = '23514';
    END IF;

    v_correction_date := greatest(current_date, v_original.date);

    IF EXISTS (
      SELECT 1
      FROM public.closed_years
      WHERE user_id = v_user_id
        AND year = extract(year from v_correction_date)::int
    ) THEN
      RAISE EXCEPTION
        'Importen kan inte ångras eftersom korrigeringsåret % är låst (VER-%).',
        extract(year from v_correction_date)::int,
        v_original_ver_nr
        USING ERRCODE = '23514';
    END IF;
  END LOOP;

  IF p_expected_review IS NOT NULL THEN plan:=public.sie_undo_plan_v1(p_import_batch_id);IF plan IS DISTINCT FROM p_expected_review THEN RAISE EXCEPTION 'SIE-underlaget har ändrats. Granska hela ångringen igen.' USING ERRCODE='23514';END IF;END IF;
  -- ── Skapa rättelser ────────────────────────────────────────
  -- Först när hela batchen är validerad skapar vi en spegelverifikation
  -- per importerad transaktion.
  FOR v_original IN
    SELECT *
    FROM public.transactions
    WHERE user_id = v_user_id
      AND import_batch_id = p_import_batch_id
      AND source IN ('sie_import', 'sie_opening_balance')
    ORDER BY date, id
  LOOP
    SELECT min(ver_nr)
      INTO v_original_ver_nr
    FROM public.journal_entries
    WHERE transaction_id = v_original.id
      AND user_id = v_user_id;

    v_correction_date := greatest(current_date, v_original.date);

    SELECT public.get_next_ver_nr(v_user_id)
      INTO v_next_ver_nr;

    IF v_next_ver_nr IS NULL THEN
      RAISE EXCEPTION 'Kunde inte generera verifikationsnummer vid ångring av SIE-import.';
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
      user_id,
      source,
      import_batch_id
    ) VALUES (
      v_correction_date,
      '↩ Ångrad SIE-import: ' || v_batch.filename || ' – korrigering av VER-' || v_original_ver_nr,
      v_original.amount,
      v_original.type,
      v_original.vat_rate,
      true,
      true,
      v_original_ver_nr,
      v_user_id,
      'sie_import_undo',
      p_import_batch_id
    )
    RETURNING id INTO v_corr_tx_id;

    INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id) SELECT v_corr_tx_id,v_next_ver_nr,x.account_number,x.debit,x.credit,x.description,v_correction_date,v_user_id FROM jsonb_to_recordset(public.sie_undo_rows_v1(v_user_id,v_original.id,v_original_ver_nr,v_batch.filename))x(account_number text,debit numeric,credit numeric,description text);

    v_correction_count := v_correction_count + 1;
  END LOOP;

  UPDATE public.import_batches
  SET status = 'undone',
      undone_at = now()
  WHERE id = p_import_batch_id
    AND user_id = v_user_id;

  RETURN jsonb_build_object(
    'success', true,
    'import_batch_id', p_import_batch_id,
    'filename', v_batch.filename,
    'status', 'undone',
    'correction_count', v_correction_count,
    'undone_at', now()
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.undo_sie_import_atomic(p_import_batch_id uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $f$ SELECT public.sie_undo_execute_v1(p_import_batch_id,NULL) $f$;
CREATE FUNCTION public.sie_undo_attempt_v1(p_import_batch_id uuid,p_key uuid,p_review_version integer,p_expected_review jsonb,p_resolve boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid();req jsonb;s public.standard_booking_idempotency;r jsonb;detail text;BEGIN
 PERFORM public.lock_accounting_year_boundary(u,true);
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000';END IF;
 IF p_key IS NULL OR p_import_batch_id IS NULL OR p_review_version IS DISTINCT FROM 1 OR jsonb_typeof(p_expected_review) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'Ogiltigt granskat SIE-försök.' USING ERRCODE='22023';END IF;
 req:=jsonb_build_object('import_batch_id',p_import_batch_id,'review_version',p_review_version,'expected_review',p_expected_review);
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||u::text||':'||p_key::text,0));
 SELECT * INTO s FROM standard_booking_idempotency WHERE user_id=u AND idempotency_key=p_key;
 IF FOUND THEN IF s.booking_kind<>'sie_undo_review' OR s.request_payload IS DISTINCT FROM req THEN RAISE EXCEPTION 'Försöksnyckeln hör till ett annat underlag.' USING ERRCODE='23505';END IF;RETURN s.result||jsonb_build_object('idempotent_replay',true);END IF;
 IF p_resolve THEN r:=jsonb_build_object('success',false,'outcome','rejected','message','SIE-försöket är säkert avslutat. Ingen ångring genomfördes med denna nyckel.');
 ELSE BEGIN
  r:=public.sie_undo_execute_v1(p_import_batch_id,p_expected_review);
  r:=r||jsonb_build_object('outcome','succeeded','package',(SELECT jsonb_agg(jsonb_build_object('transaction_id',t.id,'ver_nr',(SELECT min(e.ver_nr) FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=t.id),'corrects_ver_nr',t.corrects_ver_nr,'date',t.date) ORDER BY t.corrects_ver_nr) FROM transactions t WHERE t.user_id=u AND t.import_batch_id=p_import_batch_id AND t.source='sie_import_undo'));
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008' OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' OR SQLSTATE '42501' OR SQLSTATE 'P0001' OR SQLSTATE 'P0002' THEN GET STACKED DIAGNOSTICS detail=PG_EXCEPTION_DETAIL;r:=jsonb_build_object('success',false,'outcome','rejected','message',SQLERRM,'details',detail);END;END IF;
 r:=r||jsonb_build_object('review_contract','sie-undo-review-v1','attempt_user',u,'attempt_key',p_key,'attempt_request',req,'attempt_closed',true);
 INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(u,p_key,'sie_undo_review',req,r);RETURN r;END $f$;
CREATE FUNCTION public.confirm_sie_undo_review(p_import_batch_id uuid,p_key uuid,p_review_version integer,p_expected_review jsonb) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $f$ SELECT public.sie_undo_attempt_v1(p_import_batch_id,p_key,p_review_version,p_expected_review,false) $f$;
CREATE FUNCTION public.resolve_sie_undo_review(p_import_batch_id uuid,p_key uuid,p_review_version integer,p_expected_review jsonb) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $f$ SELECT public.sie_undo_attempt_v1(p_import_batch_id,p_key,p_review_version,p_expected_review,true) $f$;
REVOKE ALL ON FUNCTION public.sie_undo_facts_v1(uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.sie_undo_rows_v1(uuid,uuid,integer,text) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.sie_undo_plan_v1(uuid) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.sie_undo_execute_v1(uuid,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.sie_undo_attempt_v1(uuid,uuid,integer,jsonb,boolean) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.preview_sie_undo_review(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.preview_sie_undo_review(uuid) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.confirm_sie_undo_review(uuid,uuid,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.confirm_sie_undo_review(uuid,uuid,integer,jsonb) TO authenticated,service_role;
REVOKE ALL ON FUNCTION public.resolve_sie_undo_review(uuid,uuid,integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.resolve_sie_undo_review(uuid,uuid,integer,jsonb) TO authenticated,service_role;
COMMIT;
