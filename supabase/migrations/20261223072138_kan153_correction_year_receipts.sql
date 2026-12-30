-- KAN-153 3F.1. Local candidate only; requires the preceding 3E migration.
-- Existing economic RPC bodies, accounting rules and grants are unchanged.
BEGIN;
DO $$ BEGIN
 IF to_regprocedure('public.get_kan153_attempt_protocol()') IS NULL THEN
  RAISE EXCEPTION 'KAN153 3E must be installed first';
 END IF;
END $$;
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_booking_kind_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_booking_kind_check
 CHECK (booking_kind IN ('ordinary','periodized','customer_invoice','foreign_closed','asset_closed','correction_year','correction_year_legacy'));
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_result_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_result_check CHECK (
 jsonb_typeof(result)='object' AND coalesce((result->>'success'='true' OR
 (booking_kind IN ('customer_invoice','foreign_closed','asset_closed') AND result->>'success'='false' AND result->>'outcome'='rejected' AND result->>'attempt_closed'='true') OR
 (booking_kind IN ('correction_year','correction_year_legacy') AND result->>'success'='false' AND result->>'outcome' IN ('reserved','rejected','legacy_closed'))),false));
CREATE INDEX standard_booking_legacy_correction_year_target ON public.standard_booking_idempotency
 (user_id,(request_payload->>'action'),(request_payload->'target')) WHERE booking_kind='correction_year_legacy';

-- A private, uncommitted reservation lets the existing economic RPC run after
-- a legacy target fence. It must become a terminal receipt in the SAME commit.
CREATE FUNCTION public.assert_correction_year_receipt_terminal_kan153() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
BEGIN
 IF EXISTS(SELECT 1 FROM public.standard_booking_idempotency s WHERE s.user_id=NEW.user_id
  AND s.idempotency_key=NEW.idempotency_key AND s.booking_kind='correction_year' AND s.result->>'outcome'='reserved') THEN
  RAISE EXCEPTION 'Rättelse-/årslåsförsök saknar slutligt kvitto.' USING ERRCODE='23514';
 END IF;
 RETURN NULL;
END $$;
REVOKE ALL ON FUNCTION public.assert_correction_year_receipt_terminal_kan153() FROM PUBLIC,anon,authenticated,service_role;
CREATE CONSTRAINT TRIGGER correction_year_receipt_terminal_kan153 AFTER INSERT OR UPDATE ON public.standard_booking_idempotency
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.booking_kind='correction_year')
 EXECUTE FUNCTION public.assert_correction_year_receipt_terminal_kan153();

-- Protect the final write too, including old RPC bodies already in flight at
-- migration cutover. No client-controlled GUC or caller-supplied bypass flag.
CREATE FUNCTION public.guard_legacy_correction_year_kan153() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE fenced boolean; authorized boolean;
BEGIN
 IF TG_TABLE_NAME='transactions' THEN
  -- The generic correction RPC emits source=manual. Dedicated invoice/SIE/
  -- asset/supplier reversal flows keep their own existing boundaries.
  IF NEW.is_correction IS DISTINCT FROM true OR NEW.source IS DISTINCT FROM 'manual' THEN RETURN NEW; END IF;
  PERFORM public.lock_accounting_year_boundary(NEW.user_id,false);
  SELECT EXISTS(SELECT 1 FROM public.standard_booking_idempotency s
   JOIN public.journal_entries e ON e.user_id=s.user_id AND e.transaction_id=(CASE WHEN s.booking_kind='correction_year_legacy' AND s.request_payload->>'action'='correction' THEN s.request_payload->'target'->>'transactionId' END)::uuid
   WHERE s.user_id=NEW.user_id AND s.booking_kind='correction_year_legacy'
    AND s.request_payload->>'action'='correction' AND e.ver_nr=NEW.corrects_ver_nr) INTO fenced;
  SELECT EXISTS(SELECT 1 FROM public.standard_booking_idempotency s WHERE s.user_id=NEW.user_id
   AND s.booking_kind='correction_year' AND s.result->>'outcome'='reserved'
   AND s.request_payload->>'action'='correction'
   AND s.result->'authorized_ver_nrs' @> jsonb_build_array(NEW.corrects_ver_nr)) INTO authorized;
 ELSE
  PERFORM public.lock_accounting_year_boundary(NEW.user_id,true);
  SELECT EXISTS(SELECT 1 FROM public.standard_booking_idempotency s WHERE s.user_id=NEW.user_id
   AND s.booking_kind='correction_year_legacy' AND s.request_payload->>'action'='yearLock'
   AND (CASE WHEN s.booking_kind='correction_year_legacy' AND s.request_payload->>'action'='yearLock' THEN s.request_payload->'target'->>'year' END)::integer=NEW.year) INTO fenced;
  SELECT EXISTS(SELECT 1 FROM public.standard_booking_idempotency s WHERE s.user_id=NEW.user_id
   AND s.booking_kind='correction_year' AND s.result->>'outcome'='reserved'
   AND s.request_payload->>'action'='yearLock' AND (CASE WHEN s.booking_kind='correction_year' AND s.request_payload->>'action'='yearLock' THEN s.request_payload->'target'->>'year' END)::integer=NEW.year) INTO authorized;
 END IF;
 IF fenced AND NOT authorized THEN
  RAISE EXCEPTION 'Ett äldre försök för detta mål är avslutat. Läs in aktuellt underlag och använd ett nytt verifierat försök.' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.guard_legacy_correction_year_kan153() FROM PUBLIC,anon,authenticated,service_role;
CREATE TRIGGER a_kan153_legacy_effect_fence BEFORE INSERT ON public.transactions
 FOR EACH ROW EXECUTE FUNCTION public.guard_legacy_correction_year_kan153();
CREATE TRIGGER a_kan153_legacy_effect_fence BEFORE INSERT ON public.closed_years
 FOR EACH ROW EXECUTE FUNCTION public.guard_legacy_correction_year_kan153();

CREATE FUNCTION public.correction_year_attempt_internal_kan153(p_key uuid,p_action text,p_target jsonb,p_mode text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $$
DECLARE u uuid:=auth.uid(); req jsonb; t jsonb; r jsonb; s public.standard_booking_idempotency%ROWTYPE;
 kind text; n integer; distinct_n integer; original_ver integer; effect boolean; state text; detail text;
 tx uuid; yr integer; allowed jsonb;
BEGIN
 PERFORM public.lock_accounting_year_boundary(u,p_action='yearLock' OR p_mode IN ('resolve','legacy'));
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_key IS NULL OR p_mode IS NULL OR p_mode NOT IN ('perform','resolve','legacy') OR jsonb_typeof(p_target) IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'Ogiltigt rättelse-/årslåsförsök.' USING ERRCODE='22023'; END IF;
 IF p_action='correction' THEN
  tx:=(p_target->>'transactionId')::uuid; original_ver:=(p_target->>'verNr')::integer;
  t:=jsonb_build_object('kind','correction','transactionId',tx,'verNr',original_ver);
  IF tx IS NULL OR original_ver IS NULL OR original_ver<=0 THEN RAISE EXCEPTION 'Originalverifikation saknas.' USING ERRCODE='22023'; END IF;
 ELSIF p_action='yearLock' THEN
  yr:=(p_target->>'year')::integer; t:=jsonb_build_object('kind','yearLock','year',yr);
  IF yr IS NULL OR yr<1900 OR yr>9999 THEN RAISE EXCEPTION 'Ogiltigt räkenskapsår.' USING ERRCODE='22023'; END IF;
 ELSE RAISE EXCEPTION 'Okänd åtgärd.' USING ERRCODE='22023'; END IF;
 IF p_target IS DISTINCT FROM t THEN RAISE EXCEPTION 'Avvikande målunderlag.' USING ERRCODE='22023'; END IF;
 kind:=CASE WHEN p_mode='legacy' THEN 'correction_year_legacy' ELSE 'correction_year' END;
 req:=jsonb_build_object('action',p_action,'target',p_target,'legacy',p_mode='legacy');
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||u::text||':'||p_key::text,0));
 SELECT * INTO s FROM public.standard_booking_idempotency WHERE user_id=u AND idempotency_key=p_key;
 IF FOUND THEN
  IF s.booking_kind<>kind OR s.request_payload IS DISTINCT FROM req OR s.result->>'outcome'='reserved' THEN
   RAISE EXCEPTION 'Försöksnyckeln hör till ett annat mål eller en annan åtgärd.' USING ERRCODE='23505'; END IF;
  RETURN s.result||jsonb_build_object('idempotent_replay',true);
 END IF;
 IF p_mode='legacy' THEN
  -- Exclusive accounting gate: earlier legacy writes finish first, later ones
  -- encounter the committed fence at INSERT. State is NOT attempt attribution.
  IF p_action='correction' THEN
   SELECT count(*),count(DISTINCT ver_nr),min(ver_nr) INTO n,distinct_n,original_ver FROM public.journal_entries
    WHERE user_id=u AND transaction_id=tx;
   IF n=0 OR distinct_n<>1 OR original_ver IS DISTINCT FROM (p_target->>'verNr')::integer THEN state:='review_required';
   ELSE
    SELECT EXISTS(SELECT 1 FROM public.transactions WHERE user_id=u AND is_correction=true AND corrects_ver_nr=original_ver) INTO effect;
    state:=CASE WHEN effect THEN 'effect_present' ELSE 'effect_absent' END;
   END IF;
  ELSE
   SELECT EXISTS(SELECT 1 FROM public.closed_years WHERE user_id=u AND year=yr) INTO effect;
   state:=CASE WHEN effect THEN 'effect_present' ELSE 'effect_absent' END;
  END IF;
  r:=jsonb_build_object('success',false,'outcome','legacy_closed','legacy_state',state,
   'message',CASE state WHEN 'effect_present' THEN 'Det äldre försöket är säkert avslutat. Vid kontrollen fanns redan en rättelse eller ett årslås för målet. Det går inte att avgöra om det skapades av just detta försök. Ingen ny åtgärd genomfördes vid avslutet.'
    WHEN 'effect_absent' THEN 'Det äldre försöket är säkert avslutat. Vid kontrollen fanns ingen rättelse eller årslåsning för målet. Sena äldre anrop är spärrade. Läs in underlaget och bekräfta ett nytt försök om åtgärden fortfarande behövs.'
    ELSE 'Det äldre försöket är säkert avslutat och sena äldre anrop är spärrade. Originalunderlaget kunde inte verifieras vid kontrollen och behöver granskas separat. Ingen ny rättelse genomfördes vid avslutet.' END);
 ELSIF p_mode='resolve' THEN
  r:=jsonb_build_object('success',false,'outcome','rejected','message','Det sparade försöket är avslutat. Ingen åtgärd genomfördes med denna försöksnyckel.');
 ELSE
  -- Reservation is private, uncommitted and cannot survive the deferred check.
  -- The complete unchanged economic RPC runs inside a rollback subtransaction.
  IF p_action='correction' THEN
   SELECT coalesce(jsonb_agg(DISTINCT e.ver_nr),'[]'::jsonb) INTO allowed FROM public.journal_entries e
    JOIN public.transactions x ON x.id=e.transaction_id AND x.user_id=e.user_id
    JOIN public.transactions main ON main.id=tx AND main.user_id=u
    WHERE e.user_id=u AND (x.id=tx OR (main.periodization_group_id IS NOT NULL AND coalesce(main.is_periodized_reversal,false)=false
     AND x.periodization_group_id=main.periodization_group_id AND x.is_periodized_reversal=true));
  END IF;
  INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result)
   VALUES(u,p_key,kind,req,jsonb_build_object('success',false,'outcome','reserved','authorized_ver_nrs',allowed));
  BEGIN
   IF p_action='correction' THEN
    SELECT count(*),count(DISTINCT ver_nr),min(ver_nr) INTO n,distinct_n,original_ver FROM public.journal_entries WHERE user_id=u AND transaction_id=tx;
    IF n=0 OR distinct_n<>1 OR original_ver IS DISTINCT FROM (p_target->>'verNr')::integer THEN
     RAISE EXCEPTION 'Originalverifikationen stämmer inte med försöket.' USING ERRCODE='23514'; END IF;
    r:=public.create_correction_transaction_atomic(tx);
   ELSE r:=public.close_year_atomic(yr); END IF;
   IF r->>'success' IS DISTINCT FROM 'true' THEN RAISE EXCEPTION 'RPC saknar framgångskvitto.' USING ERRCODE='XX000'; END IF;
   r:=r||jsonb_build_object('outcome','succeeded');
  EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008'
   OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' OR SQLSTATE 'P0001' OR SQLSTATE 'P0002' THEN
   GET STACKED DIAGNOSTICS detail=PG_EXCEPTION_DETAIL;
   r:=jsonb_build_object('success',false,'outcome','rejected','message',SQLERRM,'details',detail);
  END;
 END IF;
 r:=r||jsonb_build_object('attempt_protocol','kan153-correction-year-v2','attempt_user',u,'attempt_key',p_key,
  'attempt_action',p_action,'attempt_target',p_target,'attempt_legacy',p_mode='legacy','attempt_closed',true);
 IF p_mode='perform' THEN
  UPDATE public.standard_booking_idempotency SET result=r WHERE user_id=u AND idempotency_key=p_key;
 ELSE
  INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(u,p_key,kind,req,r);
 END IF;
 RETURN r;
END $$;
REVOKE ALL ON FUNCTION public.correction_year_attempt_internal_kan153(uuid,text,jsonb,text) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.perform_correction_year_attempt_kan153(p_key uuid,p_action text,p_target jsonb) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT public.correction_year_attempt_internal_kan153(p_key,p_action,p_target,'perform') $$;
CREATE FUNCTION public.resolve_correction_year_attempt_kan153(p_key uuid,p_action text,p_target jsonb,p_legacy boolean) RETURNS jsonb
LANGUAGE sql SECURITY DEFINER SET search_path=public,pg_temp AS $$
 SELECT public.correction_year_attempt_internal_kan153(p_key,p_action,p_target,CASE WHEN p_legacy IS TRUE THEN 'legacy' ELSE 'resolve' END) $$;
CREATE FUNCTION public.get_correction_year_protocol_kan153() RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ SELECT 'kan153-correction-year-v2'::text $$;
REVOKE ALL ON FUNCTION public.perform_correction_year_attempt_kan153(uuid,text,jsonb) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.resolve_correction_year_attempt_kan153(uuid,text,jsonb,boolean) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.get_correction_year_protocol_kan153() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.perform_correction_year_attempt_kan153(uuid,text,jsonb) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.resolve_correction_year_attempt_kan153(uuid,text,jsonb,boolean) TO authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_correction_year_protocol_kan153() TO authenticated,service_role;
COMMIT;
