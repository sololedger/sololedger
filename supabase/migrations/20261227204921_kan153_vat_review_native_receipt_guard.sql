BEGIN;DO $pre$ BEGIN IF md5(pg_get_functiondef('public.confirm_vat_action_review(text,jsonb,uuid,integer,jsonb)'::regprocedure))<>'7d7c91cb59c8566c8c08d30f6f79a220' THEN RAISE EXCEPTION 'Stale VAT confirmation preimage';END IF;END $pre$;
CREATE OR REPLACE FUNCTION public.confirm_vat_action_review(p_action text, p_args jsonb, p_key uuid, p_review_version integer, p_expected_review jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE u uuid:=auth.uid();old public.standard_booking_idempotency;req jsonb;actual jsonb;r jsonb;p public.vat_periods;role_name text;account text;BEGIN
 PERFORM public.vat_review_locks_v1(p_action,p_args,p_key);
 req:=jsonb_build_object('action',p_action,'args',p_args,'review_version',p_review_version,'expected_review',p_expected_review);
 SELECT * INTO old FROM standard_booking_idempotency WHERE user_id=u AND idempotency_key=p_key;
 IF FOUND THEN IF old.booking_kind<>'vat_action_review' OR old.request_payload IS DISTINCT FROM req THEN RAISE EXCEPTION 'Försöksnyckeln hör till annat underlag.' USING ERRCODE='23505'; END IF;RETURN old.result||jsonb_build_object('idempotent_replay',true);END IF;
 IF (p_action='settle' AND EXISTS(SELECT 1 FROM tax_account_events WHERE user_id=u AND idempotency_key=p_key)) OR (p_action='move' AND EXISTS(SELECT 1 FROM tax_account_movements WHERE user_id=u AND idempotency_key=p_key)) THEN RAISE EXCEPTION 'Nyckeln har ett äldre kvitto. Kontrollera det äldre försöket utan ny bokföring.' USING ERRCODE='23514'; END IF;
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
 INSERT INTO standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result) VALUES(u,p_key,'vat_action_review',req,r);RETURN r;END $function$
;
COMMIT;
