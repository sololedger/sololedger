-- KAN-153 admin-delete-v1. No service is called by this migration.
-- Disabled until a separately approved release/drain check. No auto resume or purge.
DO $preflight$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('admin_delete_keys_v1','admin_delete_counts_valid_v1','admin_delete_require_admin_v1','admin_delete_basis_v1','admin_delete_view_v1','admin_delete_preview_v1','admin_delete_status_v1','admin_delete_claim_v1','admin_delete_core_v1','admin_delete_step_v1','admin_delete_database_v1','admin_delete_finish_v1','admin_delete_uncertain_v1')) THEN RAISE EXCEPTION 'KAN153 unexpected pre-existing protocol functions'; END IF;
 IF md5(replace(pg_get_functiondef('public.delete_user_data_atomic(uuid)'::regprocedure),chr(13),'')) <> '3d27811cb5ba13de752a787ab85b2a5e'
 OR md5(replace(pg_get_functiondef('public.delete_user_data_atomic_pre_kan98(uuid)'::regprocedure),chr(13),'')) <> 'f0d601ff722218e3fcb2295edda1d4a6'
 OR md5(replace(pg_get_functiondef('public.lock_accounting_year_boundary(uuid,boolean)'::regprocedure),chr(13),'')) <> '11282f888e3bc863ab03f69813c83750'
 THEN RAISE EXCEPTION 'KAN153 prerequisite drift: inspect exact deployed definitions'; END IF;
END $preflight$;

CREATE TABLE public.admin_deletion_settings(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton), enabled boolean NOT NULL DEFAULT false);
INSERT INTO public.admin_deletion_settings VALUES(true,false);
CREATE TABLE public.admin_deletion_operations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid NOT NULL, target_id uuid NOT NULL,
 target_email text NOT NULL, protocol text NOT NULL DEFAULT 'admin-delete-v1' CHECK(protocol='admin-delete-v1'),
 revision uuid NOT NULL DEFAULT gen_random_uuid(), basis_hash text NOT NULL, counts jsonb NOT NULL,
 subscription_id text, created_at timestamptz NOT NULL DEFAULT clock_timestamp(), expires_at timestamptz NOT NULL,
 state text NOT NULL DEFAULT 'previewed' CHECK(state IN ('previewed','rejected','expired','reserved','executing','needs_review','succeeded')),
 executor_id uuid, phase integer NOT NULL DEFAULT 0 CHECK(phase BETWEEN 0 AND 6),
 pending_step text, receipts jsonb NOT NULL DEFAULT '{}', result jsonb, error_code text,
 updated_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 CHECK(actor_id<>target_id), CHECK(expires_at>created_at)
);
-- Intentionally no FK to profiles/Auth: minimal administrative receipt survives deletion.
CREATE UNIQUE INDEX admin_deletion_one_unresolved_target ON public.admin_deletion_operations(target_id)
 WHERE state IN ('reserved','executing','needs_review');
ALTER TABLE public.admin_deletion_operations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_deletion_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.admin_deletion_operations, public.admin_deletion_settings FROM PUBLIC,anon,authenticated,service_role;

CREATE FUNCTION public.admin_delete_keys_v1() RETURNS text[] LANGUAGE sql IMMUTABLE SET search_path=pg_catalog AS $$
 SELECT ARRAY['accounting_attachment_history','year_end_checklist','declaration_revisions','declaration_source_snapshots','supplier_year_end_events','supplier_year_end_invoices','profiles','withdrawal_assessment_facts','withdrawal_assessment_revisions','fixed_asset_depreciation_runs','fixed_asset_events','fixed_asset_acquisition_idempotency','fixed_assets','fixed_asset_acquisition_groups','ne_sales_classifications','customer_invoice_bookings','customer_invoices','tax_account_movements','tax_account_events','standard_booking_idempotency','vat_v2_booking_idempotency','vat_audit_snapshots','vat_periods','company_payment_account_roles','transactions','journal_entries','favorites','import_batches','sie_import_inputs','accounts','closed_years','ver_nr_sequences','attachments' ]::text[];
$$;
CREATE FUNCTION public.admin_delete_counts_valid_v1(p jsonb) RETURNS boolean LANGUAGE plpgsql IMMUTABLE SET search_path=pg_catalog AS $$
DECLARE k text; v numeric; BEGIN
 IF p IS NULL OR jsonb_typeof(p)<>'object' OR (SELECT count(*) FROM jsonb_object_keys(p))<>33 THEN RETURN false; END IF;
 FOREACH k IN ARRAY public.admin_delete_keys_v1() LOOP
  IF NOT p ? k OR jsonb_typeof(p->k)<>'number' THEN RETURN false; END IF;
  v:=(p->>k)::numeric;
  IF v<0 OR v<>trunc(v) OR v>9007199254740991 THEN RETURN false; END IF;
 END LOOP; RETURN true;
END $$;
ALTER TABLE public.admin_deletion_operations ADD CONSTRAINT admin_deletion_complete_counts CHECK(public.admin_delete_counts_valid_v1(counts));
ALTER TABLE public.admin_deletion_operations ADD CONSTRAINT admin_deletion_basis_hash CHECK(basis_hash ~ '^[0-9a-f]{64}$');
CREATE FUNCTION public.admin_delete_require_admin_v1(p_actor uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF p_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_actor AND role='admin') THEN
  RAISE EXCEPTION 'ADMIN_DELETE_FORBIDDEN' USING ERRCODE='42501'; END IF;
END $$;
CREATE FUNCTION public.admin_delete_basis_v1(p_target uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE k text; parts text[]:='{}'; counts jsonb; fingerprint text; email text; subscription text;
BEGIN
 FOREACH k IN ARRAY public.admin_delete_keys_v1() LOOP
  IF k='attachments' THEN
   parts:=array_append(parts,format('SELECT %L AS name,count(*) AS n,coalesce(jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text COLLATE "C"),''[]''::jsonb) AS data FROM storage.objects x WHERE bucket_id=''attachments'' AND left(name,37)=$1::text||''/''',k));
  ELSE
   parts:=array_append(parts,format('SELECT %L AS name,count(*) AS n,coalesce(jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text COLLATE "C"),''[]''::jsonb) AS data FROM public.%I x WHERE %I=$1',k,k,CASE WHEN k='profiles' THEN 'id' ELSE 'user_id' END));
  END IF;
 END LOOP;
 -- A single SQL statement supplies one snapshot for all counted DB rows and Storage metadata.
 EXECUTE 'SELECT jsonb_object_agg(name,n),encode(sha256(convert_to(jsonb_object_agg(name,data)::text,''UTF8'')),''hex''),max(CASE WHEN name=''profiles'' THEN data->0->>''email'' END),max(CASE WHEN name=''profiles'' THEN data->0->>''stripe_subscription_id'' END) FROM ('||array_to_string(parts,' UNION ALL ')||') q'
 INTO counts,fingerprint,email,subscription USING p_target;
 IF NOT public.admin_delete_counts_valid_v1(counts) THEN RAISE EXCEPTION 'ADMIN_DELETE_INCOMPLETE_COUNTS'; END IF;
 RETURN jsonb_build_object('counts',counts,'hash',fingerprint,'email',email,'subscription',subscription);
END $$;
CREATE FUNCTION public.admin_delete_view_v1(p public.admin_deletion_operations) RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('operationId',p.id,'userId',p.target_id,'email',p.target_email,'actorId',p.actor_id,
 'protocol',p.protocol,'revision',p.revision,'counts',p.counts,'hasStripeSubscription',p.subscription_id IS NOT NULL,
 'createdAt',p.created_at,'expiresAt',p.expires_at,'state',p.state,'phase',p.phase,'pendingStep',p.pending_step,
 'receipts',p.receipts,'result',p.result,'errorCode',p.error_code);
$$;
CREATE FUNCTION public.admin_delete_preview_v1(p_actor uuid,p_target uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE b jsonb; o public.admin_deletion_operations; role_name text; t timestamptz:=clock_timestamp(); BEGIN
 PERFORM public.admin_delete_require_admin_v1(p_actor);
 IF p_target IS NULL OR p_target=p_actor THEN RAISE EXCEPTION 'ADMIN_DELETE_INVALID_TARGET' USING ERRCODE='42501'; END IF;
 PERFORM public.lock_accounting_year_boundary(p_target,true);
 SELECT role INTO role_name FROM public.profiles WHERE id=p_target FOR UPDATE;
 IF NOT FOUND OR role_name='admin' THEN RAISE EXCEPTION 'ADMIN_DELETE_INVALID_TARGET' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.admin_deletion_operations WHERE target_id=p_target AND state IN ('reserved','executing','needs_review')) THEN
  RETURN jsonb_build_object('code','ADMIN_DELETE_BLOCKED'); END IF;
 b:=public.admin_delete_basis_v1(p_target);
 IF b->>'email' IS NULL OR b->'counts'->>'profiles'<>'1' THEN RAISE EXCEPTION 'ADMIN_DELETE_INVALID_TARGET'; END IF;
 INSERT INTO public.admin_deletion_operations(actor_id,target_id,target_email,basis_hash,counts,subscription_id,created_at,expires_at)
 VALUES(p_actor,p_target,b->>'email',b->>'hash',b->'counts',b->>'subscription',t,t+interval '2 minutes') RETURNING * INTO o;
 RETURN public.admin_delete_view_v1(o);
END $$;
CREATE FUNCTION public.admin_delete_status_v1(p_actor uuid,p_operation uuid DEFAULT NULL) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE r jsonb; BEGIN
 PERFORM public.admin_delete_require_admin_v1(p_actor);
 IF p_operation IS NULL THEN
  SELECT coalesce(jsonb_agg(public.admin_delete_view_v1(o) ORDER BY o.created_at DESC),'[]'::jsonb) INTO r
   FROM public.admin_deletion_operations o WHERE state IN ('reserved','executing','needs_review','succeeded');
 ELSE
  SELECT public.admin_delete_view_v1(o) INTO r FROM public.admin_deletion_operations o WHERE id=p_operation;
  IF r IS NULL THEN RAISE EXCEPTION 'ADMIN_DELETE_NOT_FOUND' USING ERRCODE='P0002'; END IF;
 END IF; RETURN r;
END $$;
CREATE FUNCTION public.admin_delete_claim_v1(p_actor uuid,p_operation uuid,p_target uuid,p_revision uuid,p_executor uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o public.admin_deletion_operations; b jsonb; target_role text; BEGIN
 PERFORM public.admin_delete_require_admin_v1(p_actor);
 IF p_target IS NULL OR p_actor=p_target OR p_executor IS NULL THEN RAISE EXCEPTION 'ADMIN_DELETE_INVALID_TARGET' USING ERRCODE='42501'; END IF;
 PERFORM public.lock_accounting_year_boundary(p_target,true);
 SELECT * INTO o FROM public.admin_deletion_operations WHERE id=p_operation FOR UPDATE;
 IF NOT FOUND OR o.target_id<>p_target OR o.actor_id<>p_actor OR o.revision<>p_revision THEN RAISE EXCEPTION 'ADMIN_DELETE_REVIEW_MISMATCH' USING ERRCODE='42501'; END IF;
 IF o.state<>'previewed' THEN RETURN jsonb_build_object('execute',false,'operation',public.admin_delete_view_v1(o)); END IF;
 IF (SELECT enabled FROM public.admin_deletion_settings WHERE singleton) IS DISTINCT FROM true THEN RETURN jsonb_build_object('execute',false,'code','ADMIN_DELETE_DISABLED','operation',public.admin_delete_view_v1(o)); END IF;
 IF o.expires_at<=clock_timestamp() THEN
  UPDATE public.admin_deletion_operations SET state='expired',updated_at=clock_timestamp() WHERE id=o.id RETURNING * INTO o;
  RETURN jsonb_build_object('execute',false,'code','ADMIN_DELETE_EXPIRED','operation',public.admin_delete_view_v1(o)); END IF;
 SELECT role INTO target_role FROM public.profiles WHERE id=p_target FOR UPDATE;
 IF NOT FOUND OR target_role='admin' THEN RAISE EXCEPTION 'ADMIN_DELETE_INVALID_TARGET' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.admin_deletion_operations WHERE target_id=p_target AND id<>o.id AND state IN ('reserved','executing','needs_review')) THEN
  RETURN jsonb_build_object('execute',false,'code','ADMIN_DELETE_BLOCKED','operation',public.admin_delete_view_v1(o)); END IF;
 b:=public.admin_delete_basis_v1(p_target);
 IF NOT public.admin_delete_counts_valid_v1(o.counts) OR b->>'hash'<>o.basis_hash OR b->'counts'<>o.counts THEN
  UPDATE public.admin_deletion_operations SET state='rejected',error_code='ADMIN_DELETE_CHANGED',updated_at=clock_timestamp() WHERE id=o.id RETURNING * INTO o;
  RETURN jsonb_build_object('execute',false,'code','ADMIN_DELETE_CHANGED','operation',public.admin_delete_view_v1(o)); END IF;
 UPDATE public.admin_deletion_operations SET state='reserved',executor_id=p_executor,updated_at=clock_timestamp() WHERE id=o.id RETURNING * INTO o;
 RETURN jsonb_build_object('execute',true,'operation',public.admin_delete_view_v1(o),'subscriptionId',o.subscription_id);
END $$;

-- Preserve the exact existing DB deletion boundary as an owner-only helper.
ALTER FUNCTION public.delete_user_data_atomic(uuid) RENAME TO admin_delete_core_v1;
REVOKE ALL ON FUNCTION public.admin_delete_core_v1(uuid) FROM PUBLIC,anon,authenticated,service_role;
CREATE FUNCTION public.delete_user_data_atomic(p_user_id uuid) RETURNS jsonb LANGUAGE plpgsql SET search_path=pg_catalog AS $$
BEGIN RAISE EXCEPTION 'ADMIN_DELETE_PROTOCOL_REQUIRED' USING ERRCODE='42501'; END $$;
REVOKE ALL ON FUNCTION public.delete_user_data_atomic(uuid) FROM PUBLIC,anon,authenticated,service_role;

-- Ordered non-DB steps. No function accepts an arbitrary next state or arbitrary receipts.
CREATE FUNCTION public.admin_delete_step_v1(p_actor uuid,p_operation uuid,p_executor uuid,p_step text,p_confirm boolean) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o public.admin_deletion_operations; expected text; phases text[]:=ARRAY['stripe','storage_before','database','database_residual','storage_after','auth']; BEGIN
 PERFORM public.admin_delete_require_admin_v1(p_actor);
 SELECT * INTO o FROM public.admin_deletion_operations WHERE id=p_operation FOR UPDATE;
 IF NOT FOUND OR o.actor_id<>p_actor OR o.executor_id IS DISTINCT FROM p_executor OR o.state NOT IN ('reserved','executing') THEN RAISE EXCEPTION 'ADMIN_DELETE_TRANSITION_DENIED' USING ERRCODE='42501'; END IF;
 IF p_confirm IS NULL THEN RAISE EXCEPTION 'ADMIN_DELETE_INVALID_CONFIRMATION'; END IF;
 expected:=phases[o.phase+1];
 IF expected IS NULL OR p_step IS DISTINCT FROM expected OR p_step='database' THEN RAISE EXCEPTION 'ADMIN_DELETE_STEP_ORDER' USING ERRCODE='23514'; END IF;
 IF p_confirm THEN
  IF o.pending_step IS DISTINCT FROM p_step THEN RAISE EXCEPTION 'ADMIN_DELETE_STEP_NOT_STARTED'; END IF;
  IF p_step='database_residual' THEN
   IF EXISTS(SELECT 1 FROM jsonb_each_text(public.admin_delete_basis_v1(o.target_id)->'counts') x WHERE x.key<>'attachments' AND x.value::numeric<>0) THEN RAISE EXCEPTION 'ADMIN_DELETE_DB_RESIDUAL'; END IF;
  END IF;
  IF p_step IN ('storage_before','storage_after') AND EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='attachments' AND left(name,37)=o.target_id::text||'/') THEN RAISE EXCEPTION 'ADMIN_DELETE_STORAGE_RESIDUAL'; END IF;
  IF p_step='auth' AND EXISTS(SELECT 1 FROM auth.users WHERE id=o.target_id) THEN RAISE EXCEPTION 'ADMIN_DELETE_AUTH_RESIDUAL'; END IF;
  UPDATE public.admin_deletion_operations SET phase=phase+1,pending_step=NULL,receipts=receipts||jsonb_build_object(p_step,jsonb_build_object('confirmedAt',clock_timestamp())),updated_at=clock_timestamp() WHERE id=o.id RETURNING * INTO o;
 ELSE
  IF o.pending_step IS NOT NULL THEN RAISE EXCEPTION 'ADMIN_DELETE_STEP_ALREADY_STARTED'; END IF;
  UPDATE public.admin_deletion_operations SET state='executing',pending_step=p_step,updated_at=clock_timestamp() WHERE id=o.id RETURNING * INTO o;
 END IF;
 RETURN public.admin_delete_view_v1(o);
END $$;
CREATE FUNCTION public.admin_delete_database_v1(p_actor uuid,p_operation uuid,p_executor uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o public.admin_deletion_operations; target uuid; r jsonb; BEGIN
 PERFORM public.admin_delete_require_admin_v1(p_actor);
 SELECT target_id INTO target FROM public.admin_deletion_operations WHERE id=p_operation;
 IF target IS NULL THEN RAISE EXCEPTION 'ADMIN_DELETE_NOT_FOUND'; END IF;
 PERFORM public.lock_accounting_year_boundary(target,true);
 SELECT * INTO o FROM public.admin_deletion_operations WHERE id=p_operation FOR UPDATE;
 IF o.actor_id<>p_actor OR o.executor_id IS DISTINCT FROM p_executor OR o.state<>'executing' OR o.phase<>2 OR o.pending_step IS NOT NULL THEN RAISE EXCEPTION 'ADMIN_DELETE_DB_STEP_DENIED' USING ERRCODE='42501'; END IF;
 r:=public.admin_delete_core_v1(o.target_id);
 IF r->>'success' IS DISTINCT FROM 'true' OR r->>'user_id' IS DISTINCT FROM o.target_id::text THEN RAISE EXCEPTION 'ADMIN_DELETE_INVALID_DB_RECEIPT'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_each_text(public.admin_delete_basis_v1(o.target_id)->'counts') x WHERE x.key<>'attachments' AND x.value::numeric<>0) THEN RAISE EXCEPTION 'ADMIN_DELETE_DB_RESIDUAL'; END IF;
 UPDATE public.admin_deletion_operations SET phase=3,receipts=receipts||jsonb_build_object('database',jsonb_build_object('confirmedAt',clock_timestamp(),'deleted',r->'deleted')),updated_at=clock_timestamp() WHERE id=o.id RETURNING * INTO o;
 RETURN public.admin_delete_view_v1(o);
END $$;
CREATE FUNCTION public.admin_delete_finish_v1(p_actor uuid,p_operation uuid,p_executor uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o public.admin_deletion_operations; BEGIN
 PERFORM public.admin_delete_require_admin_v1(p_actor);
 SELECT * INTO o FROM public.admin_deletion_operations WHERE id=p_operation FOR UPDATE;
 IF NOT FOUND OR o.actor_id<>p_actor OR o.executor_id IS DISTINCT FROM p_executor OR o.state<>'executing' OR o.phase<>6 OR o.pending_step IS NOT NULL
  OR NOT o.receipts ?& ARRAY['stripe','storage_before','database','database_residual','storage_after','auth'] THEN RAISE EXCEPTION 'ADMIN_DELETE_SUCCESS_DENIED' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM auth.users WHERE id=o.target_id) OR EXISTS(SELECT 1 FROM jsonb_each_text(public.admin_delete_basis_v1(o.target_id)->'counts') x WHERE x.value::numeric<>0) THEN RAISE EXCEPTION 'ADMIN_DELETE_RESIDUAL'; END IF;
 UPDATE public.admin_deletion_operations SET state='succeeded',result=jsonb_build_object('success',true,'userId',target_id),updated_at=clock_timestamp() WHERE id=o.id RETURNING * INTO o;
 RETURN public.admin_delete_view_v1(o);
END $$;
CREATE FUNCTION public.admin_delete_uncertain_v1(p_actor uuid,p_operation uuid,p_executor uuid) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE o public.admin_deletion_operations; BEGIN
 PERFORM public.admin_delete_require_admin_v1(p_actor);
 UPDATE public.admin_deletion_operations SET state='needs_review',error_code='ADMIN_DELETE_UNCONFIRMED',updated_at=clock_timestamp()
 WHERE id=p_operation AND actor_id=p_actor AND executor_id=p_executor AND state IN ('reserved','executing') RETURNING * INTO o;
 IF NOT FOUND THEN RAISE EXCEPTION 'ADMIN_DELETE_TRANSITION_DENIED' USING ERRCODE='42501'; END IF;
 RETURN public.admin_delete_view_v1(o);
END $$;

-- Explicit ACLs override Supabase's default privileges, including PUBLIC inheritance.
DO $acl$ DECLARE p record; BEGIN
 FOR p IN SELECT oid::regprocedure AS signature,proname FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('admin_delete_keys_v1','admin_delete_counts_valid_v1','admin_delete_require_admin_v1','admin_delete_basis_v1','admin_delete_view_v1','admin_delete_preview_v1','admin_delete_status_v1','admin_delete_claim_v1','admin_delete_core_v1','admin_delete_step_v1','admin_delete_database_v1','admin_delete_finish_v1','admin_delete_uncertain_v1') LOOP
  EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC,anon,authenticated,service_role',p.signature);
  IF p.proname IN ('admin_delete_preview_v1','admin_delete_claim_v1','admin_delete_status_v1','admin_delete_step_v1','admin_delete_database_v1','admin_delete_finish_v1','admin_delete_uncertain_v1') THEN
   EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role',p.signature);
  END IF;
 END LOOP;
END $acl$;
COMMENT ON TABLE public.admin_deletion_operations IS 'Minimal admin receipt retained deliberately outside user-data deletion. No auto unlock, takeover, retry or purge. KAN127 lifecycle remains unresolved.';
