import assert from 'node:assert/strict'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {cohort,guard,migration,snap,request} from './test-kan162-db.mjs'
import {bin,connection,env,parse,q,auth,call} from './kan153-5d-db.mjs'
import {read} from '../docs/reviews/KAN-157/local.mjs'
const database='sololedger_kan153_9c_20261229_0c4b6c76',a=cohort('locks'),before=snap(),results=[],workers=[]
class Worker{
 async open(){this.child=spawn(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',database],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});workers.push(this);this.seq=0;this.err='';this.child.stdout.on('data',d=>{this.out+=d;const p=this.pending;if(p&&this.out.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.out))}});this.child.stderr.on('data',d=>this.err+=d);this.child.on('exit',()=>{this.dead=true;if(this.pending){this.pending.reject(Error(this.err));this.pending=null}});this.pid=(await this.run(guard+'SELECT jsonb_build_array(pg_backend_pid());'))[0][0];return this}
 run(sql){assert(!this.pending);this.out='';const end='KAN162_END_'+ ++this.seq;return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.child.kill();reject(Error('KAN162 worker timeout '+this.err))},20000)};this.child.stdin.write(sql+'\n\\echo '+end+'\n')})}
 async close(){if(!this.dead){await this.run('ROLLBACK;');const ended=new Promise(r=>this.child.once('exit',r));this.child.stdin.end('\\q\n');await ended}}
}
try{
 const hold=await new Worker().open(),book=await new Worker().open()
 const key=request(a).idempotency_key
 for(const [name,lock] of [
  ['payment September VAT month',`PERFORM public.lock_vat_months('${a.u}',ARRAY['2026-09-15'::date]);`],
  ['owner/idempotency key',`PERFORM pg_advisory_xact_lock(hashtextextended('standard_booking:${a.u}:${key}',0));`],
  ['accounting year boundary',`PERFORM public.lock_accounting_year_boundary('${a.u}',true);`],
  ['profile row',`PERFORM 1 FROM profiles WHERE id='${a.u}' FOR UPDATE;`]
 ]){
  await hold.run('BEGIN;'+auth(a.u)+'RESET ROLE;DO $hold$ BEGIN '+lock+' END $hold$;')
  let done=false;const pending=book.run('BEGIN;'+guard+migration+auth(a.u)+call('book_periodized_transaction_atomic',{p_payload:{...request(a),idempotency_key:key}})).then(r=>{done=true;return r})
  let waiting=false
  for(let i=0;i<80;i++){waiting=read(`SELECT jsonb_build_array(wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${book.pid} AND datname=${q(database)};`)[0]?.[0]===true;if(waiting)break;await new Promise(r=>setTimeout(r,25))}
  assert(waiting,name);assert.equal(done,false);await hold.run('ROLLBACK;');const [result]=await pending;assert.equal(result.success,true,JSON.stringify(result));await book.run('ROLLBACK;');results.push({name,waitObserved:true,successAfterRelease:true})
 }
 // Holding another owner's September lock must not affect this booking.
 await hold.run('BEGIN;'+auth('00000000-0000-4000-8000-000000000162')+"RESET ROLE;SELECT public.lock_vat_months('00000000-0000-4000-8000-000000000162',ARRAY['2026-09-15'::date]);")
 const [r]=await book.run('BEGIN;'+guard+migration+auth(a.u)+call('book_periodized_transaction_atomic',{p_payload:request(a)}));assert.equal(r.success,true);await book.run('ROLLBACK;');await hold.run('ROLLBACK;');results.push({differentOwner:'unblocked'})
}finally{for(const w of workers)await w.close()}
assert.deepEqual(snap(),before)
fs.writeFileSync('docs/reviews/KAN-162/locks.json',JSON.stringify({results,restored:true,scope:'candidate booking waits on actual owner/key/year/profile and payment-month locks; blocker holds lock without data commit, not full hosted concurrent-action parity'},null,2)+'\n')
console.log(JSON.stringify({lockGroups:results.length,restored:true}))
