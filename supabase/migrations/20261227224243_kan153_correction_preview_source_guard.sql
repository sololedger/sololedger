BEGIN;DO $pre$ BEGIN IF md5(pg_get_functiondef('public.correction_review_plan_v1(jsonb)'::regprocedure))<>'1a0217fa89422db7aa198b03d89a9e95' THEN RAISE EXCEPTION 'Stale correction plan';END IF;END $pre$;
CREATE OR REPLACE FUNCTION public.correction_review_plan_v1(p_target jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE u uuid:=auth.uid(); f jsonb; tx public.transactions; parent public.transactions; ids uuid[]:=ARRAY[]::uuid[]; chain jsonb:='[]'; bookings jsonb:='[]'; item jsonb; rows jsonb; ctx jsonb; d date; n integer; vers integer; count_group integer;BEGIN
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_target IS DISTINCT FROM jsonb_build_object('kind','correction','transactionId',(p_target->>'transactionId')::uuid,'verNr',(p_target->>'verNr')::integer) THEN RAISE EXCEPTION 'Ogiltigt rättelsemål.' USING ERRCODE='22023'; END IF;
 f:=public.correction_facts_v1((p_target->>'transactionId')::uuid);
 IF public.transaction_source_allows_generic_correction(f->'original'->>'source') IS NOT TRUE THEN RAISE EXCEPTION 'Systemverifikationen kan inte rättas med den generiska rättelsefunktionen.' USING ERRCODE='23514'; END IF;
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
 RETURN jsonb_build_object('contract','correction-review-v1','version',1,'user_id',u,'target',p_target,'bookings',bookings,'context',ctx);END $function$
;
COMMIT;
