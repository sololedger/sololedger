BEGIN;DO $pre$ BEGIN IF md5(pg_get_functiondef('public.sie_undo_plan_v1(uuid)'::regprocedure))<>'5e0a3ac1e28a966cd2b667db912558be' THEN RAISE EXCEPTION 'Stale SIE plan';END IF;END $pre$;
CREATE OR REPLACE FUNCTION public.sie_undo_plan_v1(p_import_batch_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE u uuid:=auth.uid();b jsonb;t public.transactions;journal jsonb;rows jsonb;bookings jsonb:='[]';ctx jsonb;ids uuid[];vers integer[];ver integer;BEGIN
 b:=public.sie_undo_facts_v1(p_import_batch_id);
 FOR t IN SELECT * FROM transactions WHERE user_id=u AND import_batch_id=p_import_batch_id AND source IN('sie_import','sie_opening_balance') ORDER BY date,id LOOP
  SELECT min(ver_nr),jsonb_agg(to_jsonb(e) ORDER BY e.id) INTO ver,journal FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=t.id;
  ids:=array_append(ids,t.id);vers:=array_append(vers,ver);rows:=public.sie_undo_rows_v1(u,t.id,ver,b->>'filename');
  bookings:=bookings||jsonb_build_array(jsonb_build_object('original',to_jsonb(t),'original_ver',ver,'original_journal',journal,'opening_balance',t.source='sie_opening_balance' OR(t.description='Öppningsbalans' AND t.source_ver_series IS NULL AND t.source_ver_number IS NULL),'date',greatest(current_date,t.date),'rows',rows,'debit',(SELECT sum((r->>'debit')::numeric) FROM jsonb_array_elements(rows)r),'credit',(SELECT sum((r->>'credit')::numeric) FROM jsonb_array_elements(rows)r)));
 END LOOP;
 SELECT jsonb_build_object('ne',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.journal_entry_id),'[]') FROM ne_sales_classifications c WHERE c.user_id=u AND c.transaction_id=ANY(ids)),
 'corrections',(SELECT coalesce(jsonb_agg(to_jsonb(cx) ORDER BY cx.id),'[]') FROM transactions cx WHERE cx.user_id=u AND cx.is_correction=true AND cx.corrects_ver_nr=ANY(vers)),
 'periods',(SELECT coalesce(jsonb_agg(to_jsonb(v) ORDER BY v.id),'[]') FROM vat_periods v WHERE v.user_id=u AND EXISTS(SELECT 1 FROM(SELECT e.date d FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=ANY(ids) UNION SELECT (bi->>'date')::date FROM jsonb_array_elements(bookings)bi)ds WHERE ds.d BETWEEN v.period_start AND v.period_end)),
 'years',(SELECT coalesce(jsonb_agg(to_jsonb(c) ORDER BY c.year),'[]') FROM closed_years c WHERE c.user_id=u AND c.year IN(SELECT extract(year FROM d)::int FROM(SELECT e.date d FROM journal_entries e WHERE e.user_id=u AND e.transaction_id=ANY(ids) UNION SELECT (bi->>'date')::date FROM jsonb_array_elements(bookings)bi)ds))) INTO ctx;
 RETURN jsonb_build_object('contract','sie-undo-review-v1','version',1,'user_id',u,'import_batch_id',p_import_batch_id,'batch',b,'bookings',bookings,'context',ctx);END $function$
;
COMMIT;
