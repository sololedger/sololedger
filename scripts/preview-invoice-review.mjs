import assert from'node:assert/strict'
import fs from'node:fs'
import http from'node:http'
import{spawnSync}from'node:child_process'
import{m,read,query,evidence,fixture,payload,create,census,rpc,auth,call,q,j,saveNew,randomUUID,identitySql}from'./kan153-5n-db.mjs'
import{bin,connection,env,parse,guardFor}from'./kan153-5d-db.mjs'
import{buildInvoiceReviewPreview}from'./invoice-review-harness.mjs'
assert.equal(read("SELECT jsonb_build_object('fn',to_regprocedure('public.preview_customer_invoice_review(text,jsonb)'));")[0].fn,'preview_customer_invoice_review(text,jsonb)')
const repairing=process.env.SOLOLEDGER_KAN153_5N2_GO==='preview-scope-repair'
const dir=repairing?'coverage/kan153-5N2/preview-'+randomUUID():evidence('preview'),nonce=randomUUID(),owners=new Map(),events=[]
fs.mkdirSync(dir,{recursive:true})
function cohort(scenario='empty'){
 assert(['empty','receivable'].includes(scenario));const owner=fixture()
 if(scenario==='receivable'){const i=create(owner,payload(owner,{invoice_number:'BOKSLUT-2025',invoice_date:'2025-12-01',service_date:'2025-12-01',due_date:'2025-12-31'}));assert(i.success);assert(rpc(owner,'book_customer_invoice_year_end_receivable_atomic',{p_invoice_id:i.invoice_id,p_fiscal_year:2025,p_idempotency_key:randomUUID()}).success)}
 const config={owner,scenario};owners.set(owner,config);return config
}
let initial
if(repairing){
 const prior='coverage/kan153-5N/preview-0d7bddeb-f82c-4931-8d32-bbe7e731e062',identity=JSON.parse(fs.readFileSync(prior+'/identity.json')),oldEvents=JSON.parse(fs.readFileSync(prior+'/events.json'))
 assert.equal(identity.database,m.database);assert.equal(identity.oid,m.oid);assert.equal(identity.initialOwner,'45c18dfe-a1a4-4d8b-88d0-3edec17fe5bd')
 for(const owner of new Set([identity.initialOwner,...oldEvents.map(e=>e.owner).filter(Boolean)])){
  const found=read(`SELECT jsonb_build_object('synthetic',company_name='KAN153 5N synthetic only','receivable',EXISTS(SELECT 1 FROM customer_invoices WHERE user_id=${q(owner)} AND invoice_number='BOKSLUT-2025')) FROM profiles WHERE id=${q(owner)};`)[0];assert.equal(found?.synthetic,true)
  owners.set(owner,{owner,scenario:found.receivable?'receivable':'empty'})
 }
 initial=owners.get(identity.initialOwner)
}else initial=cohort()
const{html,csp,entry}=await buildInvoiceReviewPreview(nonce)
fs.writeFileSync(dir+'/index.html',html,{flag:'wx'});fs.writeFileSync(dir+'/entry.tsx',entry,{flag:'wx'})
saveNew(dir+'/identity.json',{...read(identitySql)[0],url:'http://127.0.0.1:3177/',initialOwner:initial.owner,real:'Product invoice panel, review, attempts, service and isolated SQL',simulated:'Auth, surrounding shell and attachment metadata only; no file bytes',adminActivation:false})
function sqlRpc(owner,name,args,readonly=false){const statement=call(name,args).replace(/^SELECT /,"SELECT jsonb_build_object('value',").replace(/;$/,');');const r=spawnSync(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-d',m.database],{env,input:guardFor(m)+(readonly?'BEGIN READ ONLY;':'BEGIN;')+auth(owner)+statement+'COMMIT;',encoding:'utf8',windowsHide:true,timeout:25000,maxBuffer:5e6});if(r.status===0)return{data:parse(r.stdout)[0].value,error:null};return{data:null,error:{message:r.stderr.split(/\r?\n/)[0].replace(/^(FEL|ERROR):\s+[A-Z0-9]{5}:\s*/,''),code:r.stderr.match(/(?:FEL|ERROR):\s+([A-Z0-9]{5}):/)?.[1]??'LOCAL'}}}
const server=http.createServer(async(req,res)=>{res.setHeader('Cache-Control','no-store');const url=new URL(req.url,'http://127.0.0.1:3177');const respond=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
 try{
 if(req.headers.host!=='127.0.0.1:3177'){respond(403,{error:'Loopback host required'});return}
 if(req.method==='GET'&&url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':csp});res.end(html);return}
 if(req.method==='POST'&&(req.headers.origin!=='http://127.0.0.1:3177'||req.headers['x-sololedger-preview']!==nonce)){respond(403,{error:'Local preview origin/nonce required'});return}
 let data={};if(req.method==='POST'){let body='';for await(const chunk of req){body+=chunk;if(body.length>300000)throw Error('Preview request too large')}data=JSON.parse(body||'{}')}
 if(req.method==='POST'&&url.pathname==='/api/cohort'){respond(200,cohort(data.scenario));return}
 if(req.method==='GET'&&url.pathname==='/api/session'){const owner=url.searchParams.get('cohort')??initial.owner;if(!owners.has(owner)){respond(403,{error:'Unknown cohort'});return}respond(200,owners.get(owner));return}
 const owner=data.owner??url.searchParams.get('owner');if(!owners.has(owner)){respond(403,{error:'Unknown synthetic cohort'});return}
 if(req.method==='GET'&&url.pathname==='/api/proof'){respond(200,census(owner));return}
 if(req.method==='GET'&&url.pathname==='/api/state'){respond(200,read(`SELECT jsonb_build_object('transactions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',t.id,'description',t.description,'date',t.date,'ver_nr',(SELECT min(ver_nr) FROM journal_entries WHERE transaction_id=t.id AND user_id=${q(owner)}),'rows',(SELECT jsonb_agg(to_jsonb(e) ORDER BY account_number) FROM journal_entries e WHERE e.transaction_id=t.id AND e.user_id=${q(owner)})) ORDER BY date,description),'[]') FROM transactions t WHERE t.user_id=${q(owner)}));`)[0]);return}
 if(req.method==='POST'&&url.pathname==='/api/upload'){assert.equal(typeof data.path,'string');assert(data.path.startsWith(owner+'/'));query(`INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES('attachments',${q(data.path)},${q(owner)},'{"synthetic":true}');`);events.push({kind:'synthetic-upload',owner,path:data.path});respond(200,{ok:true});return}
 if(req.method==='POST'&&url.pathname==='/api/change-profile'){query(`UPDATE profiles SET vat_period_type=CASE WHEN vat_period_type='year' THEN 'quarter' ELSE 'year' END WHERE id=${q(owner)};`);respond(200,{ok:true});return}
 if(req.method==='POST'&&url.pathname==='/api/table'){
 assert(['customer_invoices','customer_invoice_bookings','accounting_attachment_history'].includes(data.table));assert.equal(data.filters.user_id,owner);assert(Array.isArray(data.range)&&data.range.every(Number.isInteger));const[a,b]=data.range;assert(a>=0&&b>=a&&b-a<1000)
 let filter='';for(const[k,v]of Object.entries(data.filters)){if(k==='user_id')continue;if(k==='lte_invoice_date'){assert.equal(v,'2026-12-31');filter+=` AND invoice_date<=${q(v)}`}
 else if(k==='in_invoice_id'){assert.equal(data.table,'customer_invoice_bookings');assert(Array.isArray(v)&&v.every(x=>/^[\da-f-]{36}$/.test(x)));filter+=` AND invoice_id IN(${v.map(q).join(',')})`}
 else if(k==='customer_invoice_id'){assert.equal(data.table,'accounting_attachment_history');filter+=` AND customer_invoice_id=${q(v)}`}
 else throw Error('Unsupported table filter')}
 const result=read('BEGIN READ ONLY;'+auth(owner)+`SELECT jsonb_build_object('data',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]') FROM(SELECT * FROM public.${data.table} WHERE user_id=${q(owner)} ${filter} ORDER BY id OFFSET ${a} LIMIT ${b-a+1})x),'count',NULL,'error',NULL);COMMIT;`)[0];respond(200,result);return}
 if(req.method==='POST'&&url.pathname==='/api/rpc'){
assert.equal(data.token,'Bearer synthetic-local:'+owner)
if(data.name==='book_customer_invoice_year_end_receivable_atomic'){
 // Read only: recover the one closed 5N.2 attempt. Never dispatch this economic RPC.
 assert(repairing);assert.equal(owner,'45c18dfe-a1a4-4d8b-88d0-3edec17fe5bd');assert.deepEqual(data.args,{p_invoice_id:'6e6437ce-287d-4418-a75f-97265d72d5b9',p_fiscal_year:2026,p_idempotency_key:'84a15b34-1c28-45b4-9e3d-196e9a8fd0b8'})
 const request={action:data.name,...data.args},before=census(owner),receipt=read(`SELECT result||jsonb_build_object('idempotent_replay',true) FROM standard_booking_idempotency WHERE user_id=${q(owner)} AND idempotency_key=${q(data.args.p_idempotency_key)} AND booking_kind='customer_invoice' AND request_payload=${j(request)} AND result->>'success'='false' AND result->>'attempt_closed'='true' AND result->>'resolution'='kan153-5n2-preview-out-of-scope';`)[0]
 assert(receipt);assert.deepEqual(census(owner),before);events.push({kind:'closed-out-of-scope-receipt-read',owner,args:data.args,before,after:before});fs.writeFileSync(dir+'/events.json',JSON.stringify(events,null,2));respond(200,{data:receipt,error:null});return
}
assert(['preview_customer_invoice_review','confirm_customer_invoice_review','get_kan153_attempt_protocol'].includes(data.name))
 const before=census(owner),result=sqlRpc(owner,data.name,data.args??{},data.name!=='confirm_customer_invoice_review'),after=census(owner);if(data.name==='preview_customer_invoice_review')assert.deepEqual(before,after);events.push({kind:data.name,owner,args:data.args,before,after,result});fs.writeFileSync(dir+'/events.json',JSON.stringify(events,null,2));respond(200,result);return}
 respond(404,{error:'Outside invoice review scope'})
 }catch(e){events.push({kind:'harness-error',message:e.message});fs.writeFileSync(dir+'/events.json',JSON.stringify(events,null,2));respond(400,{data:null,error:{message:e.message}})}
})
server.listen(3177,'127.0.0.1',()=>console.log(JSON.stringify({status:'READY',url:'http://127.0.0.1:3177/',evidence:dir,database:m.database,oid:m.oid})))
