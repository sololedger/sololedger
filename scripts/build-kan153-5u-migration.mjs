import fs from'node:fs';import assert from'node:assert/strict';
const prepFile=process.argv[2],file=process.argv[3],prep=JSON.parse(fs.readFileSync(prepFile)),functions=JSON.parse(fs.readFileSync(prep.functionsBefore));assert.match(file??'',/^supabase\/migrations\/\d+_kan153_correction_review.sql$/);
const get=n=>functions.find(x=>x.signature.startsWith(n+'(')).definition.replaceAll('\r\n','\n');
const original=get('create_correction_transaction_atomic');const marker='  -- ── KORRIGERING AV ORIGINALVERIFIKATION';assert(original.includes(marker));
const writeAt=original.indexOf(marker),head=original.slice(0,writeAt),tail=original.slice(writeAt);
let facts=head.replace('public.create_correction_transaction_atomic(','public.correction_facts_v1(').replace('SECURITY DEFINER','STABLE\n SECURITY INVOKER');
facts=facts.replace(/  PERFORM public.lock_accounting_year_boundary\([^\n]+\n/,'').replace(/    PERFORM public.lock_vat_months\([^\n]+\n/g,'').replaceAll('FOR UPDATE','');
facts+=`  RETURN jsonb_build_object('original',to_jsonb(v_original),'original_ver',v_original_ver_nr,'date',v_correction_date,'reversal',CASE WHEN v_reversal_found THEN to_jsonb(v_reversal) ELSE NULL END,'reversal_ver',v_reversal_ver_nr,'sie_ids',v_sie_ids);\nEND;\n$function$;\n`;
let sql='BEGIN;\nDO $pre$ BEGIN\n'+['create_correction_transaction_atomic','correction_year_attempt_internal_kan153','guard_legacy_correction_year_kan153'].map(n=>{const f=functions.find(x=>x.signature.startsWith(n+'('));return `IF md5(pg_get_functiondef('${f.signature}'::regprocedure))<>'${f.md5}' THEN RAISE EXCEPTION 'Stale ${n}'; END IF;`}).join('\n')+'\nEND $pre$;\n';
sql+=`-- Nonwaiting shared year gate on every mutation of binding facts, including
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
`;
for(const t of['transactions','journal_entries','ne_sales_classifications','vat_periods','closed_years'])sql+=`CREATE TRIGGER aa_correction_review_facts_v1 BEFORE INSERT OR UPDATE OR DELETE ON public.${t} FOR EACH ROW EXECUTE FUNCTION public.guard_correction_review_facts_v1();\n`;
sql+=facts;
sql+=`CREATE FUNCTION public.correction_review_plan_v1(p_target jsonb) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $f$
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
`;
// Reuse the complete economic validations and writes. Compare only AFTER all
// native checks/locks, before number allocation. Shared row construction.
let core=head.replace('public.create_correction_transaction_atomic(p_original_tx_id uuid)','public.correction_execute_v1(p_original_tx_id uuid,p_target jsonb,p_expected_review jsonb)').replace('SECURITY DEFINER','SECURITY INVOKER').replace('  v_user_id uuid := auth.uid();','  v_user_id uuid := auth.uid();\n  plan jsonb;');
core+=`  IF p_expected_review IS NOT NULL THEN
   plan:=public.correction_review_plan_v1(p_target);
   IF plan IS DISTINCT FROM p_expected_review THEN RAISE EXCEPTION 'Rättelseunderlaget har ändrats. Granska hela paketet igen.' USING ERRCODE='23514'; END IF;
  END IF;
`+tail;
// The same rows in the plan are the write input, preserving all journal fields.
for(const[tx,ver,orig,d]of[['v_corr_tx_id','v_next_ver_nr','p_original_tx_id','v_correction_date'],['v_corr_reversal_tx_id','v_next_reversal_ver_nr','v_reversal.id','v_reversal.date']]){
 const start=core.indexOf('  INSERT INTO public.journal_entries (',core.indexOf('RETURNING id INTO '+tx));const stop=core.indexOf(';',start)+1;assert(start>0&&stop>start);const legacy=core.slice(start,stop);const selected=`SELECT b->'rows' FROM jsonb_array_elements(plan->'bookings') b WHERE b->'original'->>'id'=(${orig})::text`;
 core=core.slice(0,start)+`  IF p_expected_review IS NULL THEN\n${legacy}\n ELSE\n INSERT INTO public.journal_entries(transaction_id,ver_nr,account_number,debit,credit,description,date,user_id) SELECT ${tx},${ver},x.account_number,x.debit,x.credit,x.description,${d},v_user_id FROM jsonb_to_recordset((${selected}))x(account_number text,debit numeric,credit numeric,description text);\n END IF;`+core.slice(stop);
}
sql+=core+';\n';
sql+=`CREATE OR REPLACE FUNCTION public.create_correction_transaction_atomic(p_original_tx_id uuid) RETURNS jsonb LANGUAGE sql SECURITY DEFINER SET search_path=public AS $f$ SELECT public.correction_execute_v1(p_original_tx_id,NULL,NULL) $f$;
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
`;
for(const sig of['guard_correction_review_facts_v1()','correction_facts_v1(uuid)','correction_review_plan_v1(jsonb)','correction_execute_v1(uuid,jsonb,jsonb)','correction_review_attempt_v1(uuid,jsonb,integer,jsonb,boolean)','preview_correction_review(jsonb)','confirm_correction_review(uuid,jsonb,integer,jsonb)','resolve_correction_review(uuid,jsonb,integer,jsonb)']){sql+=`REVOKE ALL ON FUNCTION public.${sig} FROM PUBLIC,anon,authenticated,service_role;\n`;if(/^(preview|confirm|resolve)_/.test(sig))sql+=`GRANT EXECUTE ON FUNCTION public.${sig} TO authenticated,service_role;\n`;}
sql+='COMMIT;\n';fs.writeFileSync(file,sql);fs.writeFileSync(prepFile,JSON.stringify({...prep,migration:file},null,2));console.log(JSON.stringify({migration:file,bytes:sql.length}));
