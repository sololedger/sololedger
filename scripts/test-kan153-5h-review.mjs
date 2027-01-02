// Historical pre-KAN162 parity against a known wrong-date baseline.
// Not current accounting acceptance: use test-kan162-db/safety/yearlock/locks.mjs.
// The retained 31 December assertion documents the old defect, never the new oracle.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {m,read,query,evidence,fixture,q,j,auth,call,preview,reviewed,confirm,census,snapshotSql,canonical,withoutAttempt,randomUUID,saveNew} from './kan153-5h-db.mjs'
import {spawn,spawnSync} from 'node:child_process'
import {bin,connection,env,guardFor,parse} from './kan153-5d-db.mjs'
const dir=evidence('review'),checks=[],workers=[],guard=guardFor(m)
const baselineFile='coverage/kan153-5H/reference-5a661c6f-c747-446e-ba33-6c5ff2883771/baseline.json',baseline=JSON.parse(fs.readFileSync(baselineFile,'utf8'))
const pass=(name,data)=>{checks.push({name,data,status:'PASS'});console.log('PASS '+name)}
const attempt=(sql,u,ro=false)=>{const r=spawnSync(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-d',m.database],{env,input:guard+(ro?'BEGIN READ ONLY;':'BEGIN;')+auth(u)+sql+'ROLLBACK;',encoding:'utf8',windowsHide:true,timeout:25000});return r.status===0?{ok:true,values:parse(r.stdout)}:{ok:false,code:r.stderr.match(/(?:FEL|ERROR):\s+([A-Z0-9]{5}):/)?.[1],message:r.stderr.split(/\r?\n/)[0]}}
const tables=read("SELECT jsonb_agg(quote_ident(tablename) ORDER BY tablename) FROM pg_tables WHERE schemaname='public';")[0]
const fingerprint=`SELECT jsonb_build_object('rows',(SELECT jsonb_object_agg(name,hash) FROM (${tables.map(t=>`SELECT ${q(t)} name,md5(coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text)::text FROM public.${t} x),'')) hash`).join(' UNION ALL ')}) d),'sequences',(SELECT jsonb_agg(jsonb_build_array(schemaname,sequencename,last_value) ORDER BY schemaname,sequencename) FROM pg_sequences WHERE schemaname='public'),'auth',(SELECT count(*) FROM auth.users),'objects',(SELECT count(*) FROM storage.objects));`
const before=read(fingerprint)[0],plans=[]
for(const {input:c} of baseline.cases){const r=attempt(call('preview_periodized_booking',{p_payload:withoutAttempt(c.p)}),c.u,true);const ready=c.expected.success||c.o.attachment==='missing';assert.equal(r.ok,ready,c.name+JSON.stringify(r));if(ready){const plan=r.values[0];assert.equal(plan.contract,'periodized-review-v1');assert.deepEqual(plan.input,withoutAttempt(c.p));assert.equal(plan.bookings[0].date,'2026-12-31');assert.equal(plan.bookings[1].date,c.p.future_date);plans.push({c,plan})}else assert.equal(r.code,c.expected.code,c.name)}
assert.deepEqual(read(fingerprint)[0],before);saveNew(dir+'/readonly.json',{cases:40,plans});pass('40 READ ONLY previews; all rows, physical sequences, Auth and Storage unchanged',plans.length)
const economic=[]
for(const {c,plan} of plans){const p=reviewed(c.p,plan);const [r,s]=query('BEGIN;'+auth(c.u)+call('book_periodized_transaction_atomic',{p_payload:p})+snapshotSql(c.u)+'ROLLBACK;');assert.equal(r.success,c.expected.success,c.name);assert.deepEqual(canonical(s,s),baseline.cases.find(x=>x.input.name===c.name).output.s,c.name+':reviewed economic parity');if(r.success){for(const [i,t] of s.transactions.entries()){const actual=s.journal.filter(x=>x.transaction_id===t.id).map(({account_number,debit,credit,description,date,user_id})=>({account_number,debit,credit,description,date,user_id})).sort((a,b)=>a.account_number.localeCompare(b.account_number));assert.deepEqual(actual,[...plan.bookings[i].journal_rows].sort((a,b)=>a.account_number.localeCompare(b.account_number)),c.name+':server journal')}}else{assert.equal(r.attempt_closed,true);assert.equal(r.review_contract,'periodized-review-v1')}economic.push({name:c.name,result:r,snapshot:canonical(s,s)})}
saveNew(dir+'/economic.json',economic);pass('Every ready reviewed plan equals original journal, years, VAT/NE basis, attachment history and numbers',economic.length)
const mutations=[
 ['cost-account',f=>`UPDATE accounts SET debit_account='6110' WHERE user_id=${q(f.u)};`],
 ['payment-account',f=>`UPDATE accounts SET credit_account='2018' WHERE user_id=${q(f.u)};`],
 ['category-name',f=>`UPDATE accounts SET name='Ändrad kategori' WHERE user_id=${q(f.u)};`],
 ['hidden',f=>`UPDATE accounts SET hidden_from_new_booking=true WHERE user_id=${q(f.u)};`],
 ['deduction',f=>`UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(f.u)};`],
 ['profile-same-economics',f=>`UPDATE profiles SET vat_number='SE123456789001' WHERE id=${q(f.u)};`],
 ['VAT-closed',f=>`UPDATE vat_periods SET status='closed',closing_amount=0 WHERE user_id=${q(f.u)};`],
 ['VAT-declared',f=>`UPDATE vat_periods SET status='declared',closing_amount=0,declared_at=now() WHERE user_id=${q(f.u)};`],
 ['VAT-overlap',f=>`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${q(f.u)},'2026-10-01','2026-12-31','quarter','open','sololedger');`],
 ...[2026,2027,2028].map(y=>['year-'+y,f=>`INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},${y});`])]
const stale=[]
for(const [name,mutate] of mutations){const f=fixture(),p=reviewed(f.p,preview(f.p,f.u));query(mutate(f));const r=confirm(p,f.u);assert.equal(r.success,false,name);assert.equal(r.attempt_closed,true);assert.equal(r.attempt_key,p.idempotency_key);assert.deepEqual(r.attempt_request,withoutKey(p));assert.deepEqual(census(f.u),{transactions:0,journal:0,history:0,sequence:null,receipts:1});const replay=confirm(p,f.u);assert.equal(replay.idempotent_replay,true);assert.equal(replay.attempt_closed,true);stale.push({name,r})}
function withoutKey(p){const {idempotency_key,...r}=p;return r}
for(const [name,change] of [['amount',p=>p.amount=2500],['future-date',p=>p.future_date='2028-01-01'],['original-date',p=>p.date='2026-09-16'],['journal',p=>p.expected_review.bookings[1].journal_rows[0].credit=0],['missing-plan',p=>delete p.expected_review],['unknown-version',p=>p.review_version=2]]){const f=fixture(),p=reviewed(f.p,preview(f.p,f.u));change(p);const r=confirm(p,f.u);assert.equal(r.success,false,name);assert.equal(r.attempt_closed,true);assert.equal(census(f.u).transactions,0);stale.push({name,r})}
saveNew(dir+'/stale.json',stale);pass('18 changed/malformed reviews close exactly one bound attempt and cannot post on replay',stale.length)
const f=fixture({attachment:'valid'}),p=reviewed(f.p,preview(f.p,f.u)),ok=confirm(p,f.u);assert.equal(ok.success,true);const a=census(f.u);assert.deepEqual(a,{transactions:2,journal:5,history:2,sequence:2,receipts:1});query(`UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(f.u)};INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},2027);`);const replay=confirm(p,f.u);assert.equal(replay.idempotent_replay,true);assert.equal(replay.transaction_id,ok.transaction_id);assert.equal(replay.reversal_transaction_id,ok.reversal_transaction_id);assert.deepEqual(census(f.u),a)
const other=fixture();assert.equal(attempt(call('book_periodized_transaction_atomic',{p_payload:p}),other.u).ok,true);assert.equal(census(other.u).transactions,0)
assert.equal(attempt(call('book_periodized_transaction_atomic',{p_payload:{...p,description:'changed'}}),f.u).ok,false)
const legacy=fixture(),lr=confirm(legacy.p,legacy.u);assert.equal(lr.success,true);assert.equal(confirm(legacy.p,legacy.u).idempotent_replay,true);assert.equal('review_contract' in lr,false)
pass('Lost-result recovery replays both IDs after changed locks/profile; owner isolation and legacy contract retained',{receipt:ok,replay,legacy:lr})
// Failure after the first complete booking must roll back BOTH numbers/journals/history.
const fail=fixture({attachment:'valid'}),fp=reviewed(fail.p,preview(fail.p,fail.u));
const [fr,fsnap]=query(`BEGIN;CREATE FUNCTION pg_temp.fail_second_5h() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.user_id=${q(fail.u)}::uuid AND NEW.date='2027-01-01'::date THEN RAISE EXCEPTION 'synthetic second booking failure' USING ERRCODE='23514';END IF;RETURN NEW;END $f$;CREATE TRIGGER z_5h_fail_second BEFORE INSERT ON journal_entries FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_second_5h();`+auth(fail.u)+call('book_periodized_transaction_atomic',{p_payload:fp})+snapshotSql(fail.u)+'ROLLBACK;');assert.equal(fr.success,false);assert.equal(fr.attempt_closed,true);assert.equal(fsnap.transactions.length,0);assert.equal(fsnap.journal.length,0);assert.equal(fsnap.history.length,0);assert.equal(fsnap.sequence,null);assert.equal(census(fail.u).receipts,0);pass('Injected second-booking failure rolls back both bookings, numbers and two attachment histories',{fr,fsnap})
// Preserve all previous helpers, grants and data domains; only one old RPC changes.
const prep=JSON.parse(fs.readFileSync('coverage/kan153-5H/prepare-e8d705e6-2fff-46d1-a004-c237718ebd01/preparation.json','utf8')),oldFunctions=JSON.parse(fs.readFileSync(prep.functionsBefore,'utf8'))
const now=read("SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'acl',proacl::text) ORDER BY oid::regprocedure::text) FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f';")[0]
for(const old of oldFunctions){const n=now.find(x=>x.signature===old.signature);assert.equal(n.acl,old.acl);if(old.signature!=='book_periodized_transaction_atomic(jsonb)')assert.equal(n.definition,old.definition,old.signature)}
for(const [sig,publicApi] of [['periodized_booking_plan_v1(jsonb,jsonb)',false],['preview_periodized_booking(jsonb)',true]]){const grants=read(`SELECT jsonb_build_object('anon',has_function_privilege('anon',oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',oid,'EXECUTE'),'service',has_function_privilege('service_role',oid,'EXECUTE'),'public',EXISTS(SELECT 1 FROM aclexplode(proacl) a WHERE grantee=0 AND privilege_type='EXECUTE'),'volatility',provolatile,'definer',prosecdef) FROM pg_proc WHERE oid=${q('public.'+sig)}::regprocedure;`)[0];assert.deepEqual(grants,{anon:false,authenticated:publicApi,service:publicApi,public:false,volatility:publicApi?'s':'i',definer:publicApi})}
assert.equal(attempt(call('periodized_booking_plan_v1',{p_payload:f.p,p_context:{user_id:f.u}}),f.u).code,'42501')
assert.equal(attempt(call('book_periodized_transaction_atomic',{p_payload:legacy.p}),legacy.u,true).values[0].idempotent_replay,true)
assert.equal(read("SELECT jsonb_build_object('p',get_standard_booking_protocol(),'admin',to_regclass('public.admin_deletion_settings'));")[0].p,1)
pass('Only one existing RPC changed; previous function ACL/definitions preserved; helpers private; no new table',now.length-oldFunctions.length)

class Worker {
 async open() {
  this.child=spawn(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',m.database],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});this.seq=0;this.output='';this.err='';this.dead=false
  this.child.stdout.on('data',b=>{this.output+=b.toString();const p=this.pending;if(p&&this.output.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.output))}})
  this.child.stderr.on('data',b=>this.err+=b);this.child.stdin.on('error',()=>{});this.child.on('exit',()=>{this.dead=true;if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(Error(this.err))}})
  this.pid=(await this.run("SELECT jsonb_build_object('pid',pg_backend_pid());"))[0].pid;workers.push(this);return this
 }
 run(sql){assert(!this.pending);this.output='';const end='KAN153_5H_END_'+(++this.seq);return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.pending=null;this.child.kill();reject(Error('5H worker timeout'))},25000)};this.child.stdin.write(guard+sql+'\n\\echo '+end+'\n')})}
 async close(){if(!this.dead){await this.run('ROLLBACK;');const ended=new Promise(resolve=>this.child.once('exit',resolve));this.child.stdin.end('\\q\n');await ended}}
}

const races=[];
try{const one=await new Worker().open(),two=await new Worker().open();
async function race(name,f,firstSql,secondSql,check){const first=(await one.run('BEGIN;'+auth(f.u)+firstSql))[0];let done=false;const pending=two.run('BEGIN;'+auth(f.u)+secondSql).then(r=>{done=true;return r[0]});let waiting=false;for(let i=0;i<80;i++){waiting=read(`SELECT jsonb_build_object('waiting',wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${two.pid} AND datname=${q(m.database)};`)[0]?.waiting===true;if(waiting)break;await new Promise(r=>setTimeout(r,25))};assert(waiting,name);assert.equal(done,false);await one.run('COMMIT;');const second=await pending;await two.run('COMMIT;');check(first,second);races.push({name,waitObserved:true,census:census(f.u)})}
let f=fixture(),p=reviewed(f.p,preview(f.p,f.u));
await race('same key creates two transactions once',f,call('book_periodized_transaction_atomic',{p_payload:p}),call('book_periodized_transaction_atomic',{p_payload:p}),(a,b)=>{assert(a.success);assert(b.idempotent_replay);assert.equal(a.reversal_transaction_id,b.reversal_transaction_id);assert.equal(census(f.u).transactions,2)});
for(const [name,mutate]of mutations.filter(([n])=>['deduction','cost-account','VAT-closed','year-2026','year-2027'].includes(n))){f=fixture();p=reviewed(f.p,preview(f.p,f.u));let sql='RESET ROLE;';if(name.startsWith('year'))sql+=`SELECT public.lock_accounting_year_boundary(${q(f.u)},true);`;sql+=mutate(f);await race(name+' wins before confirmation',f,sql,call('book_periodized_transaction_atomic',{p_payload:p}),(_,b)=>{assert.equal(b.success,false);assert(b.attempt_closed);assert.equal(census(f.u).transactions,0)})}
f=fixture();p=reviewed(f.p,preview(f.p,f.u));await race('confirmation holds profile until both bookings commit',f,call('book_periodized_transaction_atomic',{p_payload:p}),`RESET ROLE;UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(f.u)};`,a=>{assert(a.success);assert.equal(census(f.u).transactions,2)});
f=fixture({noPeriod:true});p=reviewed(f.p,preview(f.p,f.u));await race('profile-locked period insertion wins',f,`RESET ROLE;SELECT id FROM profiles WHERE id=${q(f.u)} FOR UPDATE;INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${q(f.u)},'2026-01-01','2026-12-31','year','open','sololedger');`,call('book_periodized_transaction_atomic',{p_payload:p}),(_,b)=>{assert.equal(b.success,false);assert.equal(census(f.u).transactions,0)});
f=fixture();p=reviewed(f.p,preview(f.p,f.u));query(`UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(f.u)};`);await race('terminal rejection blocks delayed duplicate',f,call('book_periodized_transaction_atomic',{p_payload:p}),call('book_periodized_transaction_atomic',{p_payload:p}),(a,b)=>{assert.equal(a.success,false);assert(b.idempotent_replay);assert(b.attempt_closed);assert.equal(census(f.u).receipts,1)});
pass('Nine real lock-wait races: paired replay, profile/category/period/year locks and terminal rejection',races)
}finally{for(const w of workers)if(!w.dead)await w.close()}


saveNew(dir+'/result.json',{status:'PASS',identity:m,checks,baseline:baselineFile,adminActivation:false,hosted:false})
console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
