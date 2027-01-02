// Generate a complete reviewable migration from the inspected deployed bodies.
// No database access, installation, reference update or approval.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const originals=JSON.parse(fs.readFileSync('docs/reviews/KAN-163/live-production.json','utf8'))
const change=(s,a,b)=>{assert.equal(s.split(a).length,2,'Unique SQL anchor: '+a);return s.replace(a,()=>b)}
let imp=originals.find(x=>x.signature==='import_sie_batch(jsonb)').definition
let reg=originals.find(x=>x.signature.startsWith('register_sie_import_input(')).definition
imp=change(imp,'  v_user_id uuid := auth.uid();','  v_user_id uuid := auth.uid();\n  v_overlap boolean := false;')
const contract=`
  IF p_payload->>'import_contract' IS DISTINCT FROM 'sie-sek-ore-v2' THEN
    RAISE EXCEPTION 'Nytt verifierat importunderlag krävs.' USING ERRCODE='P2075';
  END IF;
  IF p_payload->>'currency' IS DISTINCT FROM 'SEK' THEN
    RAISE EXCEPTION 'Endast SEK stöds.' USING ERRCODE='P2166';
  END IF;
`
reg=change(reg,'  -- Bounded lazy cleanup;',contract+'  -- Bounded lazy cleanup;')
imp=change(imp,'  p_payload:=v_receipt.payload;',`  p_payload:=v_receipt.payload;
${contract}
  -- Decimal source and all stored monetary fields must be exact NUMERIC(15,2).
  FOR v_row IN
    SELECT x FROM jsonb_array_elements(coalesce(p_payload->'opening_balances','[]')) x
    UNION ALL SELECT x FROM jsonb_array_elements(coalesce(p_payload->'previous_year_result_balances','[]')) x
    UNION ALL SELECT x FROM jsonb_array_elements(coalesce(p_payload->'closing_balances','[]')) x
    UNION ALL SELECT r FROM jsonb_array_elements(p_payload->'verifications') v
      CROSS JOIN LATERAL jsonb_array_elements(v->'rows') r
  LOOP
    IF coalesce(v_row->>'amount','') !~ '^-?[0-9]+([.][0-9]{1,2})?$' THEN
      RAISE EXCEPTION 'Belopp kan inte representeras exakt.' USING ERRCODE='P2163';
    END IF;
    IF abs((v_row->>'amount')::numeric)>9999999999999.99 THEN
      RAISE EXCEPTION 'Belopp över lagringsgränsen.' USING ERRCODE='P2163';
    END IF;
  END LOOP;
`)
imp=change(imp,'  -- ── Dubblettkontroll',`  -- KAN-163: compare identity and actual stored content under the existing
  -- per-owner SIE lock. Never skip or merge a verification automatically.
  IF v_company_org_nr IS NULL OR v_company_org_nr IS DISTINCT FROM
    nullif(regexp_replace(coalesce(p_payload->>'org_nr',''),'[^0-9]','','g'),'') THEN
    RAISE EXCEPTION 'Entydigt företag krävs.' USING ERRCODE='P2165';
  END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'verifications') v
    WHERE coalesce(v->>'series','') !~ '^[A-Za-z0-9]+$'
      OR coalesce(v->>'ver_number','') !~ '^[0-9]+$')
    OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload->'verifications') v
      GROUP BY v->>'series',coalesce(nullif(ltrim(v->>'ver_number','0'),''),'0') HAVING count(*)>1)
    OR EXISTS(SELECT 1 FROM public.transactions t WHERE t.user_id=v_user_id AND t.source='sie_import'
      AND (t.source_ver_series IS NULL OR t.source_ver_number IS NULL)
      AND NOT (t.description='Öppningsbalans' AND t.source_ver_series IS NULL AND t.source_ver_number IS NULL)) THEN
    RAISE EXCEPTION 'Tvetydig verifikationsidentitet.' USING ERRCODE='P2165';
  END IF;
  FOR v_ver IN SELECT * FROM jsonb_array_elements(p_payload->'verifications') LOOP
    FOR v_tx_id IN SELECT t.id FROM public.transactions t
      WHERE t.user_id=v_user_id AND t.source='sie_import'
        AND extract(year FROM t.date)=extract(year FROM (v_ver->>'date')::date)
        AND t.source_ver_series=v_ver->>'series'
        AND coalesce(nullif(ltrim(t.source_ver_number,'0'),''),'0')=
            coalesce(nullif(ltrim(v_ver->>'ver_number','0'),''),'0')
    LOOP
      IF EXISTS(SELECT 1 FROM public.transactions t JOIN public.import_batches b
          ON b.id=t.import_batch_id AND b.user_id=t.user_id
          WHERE t.id=v_tx_id AND t.user_id=v_user_id AND t.booked
            AND nullif(regexp_replace(coalesce(b.org_nr,''),'[^0-9]','','g'),'')=v_company_org_nr
            AND t.date=(v_ver->>'date')::date AND t.description=coalesce(v_ver->>'description','')
            AND (SELECT jsonb_agg(r ORDER BY r) FROM (
              SELECT jsonb_build_array(e.account_number,e.debit-e.credit,e.date,coalesce(e.description,'')) r
              FROM public.journal_entries e WHERE e.user_id=v_user_id AND e.transaction_id=v_tx_id) actual)
              = (SELECT jsonb_agg(r ORDER BY r) FROM (
                SELECT jsonb_build_array(x->>'account_number',(x->>'amount')::numeric,
                  coalesce((x->>'date')::date,(v_ver->>'date')::date),
                  coalesce(x->>'description',v_ver->>'description','')) r
                FROM jsonb_array_elements(v_ver->'rows') x) incoming)) THEN
        v_overlap := true;
      ELSE
        RAISE EXCEPTION 'Konflikt i verifikationsidentitet.' USING ERRCODE='P2165';
      END IF;
    END LOOP;
  END LOOP;
  IF v_overlap THEN
    IF EXISTS(SELECT 1 FROM public.import_batches WHERE user_id=v_user_id AND file_hash=p_payload->>'file_hash') THEN
      RAISE EXCEPTION 'Samma fil redan importerad.' USING ERRCODE='23505';
    END IF;
    RAISE EXCEPTION 'Överlappande verifikation.' USING ERRCODE='P2164';
  END IF;

  -- ── Dubblettkontroll`)
imp=change(imp,'if abs(v_ib_balance) > 0.005 then','if v_ib_balance <> 0 then')
imp=change(imp,'and abs(v_ib_balance + v_prev_year_result_balance) <= 0.005 then','and v_ib_balance + v_prev_year_result_balance = 0 then')
imp=change(imp,'if abs(v_ver_balance) > 0.005 then','if v_ver_balance <> 0 then')
imp=change(imp,'    select get_next_ver_nr(v_user_id) into v_ver_nr;',`    IF v_ver_debit_sum > 9999999999999.99 THEN
      RAISE EXCEPTION 'Verifikationsbelopp över lagringsgränsen.' USING ERRCODE='P2163';
    END IF;
    select get_next_ver_nr(v_user_id) into v_ver_nr;`)
imp=change(imp,'    select get_next_ver_nr(v_user_id) into v_ib_ver_nr;',`    IF v_ib_debit_sum > 9999999999999.99 OR abs(v_prev_year_result_balance)>9999999999999.99 THEN
      RAISE EXCEPTION 'Ingående balans över lagringsgränsen.' USING ERRCODE='P2163';
    END IF;
    select get_next_ver_nr(v_user_id) into v_ib_ver_nr;`)
// Sum the exact type being stored, independently of parser arithmetic.
imp=imp.replaceAll("sum((row_data->>'amount')::numeric)","sum((row_data->>'amount')::numeric(15,2))")
// The IB legacy marker must include absent original verification identity.
imp=change(imp,"and description = 'Öppningsbalans'","and description = 'Öppningsbalans'\n            and source_ver_series IS NULL and source_ver_number IS NULL")
imp=change(imp,'  update import_batches',`  -- Verify the actual stored journal and header totals before success/receipt consumption.
  IF EXISTS(SELECT 1 FROM public.transactions t JOIN public.journal_entries e
      ON e.transaction_id=t.id AND e.user_id=t.user_id
      WHERE t.user_id=v_user_id AND t.import_batch_id=v_batch_id
      GROUP BY t.id,t.amount HAVING sum(e.debit)<>sum(e.credit) OR sum(e.debit)<>t.amount) THEN
    RAISE EXCEPTION 'Lagrad journal balanserar inte.' USING ERRCODE='P2163';
  END IF;

  update import_batches`)
const pre=`-- KAN-163: precision, SEK contract and overlap rejection. No historical writes.
DO $pre$ BEGIN
  IF md5(pg_get_functiondef('public.import_sie_batch(jsonb)'::regprocedure))<>'ba66f7000998f72403a1a32bf392d291'
    OR md5(pg_get_functiondef('public.register_sie_import_input(uuid,jsonb,date,date,text)'::regprocedure))<>'c49b165a250d20b1de6df72638db4deb'
  THEN RAISE EXCEPTION 'KAN163 stale SIE prerequisite'; END IF;
END $pre$;
`
const output=pre+reg+';\n'+imp+';\n'
const file='supabase/migrations/20270102125412_kan163_sie_integrity.sql'
if(process.argv[2]==='--write')fs.writeFileSync(file,output)
else assert.equal(fs.readFileSync(file,'utf8'),output)
console.log('PASS complete SQL matches inspected preimages and bounded edits')
