import assert from 'node:assert/strict'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {loadSieTestApi} from './sie-export-test-fixtures.mjs'
import {bin,connection,env,parse,q} from './kan153-5d-db.mjs'
import {guard,migration,fixture,book,read,snapshot} from './kan163-db.mjs'
const database='sololedger_kan153_9c_20261229_0c4b6c76',before=snapshot(),workers=[],results=[]
const api=await loadSieTestApi(),p=await api.buildSieImportPayload(api.parseSieFile('#ORGNR 5561234567\n#RAR 0 20260101 20261231\n#VER A 1 20261215 "Sale"\n{\n#TRANS 1930 {} 125\n#TRANS 3010 {} -100\n#TRANS 2611 {} -25\n}\n',{strictImport:true}),'synthetic.se')
class Worker{
 async open(){this.child=spawn(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',database],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});workers.push(this);this.seq=0;this.err='';this.child.stdout.on('data',d=>{this.out+=d;const p=this.pending;if(p&&this.out.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.out))}});this.child.stderr.on('data',d=>this.err+=d);this.child.on('exit',()=>{this.dead=true;if(this.pending){this.pending.reject(Error(this.err));this.pending=null}});this.pid=(await this.run(guard+'SELECT jsonb_build_array(pg_backend_pid());'))[0][0];return this}
 run(sql){assert(!this.pending);this.out='';const end='KAN163_END_'+ ++this.seq;return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.child.kill();reject(Error('KAN163 worker timeout '+this.err))},20000)};this.child.stdin.write(sql+'\n\\echo '+end+'\n')})}
 async close(){if(!this.dead){await this.run('ROLLBACK;');const ended=new Promise(r=>this.child.once('exit',r));this.child.stdin.end('\\q\n');await ended}}
}
try{
 const hold=await new Worker().open(),post=await new Worker().open()
 for(const name of ['SIE owner serialization','accounting year boundary','VAT December']){
  const a=fixture(),key=name==='SIE owner serialization'?`pg_advisory_xact_lock(hashtextextended('sie-import:${a.u}',0))`:name==='accounting year boundary'?`public.lock_accounting_year_boundary('${a.u}',true)`:`public.lock_vat_months('${a.u}',ARRAY['2026-12-15'::date])`
  await hold.run(`BEGIN;SET LOCAL request.jwt.claim.sub='${a.u}';SELECT `+key+';')
  let done=false;const pending=post.run('BEGIN;'+guard+migration+a.seed+book(a.u,p)).then(r=>{done=true;return r})
  let waiting=false
  for(let i=0;i<80;i++){waiting=read(`SELECT jsonb_build_array(wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${post.pid} AND datname=${q(database)};`)[0]?.[0]===true;if(waiting)break;await new Promise(r=>setTimeout(r,25))}
  assert(waiting,name);assert.equal(done,false);await hold.run('ROLLBACK;');const r=await pending;assert.equal(r.at(-1).success,true);await post.run('ROLLBACK;');results.push({name,waitObserved:true,successAfterRelease:true})
 }
 const a=fixture(),other=fixture();await hold.run(`BEGIN;SELECT pg_advisory_xact_lock(hashtextextended('sie-import:${other.u}',0));`)
 const r=await post.run('BEGIN;'+guard+migration+a.seed+book(a.u,p));assert.equal(r.at(-1).success,true);await post.run('ROLLBACK;');await hold.run('ROLLBACK;');results.push({name:'other owner SIE lock',unblocked:true})
}finally{for(const w of workers)await w.close()}
assert.deepEqual(snapshot(),before)
fs.writeFileSync('docs/reviews/KAN-163/locks.json',JSON.stringify({status:'PASS',results,rollbackUnchanged:true,scope:'Real candidate RPC waits on native serialization/VAT/year locks and continues after release. Both sessions ROLLBACK; no committed two-import race, hosted Auth/HTTP or throughput claim.'},null,2)+'\n')
console.log('PASS '+results.length+' lock groups')
