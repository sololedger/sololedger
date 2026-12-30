import assert from'node:assert/strict';
import{m,read,query,evidence,fixture,fixtureText,source,preview,request,confirm,census,auth,call,q,j,randomUUID,saveNew,rpc}from'./kan153-5v-db.mjs';
const dir=evidence('review'),checks=[],plans=[];const pass=n=>{checks.push(n);console.log('PASS '+n)};
const safely=(u,sql)=>query(`BEGIN;CREATE FUNCTION pg_temp.try_5v() RETURNS jsonb LANGUAGE plpgsql AS $f$ DECLARE r jsonb;BEGIN ${sql.replace(/;$/,' INTO r;')}RETURN jsonb_build_object('ok',true,'data',r);EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code',SQLSTATE,'message',SQLERRM);END $f$;${auth(u)}SELECT pg_temp.try_5v();ROLLBACK;`)[0];
for(const scenario of['no-ib','balanced','bridge','debit-bridge','existing-2019','future','legacy','mixed']){
 const f=await fixture(scenario==='future'?'bridge':scenario,scenario==='future'?2028:2026);
 if(scenario==='legacy')query(`UPDATE transactions SET source='sie_import',description='Öppningsbalans' WHERE user_id=${q(f.u)} AND source='sie_opening_balance';`);
 if(scenario==='mixed')query(`UPDATE journal_entries SET date='2026-03-10',description='Syntetiskt särskilt raddatum' WHERE user_id=${q(f.u)} AND account_number='5420';`);
 const before=census(f.u),pl=preview(f.u,f.batch);assert.deepEqual(census(f.u),before);assert.equal(pl.bookings.length,scenario==='no-ib'?1:2);assert.equal(pl.bookings.filter(b=>b.opening_balance).length,scenario==='no-ib'?0:1);
 const req=request(f.batch,pl),r=confirm(f.u,req);assert(r.success);assert.equal(r.package.length,pl.bookings.length);
 for(const b of pl.bookings){const p=r.package.find(x=>x.corrects_ver_nr===b.original_ver),actual=read(`SELECT jsonb_agg(jsonb_build_object('account_number',account_number,'debit',debit,'credit',credit,'description',description) ORDER BY account_number,description,debit,credit) FROM journal_entries WHERE user_id=${q(f.u)} AND transaction_id=${q(p.transaction_id)};`)[0];assert.deepEqual(actual,b.rows.map(({original_row_id,...x})=>x).sort((a,b)=>a.account_number.localeCompare(b.account_number)||a.description.localeCompare(b.description)||a.debit-b.debit||a.credit-b.credit));assert.equal(p.date,b.date);assert.equal(b.date,scenario==='future'?b.original.date:read("SELECT jsonb_build_object('date',current_date);")[0].date)}
 const after=census(f.u);assert.equal(after.tx,before.tx+pl.bookings.length);assert.equal(after.sequence,before.sequence+pl.bookings.length);assert(confirm(f.u,req).idempotent_replay);assert.deepEqual(census(f.u),after);assert(rpc(f.u,'resolve_sie_undo_review',req).idempotent_replay);plans.push({scenario,owner:f.u,plan:pl,receipt:r});pass(scenario+': readonly, full package, dates, mirror rows, replay/resolve');
}
for(const change of['journal-description','journal-amount','journal-insert','original-description','original-date','period-insert','year-lock','original-ver','batch-filename','batch-count','new-original','ne-insert']){
 const text=change==='ne-insert'?source().replace('#TRANS 5420 {} 100','#TRANS 3010 {} -100').replace('#TRANS 1930 {} -100','#TRANS 1930 {} 100').replace('#KONTO 5420 "Programvaror"','#KONTO 3010 "Försäljning"'):source();
 const f=await fixtureText(text),pl=preview(f.u,f.batch),u=q(f.u),tx=q(pl.bookings.find(b=>!b.opening_balance).original.id),batch=q(f.batch);
 const mutations={
 'journal-description':`UPDATE journal_entries SET description='Ändrad' WHERE user_id=${u};`,
 'journal-amount':`UPDATE journal_entries SET debit=debit+1,credit=credit+1 WHERE user_id=${u};`,
 'journal-insert':`INSERT INTO journal_entries(transaction_id,user_id,date,ver_nr,account_number,debit,credit) SELECT transaction_id,user_id,date,ver_nr,'1930',0,0 FROM journal_entries WHERE transaction_id=${tx} LIMIT 1;`,
 'original-description':`UPDATE transactions SET description='Ändrat original' WHERE id=${tx};`,
 'original-date':`UPDATE transactions SET date='2026-03-01' WHERE id=${tx};`,
 'period-insert':`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${u},'2026-01-01','2026-12-31','year','open','sololedger');`,
 'year-lock':`INSERT INTO closed_years(user_id,year) VALUES(${u},2026);`,
 'original-ver':`UPDATE journal_entries SET ver_nr=9 WHERE transaction_id=${tx};`,
 'batch-filename':`UPDATE import_batches SET filename='Ändrad fil.se' WHERE id=${batch};`,
 'batch-count':`UPDATE import_batches SET imported_count=imported_count+1 WHERE id=${batch};`,
 'new-original':`INSERT INTO transactions(user_id,date,description,amount,booked,source,import_batch_id) VALUES(${u},'2026-03-01','Nytillkommet original',0,true,'sie_import',${batch});`,
 'ne-insert':`INSERT INTO ne_sales_classifications(journal_entry_id,user_id,transaction_id,ne_row,basis,evidence,decided_by) SELECT id,user_id,transaction_id,'R1','reviewed_legacy','{}',user_id FROM journal_entries WHERE user_id=${u} AND account_number='3010';`
 };query('BEGIN;SET LOCAL request.jwt.claim.sub='+u+';'+mutations[change]+'COMMIT;');const before=census(f.u),req=request(f.batch,pl),r=confirm(f.u,req);assert.equal(r.success,false,change);assert.equal(r.outcome,'rejected');assert.equal(r.attempt_closed,true);assert.equal(census(f.u).tx,before.tx);assert.equal(census(f.u).sequence,before.sequence);assert(confirm(f.u,req).idempotent_replay);pass('changed binding: '+change);
}
{
 const f=await fixture(),pl=preview(f.u,f.batch),req=request(f.batch,pl);assert.equal(rpc(f.u,'resolve_sie_undo_review',req).outcome,'rejected');const b=census(f.u);assert.equal(confirm(f.u,req).outcome,'rejected');assert.deepEqual(census(f.u),b);pass('resolve first; delayed confirm cannot write');
 assert.equal(safely(f.u,call('confirm_sie_undo_review',{...req,p_expected_review:{...pl,version:99}})).code,'23505');pass('same key changed request rejected');
 const other=await fixture();assert.equal(confirm(other.u,request(f.batch,pl)).success,false);pass('foreign owner denied');
}
{
 const f=await fixture(),pl=preview(f.u,f.batch),before=census(f.u),last=pl.bookings.at(-1).original_ver;
 const out=query(`BEGIN;CREATE FUNCTION pg_temp.fail_5v() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.is_correction AND NEW.corrects_ver_nr=${last} THEN RAISE EXCEPTION 'Syntetiskt sent fel' USING ERRCODE='23514';END IF;RETURN NEW;END $f$;CREATE TRIGGER z_5v_fail BEFORE INSERT ON transactions FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_5v();${auth(f.u)}${call('confirm_sie_undo_review',request(f.batch,pl))}RESET ROLE;SELECT jsonb_build_object('tx',(SELECT count(*) FROM transactions WHERE user_id=${q(f.u)}),'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(f.u)}),'status',(SELECT status FROM import_batches WHERE id=${q(f.batch)}));ROLLBACK;`);assert.equal(out[0].success,false);assert.deepEqual(out[1],{tx:before.tx,sequence:before.sequence,status:'completed'});assert.deepEqual(census(f.u),before);pass('last correction failure rolls back whole package, batch, numbers');
}
{
 const f=await fixture(),pl=preview(f.u,f.batch);assert(rpc(f.u,'undo_sie_import_atomic',{p_import_batch_id:f.batch}).success);const before=census(f.u),r=confirm(f.u,request(f.batch,pl));assert.equal(r.outcome,'rejected');assert.equal(census(f.u).tx,before.tx);pass('native undone cannot be attributed to new key');
}
for(const status of['historical','closed','declared','open']){
 const text=source('no-ib').replace('#TRANS 5420 {} 100','#TRANS 5420 {} 80\n#TRANS 2641 {} 20').replace('#KONTO 5420 "Programvaror"','#KONTO 5420 "Programvaror"\n#KONTO 2641 "Ingående moms"');const f=await fixtureText(text);
 query(`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source,declared_at,closing_amount) VALUES(${q(f.u)},'2026-01-01','2026-12-31','year',${q(status==='historical'?'open':status)},${q(status==='historical'?'imported_history':'sololedger')},${status==='declared'?"now()":'NULL'},${status==='closed'||status==='declared'?'0':'NULL'});`);
 const out=safely(f.u,call('preview_sie_undo_review',{p_import_batch_id:f.batch}));assert.equal(out.ok,status==='open',JSON.stringify({status,out}));if(out.ok)assert(confirm(f.u,request(f.batch,out.data)).success);pass('KAN71 VAT period '+status);
}
const rights=read(`SELECT jsonb_agg(jsonb_build_object('name',p.proname,'public',(SELECT bool_or(privilege_type='EXECUTE' AND grantee=0) FROM aclexplode(coalesce(p.proacl,acldefault('f',p.proowner)))),'anon',has_function_privilege('anon',p.oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE'),'service',has_function_privilege('service_role',p.oid,'EXECUTE'))) FROM pg_proc p WHERE pronamespace='public'::regnamespace AND (proname LIKE 'sie_undo_%_v1' OR proname IN('preview_sie_undo_review','confirm_sie_undo_review','resolve_sie_undo_review'));`)[0];assert.equal(rights.length,8);for(const x of rights){assert(!x.public&&!x.anon);assert.equal(x.authenticated,/^(preview|confirm|resolve)_/.test(x.name));assert.equal(x.service,x.authenticated)}pass('effective public/anon/app/private grants');
saveNew(dir+'/plans.json',plans);saveNew(dir+'/result.json',{status:'PASS',checks,rights,identity:m});console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}));
