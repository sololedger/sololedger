// Reviewable one-time preparation from the read-only deployed definitions.
// Never connects to a DB; never rewrites an earlier migration.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const target = 'supabase/migrations/20261222194017_kan153_invoice_receipts_and_purchase_close.sql'
const checkOnly = process.argv.includes('--check')
if (!checkOnly) assert.equal(fs.readFileSync(target, 'utf8').trim(), '')
const defs = JSON.parse(fs.readFileSync('docs/reviews/KAN-153-3E/live-rpc-before.json', 'utf8'))
let sql = `-- KAN-153 3E: scoped receipts; economic bodies preserved, old replay moved to locked wrappers.
-- No hosted execution authorized. Existing receipt table/deletion/count lifecycle reused.
BEGIN;
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_booking_kind_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_booking_kind_check
 CHECK (booking_kind IN ('ordinary','periodized','customer_invoice','foreign_closed','asset_closed'));
ALTER TABLE public.standard_booking_idempotency DROP CONSTRAINT standard_booking_idempotency_result_check;
ALTER TABLE public.standard_booking_idempotency ADD CONSTRAINT standard_booking_idempotency_result_check CHECK (
 jsonb_typeof(result)='object' AND coalesce((result->>'success'='true' OR
 (booking_kind IN ('customer_invoice','foreign_closed','asset_closed') AND
 result->>'success'='false' AND result->>'outcome'='rejected' AND result->>'attempt_closed'='true')),false));
-- Keep the original table's private grants, owner FK, RLS and deletion lifecycle.
`
const invoices = defs.filter(d => /customer_invoice/.test(d.proname))
const acl = (name, args, exposed) => `REVOKE ALL ON FUNCTION public.${name}(${args}) FROM PUBLIC,anon,authenticated,service_role;\n${exposed ? `GRANT EXECUTE ON FUNCTION public.${name}(${args}) TO authenticated,service_role;\n` : ''}`
for (const d of invoices) {
 const core=d.proname+'_core_kan153_3e'
 const types=d.args.split(', ').map(x=>x.split(' ').slice(1).join(' ')).join(',')
 const args=d.args.split(', ').map(x=>x.split(' ')[0])
 const payload=args.includes('p_payload')
 const key=payload ? "(p_payload->>'idempotency_key')::uuid" : 'p_idempotency_key'
 const request=`jsonb_build_object('action','${d.proname}',${args.map(a=>`'${a}',${a}`).join(',')})`
 const coreDefinition=d.definition.replace('public.'+d.proname+'(', 'public.'+core+'(')
  .replace(/  v_existing := public.customer_invoice_booking_replay\(v_user_id, p_idempotency_key\);\n  IF v_existing IS NOT NULL THEN\n    RETURN v_existing;\n  END IF;\n/,'  -- Replay belongs to the locked exact-request wrapper.\n')
 sql += '\n'+coreDefinition+';\n'+acl(core,types,false)
 sql += `
CREATE OR REPLACE FUNCTION public.${d.proname}(${d.args}) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $wrapper$
DECLARE v_user uuid:=auth.uid(); v_key uuid; v_request jsonb; v_result jsonb;
 v_saved public.standard_booking_idempotency%ROWTYPE;
BEGIN
 PERFORM public.lock_accounting_year_boundary(v_user,false);
 IF v_user IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 v_key:=${key};
 IF v_key IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas. Läs in fakturaformuläret igen.' USING ERRCODE='22023'; END IF;
 v_request:=${request};
 PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||v_user::text||':'||v_key::text,0));
 SELECT * INTO v_saved FROM public.standard_booking_idempotency WHERE user_id=v_user AND idempotency_key=v_key;
 IF FOUND THEN
  IF v_saved.booking_kind<>'customer_invoice' OR v_saved.request_payload IS DISTINCT FROM v_request THEN
   RAISE EXCEPTION 'Försöksnyckeln hör till ett annat fakturaunderlag eller en annan åtgärd.' USING ERRCODE='23505'; END IF;
  RETURN v_saved.result || jsonb_build_object('idempotent_replay',true);
 END IF;
 -- Old booking receipts cannot prove the original action/complete request. Never rebook or guess.
 IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
  RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Ingen ny bokning skickas.' USING ERRCODE='23514'; END IF;
 BEGIN
  v_result:=public.${core}(${args.join(',')});
 EXCEPTION WHEN SQLSTATE '22023' OR SQLSTATE '22P02' OR SQLSTATE '22007' OR SQLSTATE '22008'
  OR SQLSTATE '23514' OR SQLSTATE '23503' OR SQLSTATE '23505' THEN
  -- The complete core subtransaction has rolled back; the key lock remains held.
  IF EXISTS(SELECT 1 FROM public.customer_invoice_bookings WHERE user_id=v_user AND idempotency_key=v_key) THEN
   RAISE EXCEPTION 'Ett äldre fakturaförsök behöver granskas. Inget avslag är bekräftat.' USING ERRCODE='P0001'; END IF;
  v_result:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,'message',SQLERRM);
 END;
 v_result:=v_result || jsonb_build_object('attempt_user',v_user,'attempt_key',v_key,'attempt_request',v_request);
 INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result)
 VALUES(v_user,v_key,'customer_invoice',v_request,v_result);
 RETURN v_result;
END $wrapper$;
${acl(d.proname,types,true)}`
}
sql+=`
-- Private lookup; callers must hold the original purchase key lock in the correct lock order.
CREATE OR REPLACE FUNCTION public.purchase_closed_receipt_kan153(p_kind text,p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $lookup$
DECLARE s public.standard_booking_idempotency%ROWTYPE;
BEGIN
 SELECT * INTO s FROM public.standard_booking_idempotency
 WHERE user_id=auth.uid() AND idempotency_key=(p_payload->>'idempotency_key')::uuid;
 IF NOT FOUND THEN RETURN NULL; END IF;
 IF s.booking_kind<>p_kind||'_closed' OR s.request_payload IS DISTINCT FROM p_payload THEN
  RAISE EXCEPTION 'Försöksnyckeln hör till ett annat underlag.' USING ERRCODE='23505'; END IF;
 RETURN s.result;
END $lookup$;
${acl('purchase_closed_receipt_kan153','text,jsonb',false)}
`
for(const [kind,name] of [['foreign','book_vat_v2_eu_service_reverse_charge_atomic'],['asset','book_fixed_asset_acquisition_atomic']]) {
 let body=defs.find(d=>d.proname===name).definition
 // Keep all pre-existing checks. Add the SAME key lock before any mutable eligibility checks.
 const needle=kind==='foreign' ? '  SELECT EXISTS (' : '  SELECT EXISTS ('
 const locks=kind==='asset' ? `  PERFORM public.lock_inventory_boundary();
  PERFORM pg_advisory_xact_lock(hashtext(v_user_id::text),hashtext(v_idempotency_key::text));
` : ''
 body=body.replace('DECLARE\n','DECLARE\n  v_closed jsonb;\n')
 body=body.replace(needle,`${locks}  v_closed:=public.purchase_closed_receipt_kan153('${kind}',p_payload);
  IF v_closed IS NOT NULL THEN RETURN v_closed; END IF;
${needle}`)
 sql+='\n'+body+';\n'+acl(name,'jsonb',true)
}
sql+=`
CREATE OR REPLACE FUNCTION public.close_purchase_attempt_kan153(p_kind text,p_payload jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $close$
DECLARE u uuid:=auth.uid(); k uuid; r jsonb;
BEGIN
 PERFORM public.lock_accounting_year_boundary(u,false);
 IF u IS NULL THEN RAISE EXCEPTION 'Ingen inloggad användare.' USING ERRCODE='28000'; END IF;
 IF p_kind NOT IN ('foreign','asset') OR p_kind IS NULL OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object' THEN
  RAISE EXCEPTION 'Ogiltigt köpförsök.' USING ERRCODE='22023'; END IF;
 k:=(p_payload->>'idempotency_key')::uuid;
 IF k IS NULL THEN RAISE EXCEPTION 'Försöksnyckel saknas.' USING ERRCODE='22023'; END IF;
 IF p_kind='asset' THEN
  PERFORM public.lock_inventory_boundary();
  PERFORM pg_advisory_xact_lock(hashtext(u::text),hashtext(k::text));
 ELSE
  PERFORM pg_advisory_xact_lock(hashtextextended('sololedger:vat_v2_booking_idem:'||u::text||':'||k::text,0));
 END IF;
 r:=public.purchase_closed_receipt_kan153(p_kind,p_payload);
 IF r IS NOT NULL THEN RETURN r; END IF;
 -- An existing native receipt wins. Its original request comparison is reused, never bypassed.
 IF p_kind='asset' AND EXISTS(SELECT 1 FROM public.fixed_asset_acquisition_idempotency WHERE user_id=u AND idempotency_key=k) THEN
  RETURN public.book_fixed_asset_acquisition_atomic(p_payload);
 ELSIF p_kind='foreign' AND EXISTS(SELECT 1 FROM public.vat_v2_booking_idempotency WHERE user_id=u AND idempotency_key=k) THEN
  RETURN public.book_vat_v2_eu_service_reverse_charge_atomic(p_payload);
 END IF;
 r:=jsonb_build_object('success',false,'outcome','rejected','attempt_closed',true,
  'attempt_user',u,'attempt_key',k,'attempt_kind',p_kind,'attempt_request',p_payload,
  'message','Köpet bokfördes inte. Det sparade försöket är avslutat.');
 INSERT INTO public.standard_booking_idempotency(user_id,idempotency_key,booking_kind,request_payload,result)
 VALUES(u,k,p_kind||'_closed',p_payload,r);
 RETURN r;
END $close$;
${acl('close_purchase_attempt_kan153','text,jsonb',true)}
-- Also guard older in-flight economic cores at their atomic receipt INSERT.
-- Their journal writes roll back if a newer closed/result receipt already won.
CREATE OR REPLACE FUNCTION public.guard_attempt_receipt_kan153() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public,pg_temp AS $guard$
BEGIN
 IF TG_TABLE_NAME='customer_invoice_bookings' THEN
  PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:'||NEW.user_id::text||':'||NEW.idempotency_key::text,0));
 ELSIF TG_TABLE_NAME='fixed_asset_acquisition_idempotency' THEN
  PERFORM pg_advisory_xact_lock(hashtext(NEW.user_id::text),hashtext(NEW.idempotency_key::text));
 ELSE
  PERFORM pg_advisory_xact_lock(hashtextextended('sololedger:vat_v2_booking_idem:'||NEW.user_id::text||':'||NEW.idempotency_key::text,0));
 END IF;
 IF EXISTS(SELECT 1 FROM public.standard_booking_idempotency s WHERE s.user_id=NEW.user_id AND s.idempotency_key=NEW.idempotency_key) THEN
  RAISE EXCEPTION 'Försöket har redan ett serverkvitto. Återuppta samma sparade försök.' USING ERRCODE='23514';
 END IF;
 RETURN NEW;
END $guard$;
REVOKE ALL ON FUNCTION public.guard_attempt_receipt_kan153() FROM PUBLIC,anon,authenticated,service_role;
CREATE OR REPLACE TRIGGER guard_attempt_receipt_kan153 BEFORE INSERT ON public.customer_invoice_bookings
 FOR EACH ROW EXECUTE FUNCTION public.guard_attempt_receipt_kan153();
CREATE OR REPLACE TRIGGER guard_attempt_receipt_kan153 BEFORE INSERT ON public.fixed_asset_acquisition_idempotency
 FOR EACH ROW EXECUTE FUNCTION public.guard_attempt_receipt_kan153();
CREATE OR REPLACE TRIGGER guard_attempt_receipt_kan153 BEFORE INSERT ON public.vat_v2_booking_idempotency
 FOR EACH ROW EXECUTE FUNCTION public.guard_attempt_receipt_kan153();

CREATE OR REPLACE FUNCTION public.get_kan153_attempt_protocol() RETURNS text
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $$ SELECT 'kan153-3e-v1'::text $$;
REVOKE ALL ON FUNCTION public.get_kan153_attempt_protocol() FROM PUBLIC,anon,authenticated,service_role;
GRANT EXECUTE ON FUNCTION public.get_kan153_attempt_protocol() TO authenticated,service_role;
COMMIT;
`
if (checkOnly) assert.equal(fs.readFileSync(target, 'utf8').replaceAll('\r\n','\n'), sql.replaceAll('\r\n','\n'))
else fs.writeFileSync(target,sql.replaceAll('\r\n','\n'))
console.log(target)
