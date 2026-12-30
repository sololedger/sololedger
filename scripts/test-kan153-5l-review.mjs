import assert from 'node:assert/strict'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {m,read,query,evidence,fixture,preview,reviewed,confirm,census,snapshotSql,auth,call,q,j,saveNew,randomUUID} from './kan153-5l-db.mjs'
import {bin,connection,env,parse,guardFor} from './kan153-5d-db.mjs'
const dir=evidence('review'),baseline=JSON.parse(fs.readFileSync(process.argv[2])),prep=JSON.parse(fs.readFileSync(process.argv[3])),checks=[]
const pass=(name,value)=>checks.push({name,value})
const attempt=(sql,u)=>{try{return {ok:true,values:query('BEGIN;'+auth(u)+sql+'COMMIT;')}}catch{return {ok:false}}}
const plans=[]
for(const c of baseline.cases){const f=c.input,before=census(f.u);let r;try{r=preview(f.p,f.u)}catch{assert.equal(c.output.r.success,false,c.input.name);continue}assert.deepEqual(census(f.u),before,'preview side effects');assert.equal(r.contract,'fixed-asset-review-v1');
 const p=reviewed(f.p,r),[result,s]=query('BEGIN;'+auth(f.u)+call('book_fixed_asset_acquisition_atomic',{p_payload:p})+snapshotSql(f.u)+'ROLLBACK;')
 assert(result.success,JSON.stringify(result));assert.deepEqual(s,c.output.s,c.input.name+':reviewed economic parity');assert.deepEqual(result.attempt_request,p)
 for(const journal of r.journals){const rows=s.journal.filter(x=>x.date===journal.date&&x.description===journal.rows[0].description||x.description==='Ingående moms på '+r.normalized.description);for(const row of journal.rows)assert(rows.some(x=>x.account_number===row.account_number&&x.debit===row.debit&&x.credit===row.credit&&x.description===row.description));assert.equal(journal.rows.reduce((n,x)=>n+Math.round(x.debit*100)-Math.round(x.credit*100),0),0)}
 assert.deepEqual(census(f.u),before);plans.push({name:f.type,plan:r})
}
saveNew(dir+'/plans.json',plans);pass('Read-only plans and exact reviewed journal/register/balance parity',plans.length)
const mutations=[
 ['profile',f=>`UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(f.u)};`],
 ['role',f=>`UPDATE company_payment_account_roles SET account_number='1940' WHERE user_id=${q(f.u)} AND role='business_payment_account';`],
 ['account-label',f=>`UPDATE accounts SET name='Ändrat namn' WHERE user_id=${q(f.u)};`],
 ['period',f=>`UPDATE vat_periods SET status='closed',closing_amount=0 WHERE user_id=${q(f.u)};`],
 ['year',f=>`INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},2026);`],
 ['member-retired',f=>`UPDATE fixed_assets SET status='retired',retired_at='2026-09-01' WHERE user_id=${q(f.u)};`],
 ['member-label',f=>`UPDATE fixed_assets SET name='Ändrad del' WHERE user_id=${q(f.u)};`],
 ['member-planned',f=>`UPDATE fixed_assets SET audit_snapshot=jsonb_set(jsonb_set(audit_snapshot,'{facts,plannedGroupBasisAmount}','60000'),'{rule,thresholdBasisDefinition}','"excluding_supplier_vat"') WHERE user_id=${q(f.u)};`],
 ['member-amount',f=>`UPDATE fixed_assets SET expensed_amount=9999 WHERE user_id=${q(f.u)};`],
]
for(const [name,mutate] of mutations){const f=fixture({group:true}),p=reviewed(f.p,preview(f.p,f.u));query(mutate(f));const before=census(f.u),r=confirm(p,f.u);assert.equal(r.success,false,name);assert(r.attempt_closed);assert.deepEqual(r.attempt_request,p);const after=census(f.u);assert.deepEqual({...after,closed:before.closed},before,name);assert.deepEqual(confirm(p,f.u),r,'closed key is durable');}
for(const change of [p=>p.expected_review.amounts.gross=0,p=>p.expected_review.group.prior_asset_ids=[],p=>p.expected_review.journals[0].rows[0].debit=0,p=>p.description='Annat underlag']){const f=fixture({group:true}),p=reviewed(f.p,preview(f.p,f.u));change(p);const r=confirm(p,f.u);assert.equal(r.success,false);assert(r.attempt_closed)}
pass('Changed facts, group conditions and manipulated plans reject without economics',mutations.length+4)
const f=fixture({group:true}),p=reviewed(f.p,preview(f.p,f.u)),ok=confirm(p,f.u),counts=census(f.u);assert(ok.success);assert(ok.reclassification_amount>0)
query(`UPDATE profiles SET default_deduction_entitlement='none' WHERE id=${q(f.u)};INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},2027);`)
const replay=confirm(p,f.u);assert(replay.idempotent_replay);assert.equal(replay.transaction_id,ok.transaction_id);assert.deepEqual(census(f.u),counts)
const closed=query('BEGIN;'+auth(f.u)+call('close_purchase_attempt_kan153',{p_kind:'asset',p_payload:p})+'COMMIT;')[0];assert.equal(closed.transaction_id,ok.transaction_id)
const stripped={...p};delete stripped.review_version;delete stripped.expected_review;assert.equal(attempt(call('book_fixed_asset_acquisition_atomic',{p_payload:stripped}),f.u).ok,false)
const other=fixture();assert.equal(confirm(p,other.u).success,false);assert.equal(census(other.u).tx,0)
const legacy=fixture(),lr=confirm(legacy.p,legacy.u);assert(lr.success);assert(confirm(legacy.p,legacy.u).idempotent_replay);assert.equal('review_contract'in lr,false)
pass('Exact receipt, replay after changed year/profile, close, isolation, legacy and no downgrade',{ok,replay,legacy:lr})
const fail=fixture({group:true}),fp=reviewed(fail.p,preview(fail.p,fail.u)),before=census(fail.u)
const [fr]=query(`BEGIN;CREATE FUNCTION pg_temp.fail_5l() RETURNS trigger LANGUAGE plpgsql AS $f$ BEGIN IF NEW.user_id=${q(fail.u)}::uuid AND NEW.description LIKE 'Omklassning%' THEN RAISE EXCEPTION 'synthetic second journal failure' USING ERRCODE='23514';END IF;RETURN NEW;END $f$;CREATE TRIGGER z_5l_fail BEFORE INSERT ON journal_entries FOR EACH ROW EXECUTE FUNCTION pg_temp.fail_5l();`+auth(fail.u)+call('book_fixed_asset_acquisition_atomic',{p_payload:fp})+`RESET ROLE;SELECT jsonb_build_object('tx',(SELECT count(*) FROM transactions WHERE user_id=${q(fail.u)}),'groups',(SELECT count(*) FROM fixed_asset_acquisition_groups WHERE user_id=${q(fail.u)}),'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(fail.u)}));ROLLBACK;`)
assert(fr.attempt_closed);assert.deepEqual(census(fail.u),before);pass('Second journal failure rolls back new purchase, group, membership, events, numbers and native receipt',fr)
const oldFunctions=JSON.parse(fs.readFileSync(prep.functionsBefore)),now=read("SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'acl',proacl::text) ORDER BY oid::regprocedure::text) FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f';")[0]
for(const old of oldFunctions){const n=now.find(x=>x.signature===old.signature);assert.equal(n.acl,old.acl);if(!['book_fixed_asset_acquisition_atomic(jsonb)','book_fixed_asset_acquisition_atomic_unchecked_kan54(jsonb)'].includes(old.signature))assert.equal(n.definition,old.definition,old.signature)}
for(const [sig,api] of [['fixed_asset_acquisition_plan_v1(jsonb)',false],['preview_fixed_asset_acquisition(jsonb)',true]]){const grants=read(`SELECT jsonb_build_object('anon',has_function_privilege('anon',oid,'EXECUTE'),'authenticated',has_function_privilege('authenticated',oid,'EXECUTE'),'service',has_function_privilege('service_role',oid,'EXECUTE'),'public',EXISTS(SELECT 1 FROM aclexplode(proacl) a WHERE grantee=0 AND privilege_type='EXECUTE'),'volatility',provolatile,'definer',prosecdef) FROM pg_proc WHERE oid=${q('public.'+sig)}::regprocedure;`)[0];assert.deepEqual(grants,{anon:false,authenticated:api,service:api,public:false,volatility:'s',definer:api})}
const deletion=query(`BEGIN;SELECT public.delete_user_data_atomic(${q(f.u)});SELECT jsonb_build_object('native',(SELECT count(*) FROM fixed_asset_acquisition_idempotency WHERE user_id=${q(f.u)}),'closed',(SELECT count(*) FROM standard_booking_idempotency WHERE user_id=${q(f.u)}),'assets',(SELECT count(*) FROM fixed_assets WHERE user_id=${q(f.u)}));ROLLBACK;`).at(-1);assert.deepEqual(deletion,{native:0,closed:0,assets:0});assert.deepEqual(census(f.u),counts)
pass('All old ACLs and unrelated definitions unchanged; private helper and deletion lifecycle',true)
const workers=[],guard=guardFor(m)
class Worker {
 async open(){this.child=spawn(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',m.database],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});this.seq=0;this.output='';this.err='';this.dead=false;this.child.stdout.on('data',b=>{this.output+=b;const p=this.pending;if(p&&this.output.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.output))}});this.child.stderr.on('data',b=>this.err+=b);this.child.stdin.on('error',()=>{});this.child.on('exit',()=>{this.dead=true;if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(Error(this.err))}});this.pid=(await this.run("SELECT jsonb_build_object('pid',pg_backend_pid());"))[0].pid;workers.push(this);return this}
 run(sql){assert(!this.pending);this.output='';const end='KAN153_5L_END_'+(++this.seq);return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.pending=null;this.child.kill();reject(Error('5L worker timeout'))},25000)};this.child.stdin.write(guard+sql+'\n\\echo '+end+'\n')})}
 async close(){if(!this.dead){await this.run('ROLLBACK;');const ended=new Promise(resolve=>this.child.once('exit',resolve));this.child.stdin.end('\\q\n');await ended}}
}
const races=[]
try {const one=await new Worker().open(),two=await new Worker().open();
 async function race(name,f,firstSql,secondSql,check){const first=(await one.run('BEGIN;'+auth(f.u)+firstSql))[0];let done=false;const pending=two.run('BEGIN;'+auth(f.u)+secondSql).then(r=>{done=true;return r[0]});let waiting=false;for(let i=0;i<60;i++){waiting=read(`SELECT jsonb_build_object('waiting',wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${two.pid} AND datname=${q(m.database)};`)[0]?.waiting===true;if(waiting)break;await new Promise(r=>setTimeout(r,25))};assert(waiting,name);assert.equal(done,false);await one.run('COMMIT;');const second=await pending;await two.run('COMMIT;');check(first,second);races.push({name,waitObserved:true,census:census(f.u)})}
 let f=fixture({group:true}),p=reviewed(f.p,preview(f.p,f.u));await race('same-key once including reclassification',f,call('book_fixed_asset_acquisition_atomic',{p_payload:p}),call('book_fixed_asset_acquisition_atomic',{p_payload:p}),(a,b)=>{assert(a.success);assert(b.idempotent_replay);assert.equal(a.transaction_id,b.transaction_id);assert.equal(census(f.u).tx,3)})
 for(const [name,mutate] of mutations.filter(([n])=>['profile','role','account-label','period','year','member-retired','member-label','member-planned'].includes(n))){f=fixture({group:true});p=reviewed(f.p,preview(f.p,f.u));let sql='RESET ROLE;';if(name==='year')sql+=`SELECT public.lock_accounting_year_boundary(${q(f.u)},true);`;sql+=mutate(f);await race(name+' before confirm',f,sql,call('book_fixed_asset_acquisition_atomic',{p_payload:p}),(_,b)=>{assert.equal(b.success,false);assert(b.attempt_closed);assert.equal(census(f.u).tx,1)})}
 f=fixture({group:true});p=reviewed(f.p,preview(f.p,f.u));await race('close wins late booking',f,call('close_purchase_attempt_kan153',{p_kind:'asset',p_payload:p}),call('book_fixed_asset_acquisition_atomic',{p_payload:p}),(a,b)=>{assert(a.attempt_closed);assert(b.attempt_closed);assert.equal(census(f.u).tx,1)})
 f=fixture({group:true});p=reviewed(f.p,preview(f.p,f.u));await race('different-key same group uses fresh state',f,call('book_fixed_asset_acquisition_atomic',{p_payload:p}),call('book_fixed_asset_acquisition_atomic',{p_payload:{...p,idempotency_key:randomUUID()}}),(a,b)=>{assert(a.success);assert.equal(b.success,false);assert(b.attempt_closed);assert.equal(census(f.u).tx,3)})
}finally{for(const w of workers)await w.close()}
saveNew(dir+'/races.json',races);pass('Actual concurrent lock waits and fresh context after wait',races.length)
const prior=JSON.parse(fs.readFileSync(prep.dataBefore));assert.deepEqual(read(prior.dataSql)[0],prior.hashes)
saveNew(dir+'/result.json',{status:'PASS',identity:m,checks,races,hosted:false,fullRegression:false,historicalPublicRowsUnchanged:true})
console.log(JSON.stringify({status:'PASS',result:dir+'/result.json'}))
