-- KAN-153 9F.5: exact foreign-core preimage compatibility only.
-- Accept exactly the inspected Staging shape or the already reviewed shape.
-- No business logic, grants, ownership, security properties or old migrations change.
BEGIN;
DO $kan153_foreign_preimage$
DECLARE
 v_fn oid:=to_regprocedure('public.book_vat_v2_eu_service_reverse_charge_atomic_unchecked_kan55(jsonb)');
 v_definition text; v_corrected text; v_catalog jsonb;
BEGIN
 IF v_fn IS NULL THEN RAISE EXCEPTION 'KAN153 9F5 missing exact foreign core'; END IF;
 IF md5(pg_get_functiondef('public.book_vat_v2_eu_service_reverse_charge_atomic(jsonb)'::regprocedure))<>'c781f3be19b9437806a5b76e9e13b704' THEN
  RAISE EXCEPTION 'KAN153 9F5 unexpected foreign wrapper';
 END IF;
 SELECT to_jsonb(p)-'prosrc' INTO v_catalog FROM pg_proc p WHERE oid=v_fn;
 v_definition:=pg_get_functiondef(v_fn);
 IF md5(v_definition)='c6642dc9042f605f85bc112ded2e5187'
 AND encode(sha256(convert_to(v_definition,'UTF8')),'hex')='7388acf6c3d0e416316569ea734c7236f60538cb814df1f910e5d51de3ab5982' THEN
  NULL; -- Exact already-correct preimage: no CREATE OR REPLACE and no catalog change.
 ELSIF md5(v_definition)='77343713b083712e028c224c64cefcf7'
 AND encode(sha256(convert_to(v_definition,'UTF8')),'hex')='063fa3051cbee73c00a5e92aca1547c2479e049035eb84f641a84cff44844ece' THEN
  v_corrected:=replace(v_definition,'     OR coalesce(v_business_facts->>''deductionEntitlementSource'', '''') NOT IN ('||chr(13)||chr(10),'     OR coalesce(v_business_facts->>''deductionEntitlementSource'', '''') NOT IN ('||chr(13)||chr(13)||chr(10));
  IF octet_length(v_corrected)<>octet_length(v_definition)+1
  OR replace(v_corrected,chr(13),'') IS DISTINCT FROM replace(v_definition,chr(13),'')
  OR md5(v_corrected)<>'c6642dc9042f605f85bc112ded2e5187'
  OR encode(sha256(convert_to(v_corrected,'UTF8')),'hex')<>'7388acf6c3d0e416316569ea734c7236f60538cb814df1f910e5d51de3ab5982' THEN
   RAISE EXCEPTION 'KAN153 9F5 unexpected correction delta';
  END IF;
  EXECUTE v_corrected;
 ELSE
  RAISE EXCEPTION 'KAN153 9F5 unexpected foreign core preimage';
 END IF;
 IF md5(pg_get_functiondef(v_fn))<>'c6642dc9042f605f85bc112ded2e5187'
 OR encode(sha256(convert_to(pg_get_functiondef(v_fn),'UTF8')),'hex')<>'7388acf6c3d0e416316569ea734c7236f60538cb814df1f910e5d51de3ab5982'
 OR (SELECT to_jsonb(p)-'prosrc' FROM pg_proc p WHERE oid=v_fn) IS DISTINCT FROM v_catalog THEN
  RAISE EXCEPTION 'KAN153 9F5 definition or catalog preservation failed';
 END IF;
END $kan153_foreign_preimage$;
COMMIT;
