// Deterministic new migration from inspected live definitions. Never executes SQL.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const originals=JSON.parse(fs.readFileSync('docs/reviews/KAN-159-160/live-originals.json','utf8')).functions
function replaceOnce(s,before,after){assert.equal(s.split(before).length,2,before);return s.replace(before,after)}
let facts=originals.find(f=>f.proname==='vat_closing_facts_v1').definition
let core=originals.find(f=>f.proname==='close_vat_period_atomic_core_kan153_5t').definition
facts=replaceOnce(facts,'  v_closing_amount numeric := 0;','  v_closing_amount numeric := 0;\n  v_exact_amount numeric := 0;\n  v_rounding numeric := 0;')
facts=replaceOnce(facts,'  -- KAN-71:',`  -- KAN-159: opening balances remain ledger balances, never new VAT.
  IF EXISTS (SELECT 1 FROM public.journal_entries e JOIN public.transactions t
    ON t.id=e.transaction_id AND t.user_id=e.user_id
    WHERE e.user_id=v_user_id AND e.date BETWEEN v_period.period_start AND v_period.period_end
      AND t.source='sie_opening_balance' AND public.vat_account_is_close_balance_participant(e.account_number)) THEN
    RAISE EXCEPTION 'Ingående momsbalanser är inte periodens moms. Tidigare redovisning måste utredas innan momsavslut.' USING ERRCODE='23514';
  END IF;

  IF NOT public.vat_legacy_sales_bases_valid_v1(v_period) THEN
    RAISE EXCEPTION 'Försäljningsbasen kan inte styrkas från fullständiga verifikationer med en momssats. Granska underlaget före momsavslut.' USING ERRCODE='23514';
  END IF;

  -- KAN-71:`)
const oldZero=`  IF v_nonzero_balance_count = 0 THEN
    RAISE EXCEPTION 'Momsperioden har momsaktivitet men alla relevanta momskonton är redan noll. Kontrollera perioden manuellt.'
      USING ERRCODE = '23514';
  END IF;`
facts=replaceOnce(facts,oldZero,`  IF v_nonzero_balance_count = 0 AND NOT public.vat_zero_activity_is_paired_v1(v_period) THEN
    RAISE EXCEPTION 'Nollsaldo med momsaktivitet kräver parvis avstämda, fullständiga verifikationer i samma period.' USING ERRCODE='23514';
  END IF;`)
// Match the existing client report taxonomy, with reverse-charge output kept
// separate from ordinary domestic output. Input VAT is one declaration field.
facts=replaceOnce(facts,' IF v_closing_amount<>0 THEN rows:=',` v_exact_amount:=v_closing_amount;
 SELECT coalesce(sum(CASE WHEN field='48' THEN -trunc(amount) ELSE trunc(amount) END),0)
 INTO v_closing_amount FROM (
   SELECT CASE WHEN account_number LIKE '264%' THEN '48'
     WHEN account_number IN ('2614','2624','2634') THEN account_number
     ELSE left(account_number,3) END field,
     sum(CASE WHEN account_number LIKE '264%' THEN debit-credit ELSE credit-debit END)::numeric amount
   FROM public.journal_entries WHERE user_id=v_user_id
     AND date BETWEEN v_period.period_start AND v_period.period_end
     AND public.vat_account_is_close_balance_participant(account_number)
   GROUP BY 1
 ) declaration_fields;
 v_rounding:=v_closing_amount-v_exact_amount;
 IF v_rounding<>0 THEN
   rows:=rows||jsonb_build_array(jsonb_build_object('account_number','3740','debit',greatest(v_rounding,0),'credit',greatest(-v_rounding,0),'description','Öresavrundning momsdeklaration '||v_period.period_start::text||' - '||v_period.period_end::text));
 END IF;
 IF v_closing_amount<>0 THEN rows:=`)
facts=replaceOnce(facts," RETURN jsonb_build_object('period'",` SELECT coalesce(sum((x->>'debit')::numeric),0),coalesce(sum((x->>'credit')::numeric),0)
 INTO v_total_debit,v_total_credit FROM jsonb_array_elements(rows) x;
 IF v_total_debit IS DISTINCT FROM v_total_credit THEN
   RAISE EXCEPTION 'Avrundat momsavslut balanserar inte.' USING ERRCODE='23514';
 END IF;
 RETURN jsonb_build_object('information',jsonb_build_object('total',v_exact_amount,'registered',v_closing_amount,'remaining',v_rounding),'period'`)
facts=replaceOnce(facts,"'transaction_created',v_closing_scope_row_count>0","'transaction_created',v_nonzero_balance_count>0")
core=replaceOnce(core,'  IF v_closing_scope_row_count = 0 THEN','  IF v_closing_scope_row_count = 0 OR v_nonzero_balance_count = 0 THEN')
core=replaceOnce(core,oldZero,'  -- Zero activity has already been checked by the shared read-only facts.\n')
core=replaceOnce(core,"WHERE account_number<>'2650';","WHERE account_number NOT IN ('2650','3740');")
core=replaceOnce(core,"WHERE account_number='2650';","WHERE account_number IN ('2650','3740');")

const sales=`CREATE OR REPLACE FUNCTION public.vat_legacy_sales_bases_valid_v1(p public.vat_periods)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $sales$
 WITH candidates AS (
   SELECT DISTINCT t.id FROM transactions t JOIN journal_entries e ON e.transaction_id=t.id AND e.user_id=t.user_id
   WHERE t.user_id=auth.uid() AND t.user_id=p.user_id AND (t.source IS NULL OR t.source IN ('manual','sie_import','sie_import_undo'))
     AND e.date BETWEEN p.period_start AND p.period_end AND left(e.account_number,3) IN ('261','262','263')
     AND NOT EXISTS(SELECT 1 FROM journal_entries other WHERE other.transaction_id=t.id AND other.user_id=t.user_id AND other.account_number LIKE '265%')
 ), checked AS (
   SELECT e.transaction_id,
     coalesce(bool_and(coalesce(e.date BETWEEN p.period_start AND p.period_end,false)
       AND e.debit>=0 AND e.credit>=0 AND NOT(e.debit>0 AND e.credit>0)
       AND e.account_number ~ '^(30[0-9]{2}|31[0-9]{2}|19[0-9]{2}|1510|2018|2611|2621|2631)$'),false)
     AND sum(e.debit-e.credit)=0
     AND count(*) FILTER(WHERE e.account_number ~ '^(30|31)[0-9]{2}$')>0
     AND count(DISTINCT e.account_number) FILTER(WHERE left(e.account_number,3) IN ('261','262','263'))=1
     AND sum(CASE WHEN left(e.account_number,3) IN ('261','262','263') THEN e.credit-e.debit ELSE 0 END)
       =round(sum(CASE WHEN e.account_number ~ '^(30|31)[0-9]{2}$' THEN e.credit-e.debit ELSE 0 END)
         *max(CASE e.account_number WHEN '2611' THEN 0.25 WHEN '2621' THEN 0.12 WHEN '2631' THEN 0.06 ELSE 0 END),2) valid
   FROM journal_entries e JOIN candidates c ON c.id=e.transaction_id WHERE e.user_id=auth.uid() GROUP BY e.transaction_id
 ) SELECT auth.uid() IS NOT NULL AND p.user_id=auth.uid() AND NOT EXISTS(SELECT 1 FROM checked WHERE valid IS NOT TRUE);
$sales$;
REVOKE ALL ON FUNCTION public.vat_legacy_sales_bases_valid_v1(public.vat_periods) FROM PUBLIC,anon,authenticated,service_role;
`
const paired=`CREATE OR REPLACE FUNCTION public.vat_zero_activity_is_paired_v1(p public.vat_periods)
RETURNS boolean LANGUAGE sql STABLE SECURITY INVOKER SET search_path=public,pg_temp AS $paired$
 WITH candidates AS (
   SELECT DISTINCT t.id,t.source,t.booked FROM transactions t JOIN journal_entries e
     ON e.transaction_id=t.id AND e.user_id=t.user_id
   WHERE t.user_id=auth.uid() AND t.user_id=p.user_id AND e.date BETWEEN p.period_start AND p.period_end
     AND public.vat_account_is_close_balance_participant(e.account_number)
 ), entries AS (
   SELECT e.* FROM journal_entries e JOIN candidates c ON c.id=e.transaction_id WHERE e.user_id=auth.uid()
 ), checks AS (
   SELECT c.id,coalesce(c.booked,false) AND c.source IN ('manual','sie_import','sie_import_undo','customer_invoice','supplier_invoice')
     AND coalesce(bool_and(coalesce(e.date BETWEEN p.period_start AND p.period_end,false)
       AND e.debit>=0 AND e.credit>=0 AND NOT(e.debit>0 AND e.credit>0)),false)
     AND sum(e.debit-e.credit)=0 valid
   FROM candidates c JOIN entries e ON e.transaction_id=c.id GROUP BY c.id,c.source,c.booked
 ), balances AS (
   SELECT transaction_id,account_number,sum(debit-credit)::numeric balance FROM entries GROUP BY 1,2 HAVING sum(debit-credit)<>0
 ), signatures AS (
   SELECT transaction_id,jsonb_agg(jsonb_build_array(account_number,balance) ORDER BY account_number) forward,
     jsonb_agg(jsonb_build_array(account_number,-balance) ORDER BY account_number) inverse
   FROM balances GROUP BY 1
 ), counts AS (SELECT forward,inverse,count(*) n FROM signatures GROUP BY 1,2)
 SELECT auth.uid() IS NOT NULL AND p.user_id=auth.uid() AND EXISTS(SELECT 1 FROM candidates)
   AND NOT EXISTS(SELECT 1 FROM checks WHERE valid IS NOT TRUE)
   AND (SELECT count(*) FROM candidates)=(SELECT count(*) FROM signatures)
   AND NOT EXISTS(SELECT 1 FROM counts a LEFT JOIN counts b ON b.forward=a.inverse WHERE b.n IS DISTINCT FROM a.n);
$paired$;
REVOKE ALL ON FUNCTION public.vat_zero_activity_is_paired_v1(public.vat_periods) FROM PUBLIC,anon,authenticated,service_role;
`
const sql=`-- KAN-159: reviewed zero closing, opening-VAT stop, whole-krona liability.
-- Historical periods/data are not rewritten. Existing locking, receipts and
-- write cores retain their authorization boundaries. No new table/source.
DO $preimage$ BEGIN
  IF ${originals.map(f=>`encode(sha256(convert_to(pg_get_functiondef('public.${f.proname}(${f.args.replace(/\b(p_vat_period_id|v_period) /g,'')})'::regprocedure),'UTF8')),'hex') IS DISTINCT FROM '${createHash('sha256').update(f.definition).digest('hex')}'`).join('\n    OR ')}
    OR to_regprocedure('public.vat_legacy_sales_bases_valid_v1(vat_periods)') IS NOT NULL
    OR to_regprocedure('public.vat_zero_activity_is_paired_v1(vat_periods)') IS NOT NULL THEN
    RAISE EXCEPTION 'KAN159: oväntad funktionsversion; ingen ändring får göras.' USING ERRCODE='23514';
  END IF;
END $preimage$;
${sales}\n${paired}\n${facts};\n${core};
REVOKE ALL ON FUNCTION public.vat_closing_facts_v1(public.vat_periods) FROM PUBLIC,anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.close_vat_period_atomic_core_kan153_5t(uuid) FROM PUBLIC,anon,authenticated,service_role;
`
fs.writeFileSync('supabase/migrations/20270101130000_kan159_vat_closing_rounding.sql',sql)
console.log('Prepared new SQL only; no database connection or activation.')
