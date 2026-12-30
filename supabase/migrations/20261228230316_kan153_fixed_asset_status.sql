-- Source template. Build into the CLI-created migration with inspected legacy preimage.
BEGIN;

ALTER TABLE public.fixed_asset_events DROP CONSTRAINT fixed_asset_events_type_check;
ALTER TABLE public.fixed_asset_events ADD CONSTRAINT fixed_asset_events_type_check
 CHECK(event_type IN ('acquisition','depreciation','retirement','reclassification','reactivation'));

CREATE FUNCTION public.fixed_asset_status_event_valid_kan153(e public.fixed_asset_events)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $fn$
DECLARE s jsonb:=e.audit_snapshot; r jsonb; k uuid;
BEGIN
 IF e.event_type <> 'reactivation' AND NOT (s ? 'statusContract') THEN RETURN true; END IF;
 r:=s->'request'; k:=(r->>'request_key')::uuid;
 RETURN coalesce(s->>'statusContract'='fixed-asset-status-v1'
  AND e.event_type IN ('retirement','reactivation') AND e.amount=0 AND e.transaction_id IS NULL
  AND s->>'journalEffect'='none' AND s->>'actor'=e.user_id::text
  AND jsonb_typeof(r)='object' AND k IS NOT NULL AND r->>'contract'='fixed-asset-status-v1'
  AND r->>'operation'=CASE WHEN e.event_type='reactivation' THEN 'reactivate' ELSE 'retire' END
  AND (r->>'asset_id')::uuid=e.asset_id AND (r->>'date')::date=e.event_date
  AND e.fiscal_year=extract(year from e.event_date)::integer
  AND jsonb_typeof(r->'reason')='string' AND char_length(r->>'reason') BETWEEN 1 AND 500
  AND r->>'reason'=btrim(r->>'reason') AND (s->>'previousEventId')::uuid IS NOT NULL
  AND s->>'previousEventId'=r->>'expected_cycle'
  AND s->'receipt'->>'event_id'=e.id::text AND s->'receipt'->'request'=r
  AND s->'receipt'->>'user_id'=e.user_id::text AND s->'receipt'->>'success'='true',false);
EXCEPTION WHEN OTHERS THEN RETURN false;
END $fn$;
REVOKE ALL ON FUNCTION public.fixed_asset_status_event_valid_kan153(public.fixed_asset_events) FROM PUBLIC,anon,authenticated,service_role;
ALTER TABLE public.fixed_asset_events ADD CONSTRAINT fixed_asset_status_event_check
 CHECK(public.fixed_asset_status_event_valid_kan153(fixed_asset_events));
CREATE UNIQUE INDEX fixed_asset_status_request_unique ON public.fixed_asset_events
 (user_id,(audit_snapshot->'request'->>'request_key')) WHERE audit_snapshot ? 'statusContract';
CREATE UNIQUE INDEX fixed_asset_reactivation_target_unique ON public.fixed_asset_events
 (user_id,(audit_snapshot->>'previousEventId')) WHERE event_type='reactivation';

CREATE FUNCTION public.fixed_asset_status_context_kan153(p_asset_id uuid)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE u uuid:=auth.uid(); a public.fixed_assets%ROWTYPE; ev public.fixed_asset_events%ROWTYPE;
 hist jsonb; cycle uuid; status text:='expensed'; d date; used uuid[]:='{}'; n integer; candidates integer; reason text; i integer;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Inloggning krävs.' USING ERRCODE='28000'; END IF;
 SELECT * INTO a FROM public.fixed_assets WHERE id=p_asset_id AND user_id=u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Inventarien saknas eller tillhör inte användaren.' USING ERRCODE='23503'; END IF;
 SELECT coalesce(jsonb_agg(to_jsonb(x) ORDER BY x.id),'[]') INTO hist FROM public.fixed_asset_events x WHERE x.user_id=u AND x.asset_id=a.id;
 IF a.decision_type NOT IN ('immediate_expense_small_value','immediate_expense_short_life') OR a.expensed_amount<=0 OR a.capitalized_amount<>0
  OR a.status NOT IN ('expensed','retired') THEN reason:='Endast direktkostnadsförd utrustning kan återställas här.';
 ELSIF a.connection_assessment<>'standalone' OR a.acquisition_group_id IS NOT NULL OR a.naturally_connected OR a.connected_acquisition_key IS NOT NULL THEN
  reason:='Gruppkopplad utrustning omfattas inte av återaktivering.';
 END IF;
 SELECT count(*),min(id::text)::uuid INTO n,cycle FROM public.fixed_asset_events WHERE user_id=u AND asset_id=a.id AND event_type='acquisition';
 IF n<>1 THEN reason:='Anskaffningshistoriken kan inte verifieras.'; END IF;
 d:=a.acquisition_date;
 SELECT count(*) INTO n FROM public.fixed_asset_events WHERE user_id=u AND asset_id=a.id AND event_type IN ('retirement','reactivation');
 IF n>1000 THEN reason:='Historiken behöver granskas separat.'; END IF;
 IF reason IS NULL THEN
  FOR i IN 1..n LOOP
   SELECT count(*) INTO candidates FROM public.fixed_asset_events e WHERE e.user_id=u AND e.asset_id=a.id AND NOT(e.id=ANY(used)) AND
    ((e.audit_snapshot->>'previousEventId'=cycle::text) OR
      (i=1 AND e.event_type='retirement' AND NOT(e.audit_snapshot ? 'statusContract') AND e.audit_snapshot->>'schemaVersion'='fixed-asset-retirement-v1'));
   IF candidates<>1 THEN reason:='Statushistoriken är inte entydig.'; EXIT; END IF;
   SELECT * INTO ev FROM public.fixed_asset_events e WHERE e.user_id=u AND e.asset_id=a.id AND NOT(e.id=ANY(used)) AND
    ((e.audit_snapshot->>'previousEventId'=cycle::text) OR
      (i=1 AND e.event_type='retirement' AND NOT(e.audit_snapshot ? 'statusContract') AND e.audit_snapshot->>'schemaVersion'='fixed-asset-retirement-v1'));
   IF ev.amount<>0 OR ev.transaction_id IS NOT NULL OR ev.event_date<d OR
    NOT ((status='expensed' AND ev.event_type='retirement') OR (status='retired' AND ev.event_type='reactivation')) OR
    ev.audit_snapshot->>'journalEffect' IS DISTINCT FROM 'none' THEN reason:='Statushistoriken kan inte verifieras.'; EXIT; END IF;
   used:=array_append(used,ev.id); cycle:=ev.id; d:=ev.event_date;
   status:=CASE WHEN ev.event_type='retirement' THEN 'retired' ELSE 'expensed' END;
  END LOOP;
  IF status<>a.status OR (status='retired' AND a.retired_at IS DISTINCT FROM d) OR (status='expensed' AND a.retired_at IS NOT NULL) THEN reason:='Registerstatus stämmer inte med historiken.'; END IF;
 END IF;
 IF reason IS NULL AND EXISTS(SELECT 1 FROM public.closed_years WHERE user_id=u AND year>=extract(year from a.acquisition_date)::integer) THEN reason:='Ett fastställt år skyddar inventariens underlag. Registerstatus kan inte ändras.'; END IF;
 RETURN jsonb_build_object('contract','fixed-asset-status-context-v1','user_id',u,'asset_id',a.id,'cycle_id',cycle,'earliest_date',d,
  'allowed',reason IS NULL,'reason',reason,'basis',jsonb_build_object('asset',to_jsonb(a),'events',hist));
END $fn$;
REVOKE ALL ON FUNCTION public.fixed_asset_status_context_kan153(uuid) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.get_fixed_asset_status_context(p_asset_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
 SELECT public.fixed_asset_status_context_kan153(p_asset_id);
$fn$;
REVOKE ALL ON FUNCTION public.get_fixed_asset_status_context(uuid) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_fixed_asset_status_context(uuid) TO authenticated,service_role;

CREATE FUNCTION public.fixed_asset_status_request_valid_kan153(p jsonb)
RETURNS boolean LANGUAGE plpgsql IMMUTABLE SECURITY INVOKER SET search_path=pg_catalog,public AS $fn$
DECLARE k uuid; a uuid; c uuid; d date;
BEGIN
 IF jsonb_typeof(p) IS DISTINCT FROM 'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>8 OR
  NOT(p ?& ARRAY['contract','operation','request_key','asset_id','expected_cycle','date','reason','expected_basis']) THEN RETURN false; END IF;
 k:=(p->>'request_key')::uuid; a:=(p->>'asset_id')::uuid; c:=(p->>'expected_cycle')::uuid; d:=(p->>'date')::date;
 RETURN coalesce(p->>'contract'='fixed-asset-status-v1' AND p->>'operation' IN ('retire','reactivate') AND
  k IS NOT NULL AND k::text=p->>'request_key' AND a IS NOT NULL AND a::text=p->>'asset_id' AND c IS NOT NULL AND c::text=p->>'expected_cycle'
  AND d IS NOT NULL AND to_char(d,'YYYY-MM-DD')=p->>'date' AND extract(year from d) BETWEEN 1900 AND 9998
  AND jsonb_typeof(p->'reason')='string' AND p->>'reason'=btrim(p->>'reason') AND char_length(p->>'reason') BETWEEN 1 AND 500
  AND jsonb_typeof(p->'expected_basis')='object',false);
EXCEPTION WHEN OTHERS THEN RETURN false;
END $fn$;
REVOKE ALL ON FUNCTION public.fixed_asset_status_request_valid_kan153(jsonb) FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.get_fixed_asset_status_receipt(p_payload jsonb)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE u uuid:=auth.uid(); s jsonb;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Inloggning krävs.' USING ERRCODE='28000'; END IF;
 IF NOT public.fixed_asset_status_request_valid_kan153(p_payload) THEN RAISE EXCEPTION 'Ogiltigt statusunderlag.' USING ERRCODE='22023'; END IF;
 SELECT audit_snapshot INTO s FROM public.fixed_asset_events WHERE user_id=u AND audit_snapshot ? 'statusContract' AND audit_snapshot->'request'->>'request_key'=p_payload->>'request_key';
 IF NOT FOUND THEN RETURN jsonb_build_object('found',false); END IF;
 IF s->'request' IS DISTINCT FROM p_payload THEN RAISE EXCEPTION 'Försöksnyckeln hör till ett annat underlag.' USING ERRCODE='22023'; END IF;
 RETURN s->'receipt';
END $fn$;
REVOKE ALL ON FUNCTION public.get_fixed_asset_status_receipt(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_fixed_asset_status_receipt(jsonb) TO authenticated,service_role;

CREATE FUNCTION public.fixed_asset_status_apply_kan153(p_payload jsonb,p_operation text)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
DECLARE u uuid:=auth.uid(); a public.fixed_assets%ROWTYPE; ctx jsonb; result jsonb; v_event_id uuid:=gen_random_uuid(); dt date; y integer; target text; event text;
BEGIN
 PERFORM public.lock_accounting_year_boundary(u,true);
 IF NOT public.fixed_asset_status_request_valid_kan153(p_payload) OR p_payload->>'operation' IS DISTINCT FROM p_operation THEN RAISE EXCEPTION 'Ogiltigt statusunderlag.' USING ERRCODE='22023'; END IF;
 SELECT * INTO a FROM public.fixed_assets WHERE id=(p_payload->>'asset_id')::uuid AND user_id=u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Inventarien saknas eller tillhör inte användaren.' USING ERRCODE='23503'; END IF;
 dt:=(p_payload->>'date')::date;
 FOR y IN SELECT DISTINCT z FROM unnest(ARRAY[a.fiscal_year,extract(year from dt)::integer]) z ORDER BY z LOOP
  PERFORM pg_advisory_xact_lock(hashtextextended('kan62-fixed-assets:'||u::text||':'||y::text,0));
 END LOOP;
 PERFORM pg_advisory_xact_lock(hashtext(u::text),hashtext(p_payload->>'request_key'));
 result:=public.get_fixed_asset_status_receipt(p_payload);
 IF result->>'found'='true' THEN RETURN result; END IF;
 PERFORM 1 FROM public.fixed_assets WHERE id=a.id AND user_id=u FOR UPDATE;
 ctx:=public.fixed_asset_status_context_kan153(a.id);
 IF ctx->>'allowed' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION '%',ctx->>'reason' USING ERRCODE='23514'; END IF;
 IF ctx->'basis' IS DISTINCT FROM p_payload->'expected_basis' OR ctx->>'cycle_id' IS DISTINCT FROM p_payload->>'expected_cycle' THEN RAISE EXCEPTION 'Underlaget har ändrats. Granska aktuell historik.' USING ERRCODE='23514'; END IF;
 IF dt<(ctx->>'earliest_date')::date THEN RAISE EXCEPTION 'Datum får inte vara före aktuell statushändelse.' USING ERRCODE='22023'; END IF;
 IF (p_operation='reactivate' AND a.status<>'retired') OR (p_operation='retire' AND a.status<>'expensed') THEN RAISE EXCEPTION 'Statusen tillåter inte åtgärden.' USING ERRCODE='23514'; END IF;
 target:=CASE WHEN p_operation='reactivate' THEN 'expensed' ELSE 'retired' END;
 event:=CASE WHEN p_operation='reactivate' THEN 'reactivation' ELSE 'retirement' END;
 result:=jsonb_build_object('contract','fixed-asset-status-receipt-v1','found',true,'success',true,'user_id',u,'event_id',v_event_id,'asset_id',a.id,'request',p_payload,'status',target,'journalEffect','none');
 UPDATE public.fixed_assets SET status=target,retired_at=CASE WHEN target='retired' THEN dt ELSE NULL END WHERE id=a.id AND user_id=u;
 INSERT INTO public.fixed_asset_events(id,user_id,asset_id,transaction_id,event_type,event_date,fiscal_year,amount,audit_snapshot)
 VALUES(v_event_id,u,a.id,NULL,event,dt,extract(year from dt)::integer,0,jsonb_build_object('statusContract','fixed-asset-status-v1','request',p_payload,'receipt',result,
  'previousEventId',p_payload->>'expected_cycle','actor',u,'beforeStatus',a.status,'afterStatus',target,'previousRetiredAt',a.retired_at,'journalEffect','none'));
 RETURN result;
END $fn$;
REVOKE ALL ON FUNCTION public.fixed_asset_status_apply_kan153(jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.reactivate_fixed_asset_atomic(p_payload jsonb)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
 SELECT public.fixed_asset_status_apply_kan153(p_payload,'reactivate');
$fn$;
CREATE FUNCTION public.retire_fixed_asset_checked(p_payload jsonb)
RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=pg_catalog,public AS $fn$
 SELECT public.fixed_asset_status_apply_kan153(p_payload,'retire');
$fn$;
REVOKE ALL ON FUNCTION public.reactivate_fixed_asset_atomic(jsonb),public.retire_fixed_asset_checked(jsonb) FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.reactivate_fixed_asset_atomic(jsonb),public.retire_fixed_asset_checked(jsonb) TO authenticated,service_role;

CREATE OR REPLACE FUNCTION public.retire_fixed_asset_atomic(p_asset_id uuid, p_retirement_date date, p_reason text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_asset public.fixed_assets%ROWTYPE;
  v_reason text;
  v_event_snapshot jsonb;
BEGIN
  PERFORM public.lock_accounting_year_boundary(auth.uid(), false); -- KAN-75: first lock domain
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Ingen inloggad användare.'
      USING ERRCODE = '28000';
  END IF;

  IF p_asset_id IS NULL OR p_retirement_date IS NULL THEN
    RAISE EXCEPTION 'Inventarie och datum krävs.'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_asset
  FROM public.fixed_assets
  WHERE id = p_asset_id
    AND user_id = v_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Inventarien hittades inte eller tillhör inte användaren.'
      USING ERRCODE = '23503';
  END IF;

  IF EXISTS(SELECT 1 FROM public.fixed_asset_events WHERE user_id=v_user_id AND asset_id=p_asset_id AND event_type='reactivation') THEN
    RAISE EXCEPTION 'Inventarien har återaktiverats. Använd en ny granskad statusåtgärd.' USING ERRCODE='23514';
  END IF;

  IF v_asset.status = 'retired' THEN
    RETURN jsonb_build_object('success', true, 'idempotent_replay', true, 'asset_id', p_asset_id);
  END IF;

  IF v_asset.decision_type = 'capitalized' THEN
    RAISE EXCEPTION 'Avyttring eller utrangering av bokförda inventarier stöds inte säkert i KAN-36 V1. Skapa en separat rättningsuppgift.'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.closed_years
    WHERE user_id = v_user_id
      AND year = extract(year from p_retirement_date)::integer
  ) THEN
    RAISE EXCEPTION 'Räkenskapsår % är låst för ändringar.',
      extract(year from p_retirement_date)::integer
      USING ERRCODE = '23514';
  END IF;

  v_reason := nullif(btrim(coalesce(p_reason, '')), '');
  v_event_snapshot := jsonb_build_object(
    'schemaVersion', 'fixed-asset-retirement-v1',
    'assetId', p_asset_id,
    'decisionType', v_asset.decision_type,
    'retirementDate', p_retirement_date,
    'reason', v_reason,
    'journalEffect', 'none'
  );

  UPDATE public.fixed_assets
  SET status = 'retired',
      retired_at = p_retirement_date
  WHERE id = p_asset_id
    AND user_id = v_user_id;

  INSERT INTO public.fixed_asset_events (
    user_id, asset_id, transaction_id, event_type, event_date, fiscal_year, amount, audit_snapshot
  ) VALUES (
    v_user_id,
    p_asset_id,
    NULL,
    'retirement',
    p_retirement_date,
    extract(year from p_retirement_date)::integer,
    0,
    v_event_snapshot
  );

  RETURN jsonb_build_object(
    'success', true,
    'idempotent_replay', false,
    'asset_id', p_asset_id,
    'status', 'retired'
  );
END;
$function$;

COMMIT;
