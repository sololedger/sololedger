import assert from'node:assert/strict';
import{m,read,query,evidence,fixture,preview,request,confirm,census,auth,call,q,j,randomUUID,saveNew}from'./kan153-5u-db.mjs';
const dir=evidence('review'),checks=[],plans=[];const pass=n=>{checks.push(n);console.log('PASS '+n)};
const safely=(u,sql)=>query(`BEGIN;CREATE FUNCTION pg_temp.try_5u() RETURNS jsonb LANGUAGE plpgsql AS $f$ DECLARE r jsonb;BEGIN ${sql.replace(/^SELECT /,'SELECT ').replace(/;$/,' INTO r;')}RETURN jsonb_build_object('ok',true,'data',r);EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code',SQLSTATE,'message',SQLERRM);END $f$;${auth(u)}SELECT pg_temp.try_5u();ROLLBACK;`)[0];
for(const scenario of['ordinary','periodized','future','vat','sale']){const f=fixture(scenario),before=census(f.u),pl=preview(f.u,f.target);assert.deepEqual(census(f.u),before);assert.equal(pl.bookings.length,scenario==='periodized'?2:1);assert.equal(pl.bookings[0].date,scenario==='future'?'2028-03-01':read("SELECT jsonb_build_object('date',current_date);")[0].date);if(scenario==='periodized')assert.equal(pl.bookings[1].date,'2027-01-01');
 const req=request(f.target,pl),r=confirm(f.u,req);assert(r.success);assert.equal(r.package.length,pl.bookings.length);for(const b of pl.bookings){const p=r.package.find(x=>x.corrects_ver_nr===b.original_ver);const actual=read(`SELECT jsonb_agg(jsonb_build_object('account_number',account_number,'debit',debit,'credit',credit,'description',description) ORDER BY account_number,description) FROM journal_entries WHERE user_id=${q(f.u)} AND transaction_id=${q(p.transaction_id)};`)[0];assert.deepEqual(actual,b.rows.map(({original_row_id,...x})=>x).sort((a,b)=>a.account_number.localeCompare(b.account_number)||a.description.localeCompare(b.description)));assert.equal(p.date,b.date)}
 const after=census(f.u);assert.equal(after.tx,before.tx+pl.bookings.length);assert.equal(after.sequence,before.sequence+pl.bookings.length);assert(confirm(f.u,req).idempotent_replay);assert.deepEqual(census(f.u),after);assert(rpcResolve(f.u,req).idempotent_replay);plans.push({scenario,owner:f.u,plan:pl,receipt:r});pass(scenario+': readonly, package, dates, exact rows, replay/recovery');
}
function rpcResolve(u,r){return query('BEGIN;'+auth(u)+call('resolve_correction_review',r)+'COMMIT;')[0]}
for(const change of['journal-description','journal-amount','journal-insert','ne-insert','original-description','original-date','period-status','period-insert','reversal-date','reversal-insert','year-lock','original-ver']){
 const f=fixture(change.startsWith('reversal-')?'periodized':change==='ne-insert'?'sale':'ordinary'),pl=preview(f.u,f.target);const u=q(f.u),tx=q(f.target.transactionId);
 const mutations={
  'journal-description':`UPDATE journal_entries SET description='Ändrad' WHERE user_id=${u};`,
  'journal-amount':`UPDATE journal_entries SET debit=debit+1,credit=credit+1 WHERE user_id=${u};`,
  'journal-insert':`INSERT INTO journal_entries(transaction_id,user_id,date,ver_nr,account_number,debit,credit) VALUES(${tx},${u},'2025-12-31',1,'1930',0,0);`,
  'ne-insert':`INSERT INTO ne_sales_classifications(journal_entry_id,user_id,transaction_id,ne_row,basis,evidence,decided_by) SELECT id,user_id,transaction_id,'R1','reviewed_legacy', '{}'::jsonb,user_id FROM journal_entries WHERE user_id=${u} AND account_number='3010';`,
  'original-description':`UPDATE transactions SET description='Ändrat original' WHERE id=${tx};`,
  'original-date':`UPDATE transactions SET date='2026-02-01' WHERE id=${tx};`,
  'period-status':`UPDATE vat_periods SET status='closed',closing_amount=0 WHERE user_id=${u};`,
  'period-insert':`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${u},'2025-01-01','2025-12-31','year','open','sololedger');`,
  'reversal-date':`UPDATE transactions SET date='2027-02-01' WHERE id=${q(f.rev)};`,
  'reversal-insert':`INSERT INTO transactions(user_id,date,description,amount,booked,source,periodization_group_id,is_periodized_reversal) SELECT user_id,date,'Ytterligare vändning',amount,booked,source,periodization_group_id,true FROM transactions WHERE id=${q(f.rev)};`,
  'year-lock':`INSERT INTO closed_years(user_id,year) VALUES(${u},2026);`,
  'original-ver':`UPDATE journal_entries SET ver_nr=9 WHERE user_id=${u};`
 };query('BEGIN;SET LOCAL request.jwt.claim.sub='+u+';'+mutations[change]+'COMMIT;');const before=census(f.u),req=request(f.target,pl),r=confirm(f.u,req);assert.equal(r.success,false,change);assert.equal(r.outcome,'rejected');assert.equal(r.attempt_closed,true);assert.equal(census(f.u).tx,before.tx);assert.equal(census(f.u).sequence,before.sequence);assert(confirm(f.u,req).idempotent_replay);pass('changed binding: '+change);
}
{
 const f=fixture(),pl=preview(f.u,f.target),req=request(f.target,pl);const r=rpcResolve(f.u,req);assert.equal(r.outcome,'rejected');const b=census(f.u);assert.equal(confirm(f.u,req).outcome,'rejected');assert.deepEqual(census(f.u),b);pass('resolve first; delayed confirm never writes');
 const altered={...req,p_expected_review:{...pl,version:99}};const bad=safely(f.u,call('confirm_correction_review',altered));assert.equal(bad.ok,false);assert.equal(bad.code,'23505');pass('same key changed request denied');
 const other=fixture();assert.equal(confirm(other.u,request(f.target,pl)).success,false);pass('foreign owner denied');
}
{
 const f=fixture('periodized'),pl=preview(f.u,f.target),before=census(f.u);query(`BEGIN;CREATE FUNCTION pg_temp.fail_5u() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.is_correction AND NEW.corrects_ver_nr=2 THEN RAISE EXCEPTION 'Syntetiskt sent fel' USING ERRCODE='23514';END IF;RETURN NEW;END $f$;CREATE TRIGGER z_5u_fail BEFORE INSERT ON transactions FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_5u();${auth(f.u)}${call('confirm_correction_review',request(f.target,pl))}RESET ROLE;${`SELECT jsonb_build_object('tx',(SELECT count(*) FROM transactions WHERE user_id=${q(f.u)}),'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(f.u)}));`}ROLLBACK;`).forEach((x,i)=>{if(i===0)assert.equal(x.success,false);if(i===1){assert.equal(x.tx,before.tx);assert.equal(x.sequence,before.sequence)}});pass('late second journal failure rolls back entire package/number before receipt');
}
for(const status of['closed','declared']){const f=fixture('vat');query(`UPDATE vat_periods SET status=${q(status)},declared_at=${status==='declared'?"now()":'NULL'},closing_amount=0 WHERE user_id=${q(f.u)};`);const out=safely(f.u,call('preview_correction_review',{p_target:f.target}));assert.equal(out.ok,false);assert.equal(out.code,'23514');pass('KAN124 '+status+' preserved')}
{
 const f=fixture('periodized');query(`INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},2027);`);assert.equal(safely(f.u,call('preview_correction_review',{p_target:f.target})).ok,false);pass('locked reversal year blocks complete package');
}
{
 const f=fixture();query(`UPDATE transactions SET source='vat_v2' WHERE id=${q(f.target.transactionId)};`);const b=census(f.u);assert.equal(safely(f.u,call('preview_correction_review',{p_target:f.target})).ok,false);const legacy=safely(f.u,call('create_correction_transaction_atomic',{p_original_tx_id:f.target.transactionId}));assert.equal(legacy.ok,false);assert.deepEqual(census(f.u),b);pass('preview and source trigger reject VAT V2 without writes');
}
{
 const f=fixture();const key=randomUUID(),legacy={p_key:key,p_action:'correction',p_target:f.target,p_legacy:true};const r=query('BEGIN;'+auth(f.u)+call('resolve_correction_year_attempt_kan153',legacy)+'COMMIT;')[0];assert.equal(r.outcome,'legacy_closed');const pl=preview(f.u,f.target);assert(confirm(f.u,request(f.target,pl)).success);pass('legacy fence and fresh reviewed reservation cooperate');
}
const rights=read(`SELECT jsonb_agg(jsonb_build_object('name',p.proname,'public',(SELECT bool_or(privilege_type='EXECUTE' AND grantee=0) FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner)))),'anon',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service',has_function_privilege('service_role',p.oid,'EXECUTE'))) FROM pg_proc p WHERE pronamespace='public'::regnamespace AND proname IN('guard_correction_review_facts_v1','correction_facts_v1','correction_review_plan_v1','correction_execute_v1','correction_review_attempt_v1','preview_correction_review','confirm_correction_review','resolve_correction_review');`)[0];for(const x of rights){assert(!x.public&&!x.anon);assert.equal(x.authenticated,/^(preview|confirm|resolve)_/.test(x.name));assert.equal(x.service,x.authenticated)}pass('effective public/anon/app/private function grants');
saveNew(dir+'/plans.json',plans);saveNew(dir+'/result.json',{status:'PASS',checks,rights,identity:m});console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}));
