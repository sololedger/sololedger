// New 9C2 cohort only; Admin stays false. Combined-chain tests, not full regression.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {spawn} from 'node:child_process'
import {randomUUID} from 'node:crypto'
import {build} from 'esbuild'
import {read,query,save,functionSql,schemaSql,guard,env,database,oid,auth,q,j} from './kan153-9c2-db.mjs'
import {parse,connection,bin} from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_9C2_GO,'scoped-lf-and-chain')
const prep=JSON.parse(fs.readFileSync('docs/reviews/KAN-153-9C2/preparation.json','utf8')),resume=process.argv[2]==='--resume',dir=resume?process.argv[3]:prep.dir+'/integration-'+randomUUID()
assert(dir.startsWith(prep.dir+'/integration-'))
if(!resume)fs.mkdirSync(dir,{recursive:true})
const identity=resume?JSON.parse(fs.readFileSync(dir+'/identity.json','utf8')):{database,oid,owner:randomUUID(),other:randomUUID(),actor:randomUUID(),syntheticOnly:true}
assert.equal(identity.database,database);assert.equal(identity.oid,oid)
const latest=resume?Math.max(...fs.readdirSync(dir).filter(p=>/^progress-\d+\.json$/.test(p)).map(p=>Number(p.match(/\d+/)[0]))):0
const {owner,other,actor}=identity,checks=resume?JSON.parse(fs.readFileSync(dir+'/progress-'+latest+'.json','utf8')):[]
if(!resume){assert.equal(read("SELECT jsonb_build_object('n',count(*)) FROM auth.users;")[0].n,0,'Preserve earlier cohorts; this first integration starts from empty user data');save(dir+'/identity.json',identity)}
const functionsBefore=read(functionSql)[0],schemaBefore=read(schemaSql)[0]
const call=(name,args)=>'SELECT public.'+name+'('+Object.values(args).map(v=>typeof v==='object'?j(v):q(v)).join(',')+');'
const rpc=(u,name,args,ro=false)=>(ro?read:query)((ro?'':'BEGIN;')+auth(u)+call(name,args)+(ro?'RESET ROLE;':'COMMIT;'))[0]
const admin=(name,args)=>query('BEGIN;SET LOCAL ROLE service_role;'+call(name,args)+'COMMIT;')[0]
const mark=(label,evidence)=>{checks.push({label,status:'PASS',evidence});save(dir+'/progress-'+checks.length+'.json',checks)}
let booked,paid,paymentRequest,action='record_customer_invoice_payment_atomic',request
if(!resume){
for(const [id,role]of [[owner,'user'],[other,'user'],[actor,'admin']])query(`BEGIN;INSERT INTO auth.users(id,email) VALUES(${q(id)},${q('9c2-'+id+'@example.invalid')});UPDATE public.profiles SET role=${q(role)},company_name='9C2 synthetic only',vat_status='registered',domestic_sales_vat_treatment='taxable',default_deduction_entitlement='full',vat_period_type='year',vat_management_from='2025-01-01' WHERE id=${q(id)};COMMIT;`)
query(`BEGIN;INSERT INTO accounts(id,user_id,name,debit_account,credit_account,default_vat_rate) VALUES('9c2-expense',${q(owner)},'Syntetisk kontorskostnad','6110','1930',25);INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${q(owner)},'2026-01-01','2026-12-31','year','open','sololedger');INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('attachments',${q(owner+'/synthetic.pdf')},${q(owner)},'{"synthetic":true}');COMMIT;`)
const input={date:'2026-03-10',description:'9C2 combined-chain expense',amount:125,type:'9c2-expense',vat_rate:25,input_vat_deduction_entitlement:'full',file_url:null}
const plan=rpc(owner,'preview_ordinary_booking',{p_payload:input},true)
request={...input,idempotency_key:randomUUID(),review_version:1,expected_review:plan}
const app='kan153-9c2-'+randomUUID(),workers=[]
class Worker{
 async open(){this.child=spawn(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',database],{env:{...env,PGAPPNAME:app},windowsHide:true,stdio:['pipe','pipe','pipe']});this.seq=0;this.output='';this.error='';this.child.stdout.on('data',b=>{this.output+=b;const p=this.pending;if(p&&this.output.split(/\r?\n/).includes(p.end)){this.pending=null;clearTimeout(p.timer);p.resolve(parse(this.output))}});this.child.stderr.on('data',b=>this.error+=b);this.child.stdin.on('error',()=>{});this.child.on('exit',()=>{if(this.pending){const p=this.pending;this.pending=null;clearTimeout(p.timer);p.reject(Error(this.error))}});workers.push(this);this.pid=(await this.run("SELECT jsonb_build_object('pid',pg_backend_pid());"))[0].pid;return this}
 run(sql){assert(!this.pending);this.output='';const end='END_9C2_'+(++this.seq);return new Promise((resolve,reject)=>{this.pending={end,resolve,reject,timer:setTimeout(()=>{this.pending=null;reject(Error('9C2 worker timeout '+this.error))},20000)};this.child.stdin.write(guard+sql+'\n\\echo '+end+'\n')})}
 async close(){if(this.child.exitCode===null){if(!this.pending)await this.run('ROLLBACK;');this.child.stdin.end('\\q\n')}}
}
try{
 const hold=await new Worker().open(),book=await new Worker().open()
 const preview=(await hold.run('BEGIN;SET LOCAL ROLE service_role;'+call('admin_delete_preview_v1',{actor,owner})+'RESET ROLE;'))[0]
 assert.equal(Object.keys(preview.counts).length,33)
 const pending=book.run('BEGIN;'+auth(owner)+call('book_transaction_atomic',{request})+'RESET ROLE;COMMIT;')
 let waiting=false
 for(let i=0;i<20;i++){const r=read(`SELECT jsonb_build_object('waiting',wait_event_type='Lock' AND EXISTS(SELECT 1 FROM pg_locks WHERE pid=${book.pid} AND locktype='advisory' AND NOT granted)) FROM pg_stat_activity WHERE pid=${book.pid} AND datname=${q(database)} AND application_name=${q(app)};`)[0];if(r?.waiting){waiting=true;break}await new Promise(r=>setTimeout(r,25))}
 assert(waiting,'New combined Admin/booking chain must show real advisory lock contention')
 await hold.run('COMMIT;');booked=(await pending)[0]
 assert.equal(booked.success,true)
 mark('Admin preview and reviewed booking serialize on shared accounting boundary',{pids:[hold.pid,book.pid],waitObserved:waiting,operation:preview.operationId})
}finally{for(const w of workers)await w.close()}
const replay=rpc(owner,'book_transaction_atomic',{request});assert.equal(replay.transaction_id,booked.transaction_id);assert.equal(replay.idempotent_replay,true)
assert.equal(read(`SELECT jsonb_build_object('n',count(*)) FROM journal_entries WHERE user_id=${q(owner)};`)[0].n,3)
mark('Exact ordinary receipt replay creates no second journal',booked)
const invoiceInput={p_payload:{invoice_number:'9C2-'+randomUUID().slice(0,8),customer_name:'Syntetisk kund',customer_country:'SE',currency:'SEK',invoice_date:'2026-03-01',service_date:'2026-03-01',due_date:'2026-03-31',gross_amount:1250,vat_treatment:'taxable',vat_rate:25,attachment_url:owner+'/synthetic.pdf'}}
const preview=(action,args)=>rpc(owner,'preview_customer_invoice_review',{action,args},true)
const reviewed=(action,args,p,key=randomUUID())=>action==='create_customer_invoice_atomic'?{p_payload:{...args.p_payload,idempotency_key:key,review_version:1,expected_review:p}}:{...args,p_idempotency_key:key,p_review_version:1,p_expected_review:p}
const confirm=(action,args)=>rpc(owner,'confirm_customer_invoice_review',{action,args})
const created=confirm('create_customer_invoice_atomic',reviewed('create_customer_invoice_atomic',invoiceInput,preview('create_customer_invoice_atomic',invoiceInput)));assert.equal(created.success,true)
assert.equal(read(`SELECT jsonb_build_object('n',count(*)) FROM journal_entries WHERE user_id=${q(owner)};`)[0].n,3)
const args={p_invoice_id:created.invoice_id,p_payment_date:'2026-03-12'};paymentRequest=reviewed(action,args,preview(action,args))
paid=confirm(action,paymentRequest);assert.equal(paid.success,true)
assert.equal(confirm(action,paymentRequest).transaction_id,paid.transaction_id)
assert.equal(read(`SELECT jsonb_build_object('n',count(*)) FROM journal_entries WHERE user_id=${q(owner)};`)[0].n,6)
mark('LF-aligned invoice registration/payment and lost-response replay retain exact receipt without duplicate booking',{created,paid})
assert.throws(()=>rpc(other,'preview_customer_invoice_review',{action,args},true),/fakturan|faktura|saknas|tillhör/i)
assert.equal(read(`SELECT jsonb_build_object('n',count(*)) FROM journal_entries WHERE user_id=${q(other)};`)[0].n,0)
mark('Other owner cannot preview invoice or obtain its journal')
}else{
 assert(checks.length>=4&&checks.length<=8);assert(checks.every(c=>c.status==='PASS'))
 const stored=read(`SELECT jsonb_agg(jsonb_build_object('key',idempotency_key,'request',request_payload,'result',result,'kind',booking_kind)) FROM standard_booking_idempotency WHERE user_id=${q(owner)};`)[0]
 assert.equal(stored.length,3);const ordinary=stored.find(r=>r.kind==='ordinary'),payment=stored.find(r=>r.result.transaction_id===checks[2].evidence.paid.transaction_id)
 assert(ordinary&&payment);request={...ordinary.request,idempotency_key:ordinary.key};booked=ordinary.result;paid=payment.result;const{action:storedAction,...args}=payment.request;assert.equal(storedAction,action);paymentRequest=args
}
const confirm=(action,args)=>rpc(owner,'confirm_customer_invoice_review',{action,args})
const input={date:'2026-03-10',description:'9C2 combined-chain expense',amount:125,type:'9c2-expense',vat_rate:25,input_vat_deduction_entitlement:'full',file_url:null}
if(checks.length<5){
async function pure(entry){const b=await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'esm'});return import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))}
const [{aggregateVatReport},{calculateNeReport},{parseNeSalesSummary},{calculateDashboard}]=await Promise.all([pure('src/lib/vatReportAggregation.ts'),pure('src/lib/neCalculation.ts'),pure('src/lib/neSalesClassification.ts'),pure('src/lib/calculations.ts')])
const facts=read(auth(owner)+`SELECT jsonb_build_object('transactions',(SELECT jsonb_agg(jsonb_build_object('id',id,'date',date,'amount',amount,'type',type,'source',source,'inReportPeriod',true)) FROM transactions WHERE user_id=${q(owner)}),'journal',(SELECT jsonb_agg(jsonb_build_object('transactionId',transaction_id,'accountNumber',account_number,'debit',debit,'credit',credit,'date',date,'inReportPeriod',true)) FROM journal_entries WHERE user_id=${q(owner)}),'annual',(SELECT jsonb_object_agg(account_number,balance) FROM get_period_account_balances('2026-01-01','2026-12-31')),'cumulative',(SELECT jsonb_object_agg(account_number,balance) FROM get_cumulative_account_balances('2026-12-31')),'neSummary',get_ne_sales_summary(2026));RESET ROLE;`)[0]
const vat=aggregateVatReport({transactions:facts.transactions,journalRows:facts.journal,vatV2Snapshots:[]}),ne=calculateNeReport({annualBalances:facts.annual,cumulativeBalances:facts.cumulative,balanceSheetBalances:Object.fromEntries(Object.entries(facts.cumulative).filter(([a])=>/^[12]/.test(a))),neSalesClassification:parseNeSalesSummary(facts.neSummary)}),dashboard=calculateDashboard(facts.annual,30,{utgaendeMoms:250,ingaendeMoms:25,momsNetto:225,manualReviewRequired:vat.errors.length>0,manualReviewMessage:null})
assert.equal(vat.status,'ready');assert.equal(vat.report.fields['10'],250);assert.equal(vat.report.fields['48'],25);assert.equal(ne.R1,1000);assert.equal(ne.R5,0);assert.equal(ne.R6,100);assert.equal(dashboard.intakter,1000);assert.equal(dashboard.bankSaldo,1125)
mark('Combined journal/VAT/NE/dashboard values remain correct',{facts,vat,ne,dashboard})
}
if(checks.length<6){
const overview=admin('admin_delete_preview_v1',{actor,owner});assert.equal(Object.keys(overview.counts).length,33);assert.equal(overview.counts.standard_booking_idempotency,3)
const denied=admin('admin_delete_claim_v1',{actor,operation:overview.operationId,owner,revision:overview.revision,executor:randomUUID()});assert.equal(denied.execute,false);assert.equal(denied.code,'ADMIN_DELETE_DISABLED')
assert.throws(()=>rpc(owner,'delete_user_data_atomic',{owner}),/rättighet saknas för funktion delete_user_data_atomic|permission denied for function delete_user_data_atomic/)
assert.throws(()=>query('BEGIN;'+call('delete_user_data_atomic',{owner})+'ROLLBACK;'),/ADMIN_DELETE_PROTOCOL_REQUIRED/)
mark('Admin counts include all new receipts; disabled claim and legacy deletion remain denied',{overview,denied})
}
if(checks.length<7){
const locks=read(`SELECT coalesce(jsonb_agg(year),'[]'::jsonb) FROM closed_years WHERE user_id=${q(owner)};`)[0]
if(locks.length===0)query(`BEGIN;INSERT INTO closed_years(user_id,year) VALUES(${q(owner)},2026);COMMIT;`)
else assert.deepEqual(locks,[2026],'Only this cohort\'s saved year-lock step may be resumed')
assert.throws(()=>rpc(owner,'preview_ordinary_booking',{input},true),/låst/i)
assert.equal(confirm(action,paymentRequest).transaction_id,paid.transaction_id)
assert.equal(rpc(owner,'book_transaction_atomic',{request}).transaction_id,booked.transaction_id)
mark('Year lock blocks new work while exact stored successful attempts remain replayable')
}
assert.deepEqual(read(functionSql)[0],functionsBefore);assert.deepEqual(read(schemaSql)[0],schemaBefore)
const old=JSON.parse(fs.readFileSync('coverage/kan153-8C/prepare-39c865d9-c325-49da-a38a-209fae587c4f/functions-before.json','utf8')),current=functionsBefore,comparison=[]
for(const f of old){const now=current.find(x=>x.signature===f.signature);assert(now);const acl=now.catalog.proacl?'{'+now.catalog.proacl.join(',')+'}':null;if(!['delete_user_data_atomic(uuid)','retire_fixed_asset_atomic(uuid,date,text)'].includes(f.signature)){assert.equal(now.definition.replaceAll('\r',''),f.definition.replaceAll('\r',''),f.signature+' approved pre-8C economic definition');assert.equal(acl,f.acl)}comparison.push({signature:f.signature,rawDefinitionEqual:now.definition===f.definition,equalWithoutCr:now.definition.replaceAll('\r','')===f.definition.replaceAll('\r',''),aclEqual:acl===f.acl})}
save(dir+'/approved-definition-comparison.json',comparison)
if(checks.length<8)mark('Approved economic functions reused across complete chain; only scoped Admin/status changes and recorded CR representations differ',{functionsCompared:old.length,exactMatches:comparison.filter(c=>c.rawDefinitionEqual).length})
save(dir+'/result.json',{status:'PASS',database,oid,checks,adminEnabled:false,allSchemasAndFunctionAttributesUnchangedByTests:true,cohortPreserved:true,fullProjectRegression:false,externalServices:false})
console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
