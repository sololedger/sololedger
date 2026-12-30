-- KAN-153 5W.2: add exact annual review/receipt; retain native economics and old replay.
BEGIN;
DO $pre$ BEGIN
IF pg_get_functiondef('book_fixed_asset_depreciation_checked(jsonb)'::regprocedure) IS DISTINCT FROM $before$CREATE OR REPLACE FUNCTION public.book_fixed_asset_depreciation_checked(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE y integer; state jsonb; result jsonb; previous jsonb;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(),false);
  PERFORM public.lock_inventory_boundary();
  IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_payload->>'fiscal_year' !~ '^20[0-9]{2}$' THEN
    RAISE EXCEPTION 'Ogiltigt avskrivningsunderlag.' USING ERRCODE='22023'; END IF;
  y:=(p_payload->>'fiscal_year')::integer;
  IF p_payload->'normal_calendar_year_confirmed' IS DISTINCT FROM 'true'::jsonb
    OR p_payload->'all_purchases_complete' IS DISTINCT FROM 'true'::jsonb
    OR p_payload->>'year_start' IS DISTINCT FROM make_date(y,1,1)::text
    OR p_payload->>'year_end' IS DISTINCT FROM make_date(y,12,31)::text THEN
    RAISE EXCEPTION 'Bekräfta ett känt tolvmånadersår januari–december och att årets inventarieköp är färdiga. Okänd, förkortad eller förlängd årslängd stöds inte.' USING ERRCODE='23514'; END IF;
  SELECT audit_snapshot->'confirmedRequest' INTO previous FROM public.fixed_asset_depreciation_runs WHERE user_id=auth.uid() AND fiscal_year=y;
  IF FOUND THEN
    IF previous IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'Årsavskrivningen är redan bokförd med annat underlag. Automatisk rättelse stöds inte.' USING ERRCODE='23505'; END IF;
    RETURN public.book_fixed_asset_depreciation_unchecked_inventory(y);
  END IF;
  state:=public.inventory_depreciation_state(y);
  IF state->>'status'<>'ready' THEN RAISE EXCEPTION 'Det finns inget nytt avskrivningsunderlag.' USING ERRCODE='23514'; END IF;
  IF p_payload->>'expected_signature' IS DISTINCT FROM state->>'signature'
    OR p_payload->'expected_amount' IS DISTINCT FROM state->'depreciation_amount' THEN
    RAISE EXCEPTION 'Avskrivningsunderlaget har ändrats. Uppdatera och granska beloppet igen.' USING ERRCODE='23514'; END IF;
  result:=public.book_fixed_asset_depreciation_unchecked_inventory(y);
  IF result->'depreciation_amount' IS DISTINCT FROM state->'depreciation_amount'
    OR result->'basis_amount' IS DISTINCT FROM state->'basis_amount' THEN
    RAISE EXCEPTION 'Avskrivningsberäkningen stämmer inte med granskat underlag.' USING ERRCODE='23514'; END IF;
  UPDATE public.fixed_asset_depreciation_runs SET audit_snapshot=audit_snapshot||jsonb_build_object(
    'confirmedRequest',p_payload,'contract','inventory-k1-calendar-v1') WHERE id=(result->>'depreciation_run_id')::uuid AND user_id=auth.uid();
  RETURN result;
END $function$
$before$ THEN RAISE EXCEPTION '5W unexpected deployed definition: book_fixed_asset_depreciation_checked(jsonb)'; END IF;
IF pg_get_functiondef('book_fixed_asset_depreciation_unchecked_inventory(integer)'::regprocedure) IS DISTINCT FROM $before$CREATE OR REPLACE FUNCTION public.book_fixed_asset_depreciation_unchecked_inventory(p_fiscal_year integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_year_end date;
  v_tax_params jsonb;
  v_price_base_amount numeric;
  v_half_price_base_amount numeric;
  v_rule_version text;
  v_basis_amount numeric;
  v_depreciation_amount numeric;
  v_full_writeoff boolean;
  v_method text;
  v_ver_nr integer;
  v_tx_id uuid;
  v_run_id uuid;
  v_audit_snapshot jsonb;
  v_existing public.fixed_asset_depreciation_runs%ROWTYPE;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_fiscal_year IS NULL OR p_fiscal_year < 1900 OR p_fiscal_year > 9999 THEN
    RAISE EXCEPTION 'Ogiltigt räkenskapsår.'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_existing
  FROM public.fixed_asset_depreciation_runs
  WHERE user_id = v_user_id
    AND fiscal_year = p_fiscal_year;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', true,
      'idempotent_replay', true,
      'depreciation_run_id', v_existing.id,
      'transaction_id', v_existing.transaction_id,
      'fiscal_year', v_existing.fiscal_year,
      'ver_nr', (
        SELECT min(je.ver_nr)
        FROM public.journal_entries je
        WHERE je.transaction_id = v_existing.transaction_id
          AND je.user_id = v_user_id
      ),
      'depreciation_amount', v_existing.depreciation_amount,
      'basis_amount', v_existing.basis_amount,
      'full_writeoff_applied', v_existing.full_writeoff_applied,
      'method', v_existing.method,
      'rule_year', v_existing.rule_year,
      'rule_version', v_existing.rule_version,
      'half_price_base_amount', v_existing.half_price_base_amount
    );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = p_fiscal_year
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.', p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  v_year_end := make_date(p_fiscal_year, 12, 31);
  v_tax_params := public.get_tax_rule_parameters_for_year(p_fiscal_year);
  v_price_base_amount := (v_tax_params->>'priceBaseAmount')::numeric;
  v_half_price_base_amount := (v_tax_params->>'halfPriceBaseAmount')::numeric;
  v_rule_version := v_tax_params->>'ruleVersion';

  IF NOT EXISTS (
    SELECT 1
    FROM public.fixed_assets
    WHERE user_id = v_user_id
      AND decision_type = 'capitalized'
      AND status = 'active'
      AND acquisition_date <= v_year_end
  ) THEN
    RAISE EXCEPTION 'Det finns inga aktiva inventarier att skriva av för år %.', p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  SELECT round(coalesce(sum(coalesce(je.debit, 0) - coalesce(je.credit, 0)), 0), 2)
    INTO v_basis_amount
  FROM public.journal_entries je
  WHERE je.user_id = v_user_id
    AND je.date <= v_year_end
    AND je.account_number BETWEEN '1220' AND '1249';

  IF v_basis_amount IS NULL OR v_basis_amount <= 0 THEN
    RAISE EXCEPTION 'Inventariernas bokförda värde är inte positivt för år %. Kontroll krävs.', p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  v_full_writeoff := v_basis_amount <= v_half_price_base_amount;

  IF v_full_writeoff THEN
    v_depreciation_amount := v_basis_amount;
    v_method := 'k1_half_pbb_full_writeoff';
  ELSE
    v_depreciation_amount := round((v_basis_amount * 0.30)::numeric, 2);
    v_method := 'k1_main_rule_30_percent';
  END IF;

  IF v_depreciation_amount <= 0 OR v_depreciation_amount > v_basis_amount THEN
    RAISE EXCEPTION 'Beräknad avskrivning är ogiltig.'
      USING ERRCODE = '23514';
  END IF;

  SELECT public.get_next_ver_nr(v_user_id) INTO v_ver_nr;
  IF v_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte generera verifikationsnummer.';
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
    v_year_end,
    'Årets avskrivning inventarier ' || p_fiscal_year,
    v_depreciation_amount,
    NULL,
    0,
    true,
    'fixed_asset_depreciation'
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.journal_entries (
    transaction_id, ver_nr, account_number, debit, credit, description, date, user_id
  ) VALUES
    (
      v_tx_id, v_ver_nr, '7830',
      v_depreciation_amount, 0,
      'Årets avskrivning inventarier ' || p_fiscal_year,
      v_year_end, v_user_id
    ),
    (
      v_tx_id, v_ver_nr, '1220',
      0, v_depreciation_amount,
      'Årets avskrivning inventarier ' || p_fiscal_year,
      v_year_end, v_user_id
    );

  v_audit_snapshot := jsonb_build_object(
    'schemaVersion', 'fixed-asset-depreciation-v1',
    'rule', jsonb_build_object(
      'taxYear', p_fiscal_year,
      'ruleVersion', v_rule_version,
      'priceBaseAmount', v_price_base_amount,
      'halfPriceBaseAmount', v_half_price_base_amount,
      'collectiveFullWriteoffComparison', 'lte',
      'ordinaryDecliningBalancePercent', 30
    ),
    'calculation', jsonb_build_object(
      'basisAmount', v_basis_amount,
      'depreciationAmount', v_depreciation_amount,
      'fullWriteoffApplied', v_full_writeoff,
      'method', v_method
    ),
    'journal', jsonb_build_object(
      'transactionId', v_tx_id,
      'verNr', v_ver_nr
    )
  );

  INSERT INTO public.fixed_asset_depreciation_runs (
    user_id,
    fiscal_year,
    transaction_id,
    basis_amount,
    depreciation_amount,
    method,
    rule_year,
    rule_version,
    price_base_amount,
    half_price_base_amount,
    full_writeoff_applied,
    audit_snapshot
  ) VALUES (
    v_user_id,
    p_fiscal_year,
    v_tx_id,
    v_basis_amount,
    v_depreciation_amount,
    v_method,
    p_fiscal_year,
    v_rule_version,
    v_price_base_amount,
    v_half_price_base_amount,
    v_full_writeoff,
    v_audit_snapshot
  )
  RETURNING id INTO v_run_id;

  INSERT INTO public.fixed_asset_events (
    user_id, asset_id, transaction_id, event_type, event_date, fiscal_year, amount, audit_snapshot
  ) VALUES (
    v_user_id,
    NULL,
    v_tx_id,
    'depreciation',
    v_year_end,
    p_fiscal_year,
    v_depreciation_amount,
    v_audit_snapshot
  );

  RETURN jsonb_build_object(
    'success', true,
    'idempotent_replay', false,
    'depreciation_run_id', v_run_id,
    'transaction_id', v_tx_id,
    'fiscal_year', p_fiscal_year,
    'ver_nr', v_ver_nr,
    'basis_amount', v_basis_amount,
    'depreciation_amount', v_depreciation_amount,
    'full_writeoff_applied', v_full_writeoff,
    'method', v_method,
    'rule_year', p_fiscal_year,
    'rule_version', v_rule_version,
    'half_price_base_amount', v_half_price_base_amount
  );
END;
$function$
$before$ THEN RAISE EXCEPTION '5W unexpected deployed definition: book_fixed_asset_depreciation_unchecked_inventory(integer)'; END IF;
IF pg_get_functiondef('get_fixed_asset_depreciation_preview(integer)'::regprocedure) IS DISTINCT FROM $before$CREATE OR REPLACE FUNCTION public.get_fixed_asset_depreciation_preview(p_fiscal_year integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(),false);
  PERFORM public.lock_inventory_boundary();
  BEGIN RETURN public.inventory_depreciation_state(p_fiscal_year);
  EXCEPTION WHEN check_violation THEN RETURN jsonb_build_object('status','blocked','reason',SQLERRM); END;
END $function$
$before$ THEN RAISE EXCEPTION '5W unexpected deployed definition: get_fixed_asset_depreciation_preview(integer)'; END IF;
IF pg_get_functiondef('inventory_depreciation_state(integer)'::regprocedure) IS DISTINCT FROM $before$CREATE OR REPLACE FUNCTION public.inventory_depreciation_state(p_year integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  u uuid:=auth.uid(); end_date date; rules jsonb; half_pbb numeric;
  acquisitions numeric; depreciation numeric; balance numeric; basis numeric;
  amount numeric; signature text; run public.fixed_asset_depreciation_runs%ROWTYPE;
  prior_run record; prior_basis numeric; prior_half numeric;
BEGIN
  IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
  IF p_year IS NULL OR p_year<2025 OR p_year>extract(year FROM current_date)::integer THEN
    RAISE EXCEPTION 'Året stöds inte för normal K1-avskrivning.' USING ERRCODE='23514'; END IF;
  end_date:=make_date(p_year,12,31);
  rules:=public.get_tax_rule_parameters_for_year(p_year);
  half_pbb:=(rules->>'halfPriceBaseAmount')::numeric;
  SELECT * INTO run FROM public.fixed_asset_depreciation_runs WHERE user_id=u AND fiscal_year=p_year;
  SELECT coalesce(sum(capitalized_amount),0) INTO acquisitions FROM public.fixed_assets
    WHERE user_id=u AND acquisition_date<=end_date AND decision_type='capitalized';
  SELECT coalesce(sum(depreciation_amount),0) INTO depreciation FROM public.fixed_asset_depreciation_runs
    WHERE user_id=u AND fiscal_year<=p_year;
  SELECT round(coalesce(sum(coalesce(debit,0)-coalesce(credit,0)),0),2) INTO balance
    FROM public.journal_entries WHERE user_id=u AND date<=end_date AND account_number BETWEEN '1220' AND '1249';
  IF balance IS DISTINCT FROM round(acquisitions-depreciation,2) OR balance<0 OR EXISTS (
    SELECT 1 FROM public.journal_entries j JOIN public.transactions t ON t.id=j.transaction_id
    WHERE j.user_id=u AND j.date<=end_date AND (j.account_number BETWEEN '1220' AND '1249' OR j.account_number LIKE '783%')
      AND (t.user_id<>u OR t.source IS NULL OR t.source NOT IN ('fixed_asset','fixed_asset_reclassification','fixed_asset_depreciation'))
  ) THEN
    RAISE EXCEPTION 'Inventariejournal och register stämmer inte överens. Osäkra ingående värden, manuella ändringar, krediter och avyttring stöds inte i detta flöde.' USING ERRCODE='23514';
  END IF;
  IF EXISTS (SELECT 1 FROM public.fixed_assets WHERE user_id=u AND acquisition_date<=end_date
    AND decision_type='capitalized' AND status<>'active') THEN
    RAISE EXCEPTION 'Avyttring eller utrangering kräver separat kontrollerat stöd.' USING ERRCODE='23514'; END IF;
  -- Missing previous runs are not silently folded into a later year's rate.
  IF EXISTS (
    SELECT 1 FROM generate_series((SELECT min(fiscal_year) FROM public.fixed_assets
      WHERE user_id=u AND decision_type='capitalized'),p_year-1) y
    WHERE NOT EXISTS (SELECT 1 FROM public.fixed_asset_depreciation_runs r WHERE r.user_id=u AND r.fiscal_year=y)
      AND (SELECT coalesce(sum(capitalized_amount),0) FROM public.fixed_assets WHERE user_id=u AND decision_type='capitalized'
        AND acquisition_date<=make_date(y,12,31)) >
        (SELECT coalesce(sum(depreciation_amount),0) FROM public.fixed_asset_depreciation_runs WHERE user_id=u AND fiscal_year<=y)
  ) THEN RAISE EXCEPTION 'Slutför tidigare inventarieårs avskrivning först.' USING ERRCODE='23514'; END IF;
  IF run.id IS NULL AND EXISTS (SELECT 1 FROM public.fixed_asset_depreciation_runs WHERE user_id=u AND fiscal_year>p_year) THEN
    RAISE EXCEPTION 'Ett senare inventarieår är redan fastställt. Automatisk rättelse stöds inte.' USING ERRCODE='23514'; END IF;

  IF run.id IS NOT NULL AND run.audit_snapshot->>'contract' IS DISTINCT FROM 'inventory-k1-calendar-v1' THEN
    RAISE EXCEPTION 'Äldre årsavskrivning saknar verifierad årslängd. Kontroll krävs; automatisk rättelse stöds inte.' USING ERRCODE='23514'; END IF;
  FOR prior_run IN SELECT * FROM public.fixed_asset_depreciation_runs WHERE user_id=u AND fiscal_year<p_year ORDER BY fiscal_year LOOP
    IF prior_run.audit_snapshot->>'contract' IS DISTINCT FROM 'inventory-k1-calendar-v1' THEN
      RAISE EXCEPTION 'Tidigare års avskrivning saknar verifierad årslängd. Kontroll av ingående värden krävs.' USING ERRCODE='23514'; END IF;
    SELECT coalesce(sum(capitalized_amount),0) INTO prior_basis FROM public.fixed_assets
      WHERE user_id=u AND decision_type='capitalized' AND acquisition_date<=make_date(prior_run.fiscal_year,12,31);
    prior_basis:=prior_basis-(SELECT coalesce(sum(depreciation_amount),0) FROM public.fixed_asset_depreciation_runs WHERE user_id=u AND fiscal_year<prior_run.fiscal_year);
    prior_half:=(public.get_tax_rule_parameters_for_year(prior_run.fiscal_year)->>'halfPriceBaseAmount')::numeric;
    IF prior_run.basis_amount IS DISTINCT FROM prior_basis OR prior_run.depreciation_amount IS DISTINCT FROM
      (CASE WHEN prior_basis<=prior_half THEN prior_basis ELSE round(prior_basis*.30,2) END) THEN
      RAISE EXCEPTION 'Tidigare års inventarieunderlag har ändrats. Kontroll av ingående värden krävs.' USING ERRCODE='23514'; END IF;
  END LOOP;
  basis:=balance+coalesce(run.depreciation_amount,0);
  amount:=CASE WHEN basis<=half_pbb THEN basis ELSE round(basis*0.30,2) END;
  IF run.id IS NOT NULL AND (run.basis_amount IS DISTINCT FROM basis OR run.depreciation_amount IS DISTINCT FROM amount) THEN
    RAISE EXCEPTION 'Årsavskrivningens underlag har ändrats. Kontrollerad rättelse krävs; omkörning stöds inte.' USING ERRCODE='23514'; END IF;
  SELECT md5(jsonb_build_object('year',p_year,'rule',rules,'basis',basis,'acquisitions',acquisitions,
    'priorDepreciation',depreciation-coalesce(run.depreciation_amount,0),
    'assets',(SELECT jsonb_agg(jsonb_build_array(id,acquisition_date,capitalized_amount,status) ORDER BY id)
      FROM public.fixed_assets WHERE user_id=u AND acquisition_date<=end_date AND decision_type='capitalized'))::text) INTO signature;
  RETURN jsonb_build_object('status',CASE WHEN run.id IS NOT NULL THEN 'booked' WHEN basis=0 THEN 'empty' ELSE 'ready' END,
    'fiscal_year',p_year,'basis_amount',basis,'book_value',balance,'acquisition_total',acquisitions,
    'depreciation_total',depreciation,'depreciation_amount',amount,'signature',signature,
    'method',CASE WHEN basis<=half_pbb THEN 'k1_half_pbb_full_writeoff' ELSE 'k1_main_rule_30_percent' END,
    'half_price_base_amount',half_pbb);
END $function$
$before$ THEN RAISE EXCEPTION '5W unexpected deployed definition: inventory_depreciation_state(integer)'; END IF;
IF pg_get_functiondef('lock_accounting_year_boundary(uuid,boolean)'::regprocedure) IS DISTINCT FROM $before$CREATE OR REPLACE FUNCTION public.lock_accounting_year_boundary(p_user_id uuid, p_exclusive boolean)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_key bigint;
BEGIN
  IF p_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen giltig användarkontext för årslåset.' USING ERRCODE = '28000';
  END IF;
  -- Following SQL commands must get a fresh snapshot after any lock wait.
  IF current_setting('transaction_isolation') <> 'read committed' THEN
    RAISE EXCEPTION 'Årslåsskyddet kräver read committed. Starta om transaktionen.' USING ERRCODE = '25001';
  END IF;
  v_key := hashtextextended('sololedger:accounting_year_boundary:' || p_user_id::text, 0);
  -- Avoid shared-to-exclusive upgrade deadlocks in multi-RPC SQL transactions.
  -- Normal API calls each have their own transaction. Nested shared calls are safe.
  IF p_exclusive AND EXISTS (
    SELECT 1 FROM pg_locks
    WHERE locktype = 'advisory' AND pid = pg_backend_pid() AND granted
      AND classid = ((v_key >> 32) & 4294967295)::oid
      AND objid = (v_key & 4294967295)::oid AND objsubid = 1 AND mode = 'ShareLock'
  ) THEN
    RAISE EXCEPTION 'Årslås eller radering måste köras i en egen transaktion efter bokföringsskrivningen.' USING ERRCODE = '25001';
  END IF;
  IF p_exclusive THEN
    PERFORM pg_advisory_xact_lock(v_key);
  ELSE
    PERFORM pg_advisory_xact_lock_shared(v_key);
  END IF;
END;
$function$
$before$ THEN RAISE EXCEPTION '5W unexpected deployed definition: lock_accounting_year_boundary(uuid,boolean)'; END IF;
IF pg_get_functiondef('lock_inventory_boundary()'::regprocedure) IS DISTINCT FROM $before$CREATE OR REPLACE FUNCTION public.lock_inventory_boundary()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('sololedger:inventory:'||auth.uid()::text,0));
END $function$
$before$ THEN RAISE EXCEPTION '5W unexpected deployed definition: lock_inventory_boundary()'; END IF;
END $pre$;

CREATE FUNCTION public.annual_depreciation_journal_v1(y integer,amount numeric) RETURNS jsonb
LANGUAGE sql IMMUTABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
 SELECT jsonb_build_object('date',make_date(y,12,31),'description','Årets avskrivning inventarier '||y,
 'debit',amount,'credit',amount,'rows',jsonb_build_array(
 jsonb_build_object('account_number','7830','account_name','Avskrivningar på maskiner och inventarier','debit',amount,'credit',0,'date',make_date(y,12,31),'description','Årets avskrivning inventarier '||y),
 jsonb_build_object('account_number','1220','account_name','Inventarier','debit',0,'credit',amount,'date',make_date(y,12,31),'description','Årets avskrivning inventarier '||y)))
$f$;
REVOKE ALL ON FUNCTION public.annual_depreciation_journal_v1(integer,numeric) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.annual_depreciation_review_v1(y integer,s jsonb) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
 SELECT jsonb_build_object('contract','annual-depreciation-review-v1','version',1,'user_id',auth.uid(),'fiscal_year',y,
 'date',make_date(y,12,31),'signature',s->'signature','basis_amount',s->'basis_amount','depreciation_amount',s->'depreciation_amount',
 'remaining_book_value',(s->>'basis_amount')::numeric-(s->>'depreciation_amount')::numeric,
 'acquisition_total',s->'acquisition_total','prior_depreciation',s->'depreciation_total','method',s->'method',
 'rules',public.get_tax_rule_parameters_for_year(y),'closed_through_year',(SELECT max(year) FROM public.closed_years WHERE user_id=auth.uid()),
 'assets',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',id,'description',name,'acquisition_date',acquisition_date,
 'capitalized_amount',capitalized_amount,'status',status) ORDER BY id),'[]') FROM public.fixed_assets
 WHERE user_id=auth.uid() AND acquisition_date<=make_date(y,12,31) AND decision_type='capitalized'),
 'journal',public.annual_depreciation_journal_v1(y,(s->>'depreciation_amount')::numeric))
$f$;
REVOKE ALL ON FUNCTION public.annual_depreciation_review_v1(integer,jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.get_fixed_asset_depreciation_receipt(p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public,pg_temp AS $f$
DECLARE u uuid:=auth.uid(); y integer; r public.fixed_asset_depreciation_runs%ROWTYPE; t public.transactions%ROWTYPE; rows jsonb; v integer; n integer;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR coalesce(p_payload->>'fiscal_year','') !~ '^20[0-9]{2}$' THEN RAISE EXCEPTION 'Ogiltigt kvittounderlag.' USING ERRCODE='22023'; END IF;
 y:=(p_payload->>'fiscal_year')::integer;
 SELECT * INTO r FROM public.fixed_asset_depreciation_runs WHERE user_id=u AND fiscal_year=y;
 IF NOT FOUND THEN RETURN jsonb_build_object('found',false,'matched',false); END IF;
 IF r.audit_snapshot->'confirmedRequest' IS DISTINCT FROM p_payload THEN RETURN jsonb_build_object('found',true,'matched',false); END IF;
 SELECT * INTO t FROM public.transactions WHERE id=r.transaction_id AND user_id=u;
 SELECT jsonb_agg(jsonb_build_object('account_number',account_number,'debit',debit,'credit',credit,'date',date,'description',description) ORDER BY account_number DESC),min(ver_nr),count(DISTINCT ver_nr)
 INTO rows,v,n FROM public.journal_entries WHERE transaction_id=r.transaction_id AND user_id=u;
 IF t.id IS NULL OR t.date IS DISTINCT FROM make_date(y,12,31) OR t.source IS DISTINCT FROM 'fixed_asset_depreciation'
 OR t.amount IS DISTINCT FROM r.depreciation_amount OR NOT coalesce(t.booked,false) OR n<>1 OR v IS NULL OR v<=0
 OR rows IS DISTINCT FROM (SELECT jsonb_agg(value-'account_name' ORDER BY value->>'account_number' DESC) FROM jsonb_array_elements(public.annual_depreciation_journal_v1(y,r.depreciation_amount)->'rows')) THEN
  RETURN jsonb_build_object('found',true,'matched',false); END IF;
 RETURN jsonb_build_object('found',true,'matched',true,'receipt_contract','annual-depreciation-receipt-v1','user_id',u,'request',p_payload,
 'success',true,'depreciation_run_id',r.id,'transaction_id',t.id,'ver_nr',v,'fiscal_year',y,'date',t.date,'basis_amount',r.basis_amount,
 'depreciation_amount',r.depreciation_amount,'method',r.method,'journal',rows);
END $f$;
REVOKE ALL ON FUNCTION public.get_fixed_asset_depreciation_receipt(jsonb) FROM PUBLIC,anon,service_role;
GRANT EXECUTE ON FUNCTION public.get_fixed_asset_depreciation_receipt(jsonb) TO authenticated;

CREATE OR REPLACE FUNCTION public.book_fixed_asset_depreciation_unchecked_inventory(p_fiscal_year integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_year_end date;
  v_tax_params jsonb;
  v_price_base_amount numeric;
  v_half_price_base_amount numeric;
  v_rule_version text;
  v_basis_amount numeric;
  v_depreciation_amount numeric;
  v_full_writeoff boolean;
  v_method text;
  v_ver_nr integer;
  v_tx_id uuid;
  v_run_id uuid;
  v_audit_snapshot jsonb;
  v_existing public.fixed_asset_depreciation_runs%ROWTYPE;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_fiscal_year IS NULL OR p_fiscal_year < 1900 OR p_fiscal_year > 9999 THEN
    RAISE EXCEPTION 'Ogiltigt räkenskapsår.'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_existing
  FROM public.fixed_asset_depreciation_runs
  WHERE user_id = v_user_id
    AND fiscal_year = p_fiscal_year;

  IF FOUND THEN
    RETURN jsonb_build_object(
      'success', true,
      'idempotent_replay', true,
      'depreciation_run_id', v_existing.id,
      'transaction_id', v_existing.transaction_id,
      'fiscal_year', v_existing.fiscal_year,
      'ver_nr', (
        SELECT min(je.ver_nr)
        FROM public.journal_entries je
        WHERE je.transaction_id = v_existing.transaction_id
          AND je.user_id = v_user_id
      ),
      'depreciation_amount', v_existing.depreciation_amount,
      'basis_amount', v_existing.basis_amount,
      'full_writeoff_applied', v_existing.full_writeoff_applied,
      'method', v_existing.method,
      'rule_year', v_existing.rule_year,
      'rule_version', v_existing.rule_version,
      'half_price_base_amount', v_existing.half_price_base_amount
    );
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = p_fiscal_year
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.', p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  v_year_end := make_date(p_fiscal_year, 12, 31);
  v_tax_params := public.get_tax_rule_parameters_for_year(p_fiscal_year);
  v_price_base_amount := (v_tax_params->>'priceBaseAmount')::numeric;
  v_half_price_base_amount := (v_tax_params->>'halfPriceBaseAmount')::numeric;
  v_rule_version := v_tax_params->>'ruleVersion';

  IF NOT EXISTS (
    SELECT 1
    FROM public.fixed_assets
    WHERE user_id = v_user_id
      AND decision_type = 'capitalized'
      AND status = 'active'
      AND acquisition_date <= v_year_end
  ) THEN
    RAISE EXCEPTION 'Det finns inga aktiva inventarier att skriva av för år %.', p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  SELECT round(coalesce(sum(coalesce(je.debit, 0) - coalesce(je.credit, 0)), 0), 2)
    INTO v_basis_amount
  FROM public.journal_entries je
  WHERE je.user_id = v_user_id
    AND je.date <= v_year_end
    AND je.account_number BETWEEN '1220' AND '1249';

  IF v_basis_amount IS NULL OR v_basis_amount <= 0 THEN
    RAISE EXCEPTION 'Inventariernas bokförda värde är inte positivt för år %. Kontroll krävs.', p_fiscal_year
      USING ERRCODE = '23514';
  END IF;

  v_full_writeoff := v_basis_amount <= v_half_price_base_amount;

  IF v_full_writeoff THEN
    v_depreciation_amount := v_basis_amount;
    v_method := 'k1_half_pbb_full_writeoff';
  ELSE
    v_depreciation_amount := round((v_basis_amount * 0.30)::numeric, 2);
    v_method := 'k1_main_rule_30_percent';
  END IF;

  IF v_depreciation_amount <= 0 OR v_depreciation_amount > v_basis_amount THEN
    RAISE EXCEPTION 'Beräknad avskrivning är ogiltig.'
      USING ERRCODE = '23514';
  END IF;

  SELECT public.get_next_ver_nr(v_user_id) INTO v_ver_nr;
  IF v_ver_nr IS NULL THEN
    RAISE EXCEPTION 'Kunde inte generera verifikationsnummer.';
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
    v_year_end,
    'Årets avskrivning inventarier ' || p_fiscal_year,
    v_depreciation_amount,
    NULL,
    0,
    true,
    'fixed_asset_depreciation'
  )
  RETURNING id INTO v_tx_id;

  INSERT INTO public.journal_entries (transaction_id,ver_nr,account_number,debit,credit,description,date,user_id)
  SELECT v_tx_id,v_ver_nr,r.account_number,r.debit,r.credit,r.description,r.date,v_user_id
  FROM jsonb_to_recordset(public.annual_depreciation_journal_v1(p_fiscal_year,v_depreciation_amount)->'rows')
    AS r(account_number text,debit numeric,credit numeric,description text,date date);

  v_audit_snapshot := jsonb_build_object(
    'schemaVersion', 'fixed-asset-depreciation-v1',
    'rule', jsonb_build_object(
      'taxYear', p_fiscal_year,
      'ruleVersion', v_rule_version,
      'priceBaseAmount', v_price_base_amount,
      'halfPriceBaseAmount', v_half_price_base_amount,
      'collectiveFullWriteoffComparison', 'lte',
      'ordinaryDecliningBalancePercent', 30
    ),
    'calculation', jsonb_build_object(
      'basisAmount', v_basis_amount,
      'depreciationAmount', v_depreciation_amount,
      'fullWriteoffApplied', v_full_writeoff,
      'method', v_method
    ),
    'journal', jsonb_build_object(
      'transactionId', v_tx_id,
      'verNr', v_ver_nr
    )
  );

  INSERT INTO public.fixed_asset_depreciation_runs (
    user_id,
    fiscal_year,
    transaction_id,
    basis_amount,
    depreciation_amount,
    method,
    rule_year,
    rule_version,
    price_base_amount,
    half_price_base_amount,
    full_writeoff_applied,
    audit_snapshot
  ) VALUES (
    v_user_id,
    p_fiscal_year,
    v_tx_id,
    v_basis_amount,
    v_depreciation_amount,
    v_method,
    p_fiscal_year,
    v_rule_version,
    v_price_base_amount,
    v_half_price_base_amount,
    v_full_writeoff,
    v_audit_snapshot
  )
  RETURNING id INTO v_run_id;

  INSERT INTO public.fixed_asset_events (
    user_id, asset_id, transaction_id, event_type, event_date, fiscal_year, amount, audit_snapshot
  ) VALUES (
    v_user_id,
    NULL,
    v_tx_id,
    'depreciation',
    v_year_end,
    p_fiscal_year,
    v_depreciation_amount,
    v_audit_snapshot
  );

  RETURN jsonb_build_object(
    'success', true,
    'idempotent_replay', false,
    'depreciation_run_id', v_run_id,
    'transaction_id', v_tx_id,
    'fiscal_year', p_fiscal_year,
    'ver_nr', v_ver_nr,
    'basis_amount', v_basis_amount,
    'depreciation_amount', v_depreciation_amount,
    'full_writeoff_applied', v_full_writeoff,
    'method', v_method,
    'rule_year', p_fiscal_year,
    'rule_version', v_rule_version,
    'half_price_base_amount', v_half_price_base_amount
  );
END;
$function$
;
CREATE OR REPLACE FUNCTION public.get_fixed_asset_depreciation_preview(p_fiscal_year integer)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE s jsonb;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(),false);
  PERFORM public.lock_inventory_boundary();
  BEGIN
    s:=public.inventory_depreciation_state(p_fiscal_year);
    IF s->>'status'='ready' THEN s:=s||jsonb_build_object('review',public.annual_depreciation_review_v1(p_fiscal_year,s)); END IF;
    RETURN s;
  EXCEPTION WHEN check_violation THEN RETURN jsonb_build_object('status','blocked','reason',SQLERRM); END;
END $function$
;
CREATE OR REPLACE FUNCTION public.book_fixed_asset_depreciation_checked(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE y integer; state jsonb; result jsonb; previous jsonb; reviewed boolean; plan jsonb;
BEGIN
  reviewed:=p_payload ? 'review_version' OR p_payload ? 'expected_review';
  -- Reviewed calls freeze journal/year facts with the already established gate.
  -- Always first; never upgrade a shared gate acquired by an inner call.
  PERFORM public.lock_accounting_year_boundary(auth.uid(),reviewed);
  PERFORM public.lock_inventory_boundary();
  IF jsonb_typeof(p_payload) IS DISTINCT FROM 'object' OR p_payload->>'fiscal_year' !~ '^20[0-9]{2}$' THEN
    RAISE EXCEPTION 'Ogiltigt avskrivningsunderlag.' USING ERRCODE='22023'; END IF;
  IF reviewed AND (p_payload->'review_version' IS DISTINCT FROM '1'::jsonb
    OR jsonb_typeof(p_payload->'expected_review') IS DISTINCT FROM 'object'
    OR p_payload->'expected_review'->>'contract' IS DISTINCT FROM 'annual-depreciation-review-v1') THEN
    RAISE EXCEPTION 'Ofullständig eller okänd avskrivningsgranskning. Uppdatera och granska igen.' USING ERRCODE='22023'; END IF;
  y:=(p_payload->>'fiscal_year')::integer;
  IF p_payload->'normal_calendar_year_confirmed' IS DISTINCT FROM 'true'::jsonb
    OR p_payload->'all_purchases_complete' IS DISTINCT FROM 'true'::jsonb
    OR p_payload->>'year_start' IS DISTINCT FROM make_date(y,1,1)::text
    OR p_payload->>'year_end' IS DISTINCT FROM make_date(y,12,31)::text THEN
    RAISE EXCEPTION 'Bekräfta ett känt tolvmånadersår januari–december och att årets inventarieköp är färdiga. Okänd, förkortad eller förlängd årslängd stöds inte.' USING ERRCODE='23514'; END IF;
  SELECT audit_snapshot->'confirmedRequest' INTO previous FROM public.fixed_asset_depreciation_runs WHERE user_id=auth.uid() AND fiscal_year=y;
  IF FOUND THEN
    IF previous IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'Årsavskrivningen är redan bokförd med annat underlag. Automatisk rättelse stöds inte.' USING ERRCODE='23505'; END IF;
    result:=public.book_fixed_asset_depreciation_unchecked_inventory(y);
    IF reviewed THEN RETURN result||public.get_fixed_asset_depreciation_receipt(p_payload); END IF;
    RETURN result;
  END IF;
  IF reviewed THEN
    PERFORM 1 FROM public.tax_rule_parameters WHERE tax_year=y FOR SHARE;
    PERFORM 1 FROM public.fixed_assets WHERE user_id=auth.uid() AND acquisition_date<=make_date(y,12,31)
      AND decision_type='capitalized' ORDER BY id FOR SHARE;
    PERFORM 1 FROM public.fixed_asset_depreciation_runs WHERE user_id=auth.uid() AND fiscal_year<=y ORDER BY fiscal_year FOR SHARE;
  END IF;
  state:=public.inventory_depreciation_state(y);
  IF state->>'status'<>'ready' THEN RAISE EXCEPTION 'Det finns inget nytt avskrivningsunderlag.' USING ERRCODE='23514'; END IF;
  IF p_payload->>'expected_signature' IS DISTINCT FROM state->>'signature'
    OR p_payload->'expected_amount' IS DISTINCT FROM state->'depreciation_amount' THEN
    RAISE EXCEPTION 'Avskrivningsunderlaget har ändrats. Uppdatera och granska beloppet igen.' USING ERRCODE='23514'; END IF;
  IF reviewed THEN
    plan:=public.annual_depreciation_review_v1(y,state);
    IF p_payload->'expected_review' IS DISTINCT FROM plan THEN
      RAISE EXCEPTION 'Granskningsunderlaget har ändrats. Uppdatera och granska igen.' USING ERRCODE='23514'; END IF;
  END IF;
  result:=public.book_fixed_asset_depreciation_unchecked_inventory(y);
  IF result->'depreciation_amount' IS DISTINCT FROM state->'depreciation_amount'
    OR result->'basis_amount' IS DISTINCT FROM state->'basis_amount' THEN
    RAISE EXCEPTION 'Avskrivningsberäkningen stämmer inte med granskat underlag.' USING ERRCODE='23514'; END IF;
  UPDATE public.fixed_asset_depreciation_runs SET audit_snapshot=audit_snapshot||jsonb_build_object(
    'confirmedRequest',p_payload,'contract','inventory-k1-calendar-v1') WHERE id=(result->>'depreciation_run_id')::uuid AND user_id=auth.uid();
  IF reviewed THEN RETURN result||public.get_fixed_asset_depreciation_receipt(p_payload); END IF;
  RETURN result;
END $function$
;
COMMIT;
