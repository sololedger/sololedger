import assert from 'node:assert/strict'
import fs from 'node:fs'
import {run,fixture,request,book,journal,cohort,snap,migration} from './test-kan162-db.mjs'
import {q,j,auth,call} from './kan153-5d-db.mjs'
import {uuid} from '../docs/reviews/KAN-157/local.mjs'
const results=[],before=snap()
// Review becomes stale; terminal rejection remains exact after the blocker clears.
{
 const a=fixture(),p=request(a),args=`${j(p)}||jsonb_build_object('review_version',1,'expected_review',current_setting('kan162.plan')::jsonb)`
 const [r,replay,s]=run(a.seed+`DO $s$ BEGIN PERFORM set_config('kan162.plan',preview_periodized_booking(${j(a.p)})::text,true);END $s$;RESET ROLE;UPDATE profiles SET default_deduction_entitlement='none' WHERE id='${a.u}';`+auth(a.u)+`SELECT book_periodized_transaction_atomic(${args});RESET ROLE;UPDATE profiles SET default_deduction_entitlement='full' WHERE id='${a.u}';`+auth(a.u)+`SELECT book_periodized_transaction_atomic(${args});`+journal)
 assert.equal(r.success,false);assert.equal(r.attempt_closed,true);assert.match(r.message,/Underlaget har ändrats/);assert.equal(replay.idempotent_replay,true);assert.equal(replay.success,false);assert.equal(s.journalRows.length,0);results.push({staleReview:true,terminalReplay:true})
}
// Inject failure in second journal. No half-booking or allocated number survives.
{
 const a=fixture(),p={...request(a),review_version:1,expected_review:{}}
 const [r,s,count]=run(a.seed+'RESET ROLE;'+`CREATE FUNCTION pg_temp.fail_second() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.user_id='${a.u}' AND NEW.date='2027-01-01' THEN RAISE EXCEPTION 'KAN162 second journal injected failure' USING ERRCODE='23514';END IF;RETURN NEW;END $f$;CREATE TRIGGER z_kan162_second BEFORE INSERT ON journal_entries FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_second();`+auth(a.u)+`SELECT book_periodized_transaction_atomic(${j(p)}||jsonb_build_object('expected_review',preview_periodized_booking(${j(a.p)})));`+journal+`SELECT jsonb_build_array((SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id='${a.u}'));`)
 assert.equal(r.success,false);assert.match(r.message,/injected failure/);assert.equal(s.transactions.length,0);assert.equal(s.journalRows.length,0);assert.deepEqual(count,[null]);results.push({secondJournalFailure:'both transactions, journals and number rolled back'})
}
// A foreign category and fabricated preview cannot cross the owner boundary.
{
 const a=fixture(),b=fixture(),[r,s]=run(a.seed+'RESET ROLE;'+b.seed+call('book_periodized_transaction_atomic',{p_payload:{...request(a),review_version:1,expected_review:{}}})+journal)
 assert.equal(r.success,false);assert.match(r.message,/tillhör inte/);assert.equal(s.transactions.length,0);results.push({foreignCategory:true})
}
// Receipt predating migration replays without rewriting payment date or journals.
{
 const a=fixture(),p=request(a);delete p.prepayment_basis
 const [old,replay,s]=run(a.seed+`SELECT book_periodized_transaction_atomic(${j(p)});RESET ROLE;`+migration+auth(a.u)+`SELECT book_periodized_transaction_atomic(${j(p)});`+journal,false)
 assert.equal(old.success,true);assert.equal(replay.idempotent_replay,true);assert.equal(old.transaction_id,replay.transaction_id);assert.equal(s.transactions.find(t=>!t.is_periodized_reversal).date,'2026-12-31');assert.equal(s.transactions.length,2);results.push({oldReceiptReplays:true,historicalDatePreserved:true})
}
// Legacy reviewed plan awaiting first execution is rejected, never silently redated.
{
 const a=fixture(),p=request(a);delete p.prepayment_basis
 const [r,s]=run(a.seed+`DO $s$ BEGIN PERFORM set_config('kan162.plan',preview_periodized_booking(${j(p)}-'idempotency_key')::text,true);END $s$;RESET ROLE;`+migration+auth(a.u)+`SELECT book_periodized_transaction_atomic(${j(p)}||jsonb_build_object('review_version',1,'expected_review',current_setting('kan162.plan')::jsonb));`+journal,false)
 assert.equal(r.success,false);assert.equal(r.attempt_closed,true);assert.equal(s.transactions.length,0);results.push({pendingOldReview:'closed rejection, re-review required'})
}
assert.deepEqual(snap(),before)
// Newly seeded disposable identity only; no existing fixture is reset.
const a=cohort('locks'),preserved=snap()
for(const year of [2026,2027,2028]){
 const [r,s]=run(`INSERT INTO closed_years(user_id,year) VALUES('${a.u}',${year});`+auth(a.u)+call('book_periodized_transaction_atomic',{p_payload:request(a)})+journal)
 assert.equal(r.success,false);assert.equal(s.journalRows.length,0);results.push({closedYear:year,blocked:true})
}
// Success receipt still replays after mutable category/profile/VAT facts change.
{
 const p=request(a),[first,again,s]=run(auth(a.u)+call('book_periodized_transaction_atomic',{p_payload:p})+`RESET ROLE;UPDATE accounts SET hidden_from_new_booking=true WHERE id='${a.type}';UPDATE profiles SET default_deduction_entitlement='none' WHERE id='${a.u}';UPDATE vat_periods SET status='closed',closing_amount=0 WHERE user_id='${a.u}';`+auth(a.u)+call('book_periodized_transaction_atomic',{p_payload:p})+journal)
 assert.equal(first.success,true);assert.equal(again.idempotent_replay,true);assert.equal(again.transaction_id,first.transaction_id);assert.equal(s.transactions.length,2);results.push({lostResponseReplay:true,changedFactsDoNotDuplicate:true})
}
{
 const [acl]=run("SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'anon',has_function_privilege('anon',oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',oid,'EXECUTE'),'public',EXISTS(SELECT 1 FROM aclexplode(proacl) WHERE grantee=0 AND privilege_type='EXECUTE')) ORDER BY proname) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('periodized_booking_plan_v1','book_periodized_transaction_atomic','preview_periodized_booking');")
 for(const f of acl){assert.equal(f.anon,false);assert.equal(f.public,false);assert.equal(f.authenticated,!f.signature.startsWith('periodized_booking_plan'))}results.push({acl})
}
assert.deepEqual(snap(),preserved)
fs.writeFileSync('docs/reviews/KAN-162/safety.json',JSON.stringify({results,restored:true,cohortPreserved:a.u},null,2)+'\n')
console.log(JSON.stringify({safetyGroups:results.length,restored:true}))
