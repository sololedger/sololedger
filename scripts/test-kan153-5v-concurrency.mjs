import assert from'node:assert/strict';import{spawn}from'node:child_process';
import{m,read,query,evidence,fixture,fixtureText,source,preview,request,census,auth,call,q,saveNew}from'./kan153-5v-db.mjs';import{bin,connection,env,parse,guardFor}from'./kan153-5d-db.mjs';
const dir=evidence('concurrency'),workers=[],guard=guardFor(m),races=[];
class Worker{
 async open(){this.child=spawn(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',m.database],{env,windowsHide:true,stdio:['pipe','pipe','pipe']});this.seq=0;this.output='';this.err='';this.dead=false;this.child.stdout.on('data',b=>{this.output+=b;const p=this.pending;if(p&&this.output.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.output))}});this.child.stderr.on('data',b=>this.err+=b);this.child.stdin.on('error',()=>{});this.child.on('exit',()=>{this.dead=true;if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(Error(this.err))}});this.pid=(await this.run("SELECT jsonb_build_object('pid',pg_backend_pid());"))[0].pid;workers.push(this);return this}
 run(sql){assert(!this.pending);this.output='';const end='KAN153_5V_END_'+(++this.seq);return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.pending=null;this.child.kill();reject(Error('5V worker timeout'))},25000)};this.child.stdin.write(guard+sql+'\n\\echo '+end+'\n')})}
 async close(){if(!this.dead){await this.run('ROLLBACK;');const ended=new Promise(resolve=>this.child.once('exit',resolve));this.child.stdin.end('\\q\n');await ended}}
}
try { const one=await new Worker().open(),two=await new Worker().open();
const wait=async()=>{for(let i=0;i<60;i++){if(read(`SELECT jsonb_build_object('waiting',wait_event_type='Lock') FROM pg_stat_activity WHERE pid=${two.pid};`)[0]?.waiting)return true;await new Promise(r=>setTimeout(r,25))}return false};
for(const kind of['same-key','other-key','native-undo','ne-insert','year-insert','journal-update','journal-insert','original-insert','period-insert','batch-update']){
 const f=kind==='ne-insert'?await fixtureText(source().replace('#TRANS 5420 {} 100','#TRANS 3010 {} -100').replace('#TRANS 1930 {} -100','#TRANS 1930 {} 100').replace('#KONTO 5420 "Programvaror"','#KONTO 3010 "Försäljning"')):await fixture(),pl=preview(f.u,f.batch),req=request(f.batch,pl),u=q(f.u),tx=q(pl.bookings.find(b=>!b.opening_balance).original.id);
 const changes={
 'year-insert':`INSERT INTO closed_years(user_id,year) VALUES(${u},2026);`,
 'journal-update':`UPDATE journal_entries SET description='Samtidigt ändrad rad' WHERE user_id=${u};`,
 'journal-insert':`INSERT INTO journal_entries(transaction_id,user_id,date,ver_nr,account_number,debit,credit) VALUES(${tx},${u},'2025-12-31',1,'1930',0,0);`,
 'original-insert':`INSERT INTO transactions(user_id,date,description,amount,source,booked,import_batch_id) VALUES(${u},'2026-03-01','Nytillkommet original',0,'sie_import',true,${q(f.batch)});`,
 'ne-insert':`INSERT INTO ne_sales_classifications(journal_entry_id,user_id,transaction_id,ne_row,basis,evidence,decided_by) SELECT id,user_id,transaction_id,'R1','reviewed_legacy','{}',user_id FROM journal_entries WHERE user_id=${u} AND account_number='3010';`,
 'period-insert':`INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${u},'2026-01-01','2026-12-31','year','open','sololedger');`,
 'batch-update':`UPDATE import_batches SET filename='Ändrad samtidig fil' WHERE id=${q(f.batch)};`
 };
 const first=kind==='native-undo'?call('undo_sie_import_atomic',{p_import_batch_id:f.batch}):kind==='same-key'||kind==='other-key'?call('confirm_sie_undo_review',kind==='same-key'?req:request(f.batch,pl)):'RESET ROLE;'+changes[kind];
 await one.run('BEGIN;'+auth(f.u)+first);const pending=two.run('BEGIN;'+auth(f.u)+call('confirm_sie_undo_review',req));assert(await wait(),kind);await one.run('COMMIT;');const result=(await pending)[0];await two.run('COMMIT;');if(kind==='same-key'){assert(result.success&&result.idempotent_replay)}else{assert.equal(result.success,false);assert.equal(result.outcome,'rejected')}races.push({kind,waitObserved:true});console.log('PASS wait '+kind);
 // Reverse order: already compared/frozen package forbids even new binding
 // rows. The trigger does not wait behind later row/month locks.
 if(changes[kind]){const fresh=await fixtureText(f.text),p=preview(fresh.u,fresh.batch);await one.run('BEGIN;'+auth(fresh.u)+call('confirm_sie_undo_review',request(fresh.batch,p)));
 const mutation=changes[kind].replaceAll(f.u,fresh.u).replaceAll(f.batch,fresh.batch).replaceAll(pl.bookings.find(b=>!b.opening_balance).original.id,p.bookings.find(b=>!b.opening_balance).original.id);
 const out=(await two.run(`BEGIN;SET LOCAL lock_timeout='300ms';CREATE OR REPLACE FUNCTION pg_temp.try_mutate_5v() RETURNS jsonb LANGUAGE plpgsql AS $f$ BEGIN ${mutation}RETURN jsonb_build_object('ok',true);EXCEPTION WHEN OTHERS THEN RETURN jsonb_build_object('ok',false,'code',SQLSTATE);END $f$;SELECT pg_temp.try_mutate_5v();`))[0];assert.equal(out.ok,false,kind);assert(['40001','55P03'].includes(out.code),kind);await two.run('COMMIT;');await one.run('COMMIT;');races.push({kind,reverseOrder:'writer prevented until correction commits',code:out.code});console.log('PASS protected '+kind);}
}
} finally {for(const w of workers)await w.close()}
saveNew(dir+'/result.json',{status:'PASS',races,identity:m});console.log(JSON.stringify({status:'PASS',races:races.length,result:dir+'/result.json'}));
