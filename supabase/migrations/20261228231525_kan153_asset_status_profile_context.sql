-- KAN-153 8C: explicit profile check; bounded, nonrecursive review projections. Original audit events remain intact.
BEGIN;
CREATE OR REPLACE FUNCTION public.fixed_asset_status_context_kan153(p_asset_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'public'
AS $function$
DECLARE u uuid:=auth.uid(); a public.fixed_assets%ROWTYPE; ev public.fixed_asset_events%ROWTYPE;
 hist jsonb; cycle uuid; status text:='expensed'; d date; used uuid[]:='{}'; n integer; candidates integer; reason text; i integer;
BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Inloggning krävs.' USING ERRCODE='28000'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=u) THEN RAISE EXCEPTION 'Profilen saknas.' USING ERRCODE='28000'; END IF;
 SELECT * INTO a FROM public.fixed_assets WHERE id=p_asset_id AND user_id=u;
 IF NOT FOUND THEN RAISE EXCEPTION 'Inventarien saknas eller tillhör inte användaren.' USING ERRCODE='23503'; END IF;
 SELECT coalesce(jsonb_agg((to_jsonb(x) #- '{audit_snapshot,request,expected_basis}' #- '{audit_snapshot,receipt,request,expected_basis}') ORDER BY x.id),'[]') INTO hist FROM public.fixed_asset_events x WHERE x.user_id=u AND x.asset_id=a.id;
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
END $function$
;
COMMIT;
