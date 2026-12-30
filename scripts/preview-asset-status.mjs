import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import {createHash} from 'node:crypto'
import {m,read,query,evidence,fixture,rpc,q,auth,call,saveNew,randomUUID,identitySql} from './kan153-8c-db.mjs'
import {bin,connection,env,parse,guardFor} from './kan153-5d-db.mjs'
import {spawnSync} from 'node:child_process'
import {buildAssetStatusPreview} from './asset-status-harness.mjs'
const port=3200,dir=evidence('preview'),nonce=randomUUID(),owners=new Map(),events=[]
assert(read("SELECT jsonb_build_object('fn',to_regprocedure('public.reactivate_fixed_asset_atomic(jsonb)'));")[0].fn)
function cohort(scenario='ordinary'){
 assert(['ordinary','retired','blocked'].includes(scenario));const f=fixture();
 if(scenario!=='ordinary')rpc(f.u,'retire_fixed_asset_atomic',{p_asset_id:f.purchases[0].result.asset_id,p_retirement_date:'2026-12-31',p_reason:'Felaktig markering – praktiskt prov'})
 if(scenario==='blocked')query(`INSERT INTO closed_years(user_id,year) VALUES(${q(f.u)},2026);`)
 const config={owner:f.u,scenario,roles:[{role:'business_payment_account',accountNumber:'1930'},{role:'owner_private_payment',accountNumber:'2018'}],profile:{id:f.u,subscription_type:'paid',subscription_end:'2099-12-31',vat_status:'registered',domestic_sales_vat_treatment:'taxable',default_deduction_entitlement:'full',vat_period_type:'year',vat_management_from:'2025-01-01'}}
 owners.set(f.u,config);return config
}
const initial=cohort(),{html,csp,entry}=await buildAssetStatusPreview(nonce)
fs.writeFileSync(dir+'/index.html',html,{flag:'wx'});fs.writeFileSync(dir+'/entry.tsx',entry,{flag:'wx'})
const hashes={};function capture(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=d+'/'+e.name;if(e.isDirectory())capture(p);else if(e.isFile()){hashes[p]=createHash('sha256').update(fs.readFileSync(p)).digest('hex');const out=dir+'/source/'+p;fs.mkdirSync(out.slice(0,out.lastIndexOf('/')),{recursive:true});fs.copyFileSync(p,out)}}}capture('src');saveNew(dir+'/source-hashes.json',hashes)
saveNew(dir+'/identity.json',{...read(identitySql)[0],url:'http://127.0.0.1:'+port+'/',initialOwner:initial.owner,htmlSha256:createHash('sha256').update(html).digest('hex'),real:'Product panel, status component/confirmation/storage/profile and actual isolated SQL',simulated:'Auth, SDK transport and shell; other write flows unavailable',adminActivation:false})
function sqlRpc(owner,name,args,readonly){const statement=call(name,args).replace(/^SELECT /,"SELECT jsonb_build_object('value',").replace(/;$/,');');const r=spawnSync(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-d',m.database],{env,input:guardFor(m)+(readonly?'BEGIN READ ONLY;':'BEGIN;')+auth(owner)+statement+'COMMIT;',encoding:'utf8',windowsHide:true,timeout:25000,maxBuffer:10e6});if(r.status===0)return{data:parse(r.stdout)[0].value,error:null};return{data:null,error:{message:r.stderr.split(/\r?\n/)[0],code:r.stderr.match(/(?:FEL|ERROR):\s+([A-Z0-9]{5}):/)?.[1]??'LOCAL'}}}
const writes=['reactivate_fixed_asset_atomic','retire_fixed_asset_checked'],reads=['get_fixed_asset_status_context','get_fixed_asset_status_receipt','get_kan153_attempt_protocol','get_tax_rule_parameters_for_year','get_fixed_asset_depreciation_preview']
const server=http.createServer(async(req,res)=>{
 res.setHeader('Cache-Control','no-store');const url=new URL(req.url,'http://127.0.0.1:'+port),respond=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
 try{
  if(req.headers.host!=='127.0.0.1:'+port){respond(403,{error:'Loopback host required'});return}
  if(req.method==='GET'&&url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':csp});res.end(html);return}
  if(req.method==='POST'&&(req.headers.origin!=='http://127.0.0.1:'+port||req.headers['x-sololedger-preview']!==nonce)){respond(403,{error:'Origin/nonce required'});return}
  let data={};if(req.method==='POST'){let body='';for await(const chunk of req){body+=chunk;if(body.length>2000000)throw Error('Request too large')}data=JSON.parse(body||'{}')}
  if(req.method==='POST'&&url.pathname==='/api/cohort'){respond(200,cohort(data.scenario));return}
  if(req.method==='GET'&&url.pathname==='/api/session'){const owner=url.searchParams.get('cohort')??initial.owner;assert(owners.has(owner));respond(200,owners.get(owner));return}
  const owner=data.owner??url.searchParams.get('owner');assert(owners.has(owner),'Unknown synthetic owner')
  if(req.method==='GET'&&url.pathname==='/api/state'){respond(200,read(`SELECT jsonb_build_object('transactions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',t.id,'description',t.description,'date',t.date,'amount',t.amount,'ver_nr',(SELECT min(ver_nr) FROM journal_entries WHERE transaction_id=t.id AND user_id=${q(owner)})) ORDER BY date,description),'[]') FROM transactions t WHERE t.user_id=${q(owner)}));`)[0]);return}
  if(req.method==='GET'&&url.pathname==='/api/proof'){respond(200,read(`SELECT jsonb_build_object('transactions',(SELECT count(*) FROM transactions WHERE user_id=${q(owner)}),'journal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(owner)}),'events',(SELECT jsonb_agg(to_jsonb(x) ORDER BY created_at,id) FROM fixed_asset_events x WHERE user_id=${q(owner)}),'assets',(SELECT jsonb_agg(to_jsonb(x)) FROM fixed_assets x WHERE user_id=${q(owner)}));`)[0]);return}
  if(req.method==='POST'&&url.pathname==='/api/table'){
   assert(['fixed_assets','fixed_asset_depreciation_runs'].includes(data.table));assert.equal(data.filters.user_id,owner);assert(Number.isInteger(data.filters.lte_fiscal_year));assert(Array.isArray(data.range)&&data.range.every(Number.isInteger));const[a,b]=data.range;assert(a>=0&&b>=a&&b-a<1000)
   const result=read('BEGIN READ ONLY;'+auth(owner)+`SELECT jsonb_build_object('data',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]') FROM (SELECT * FROM public.${data.table} WHERE user_id=${q(owner)} AND fiscal_year<=${data.filters.lte_fiscal_year} ORDER BY id OFFSET ${a} LIMIT ${b-a+1}) x),'count',(SELECT count(*) FROM public.${data.table} WHERE user_id=${q(owner)} AND fiscal_year<=${data.filters.lte_fiscal_year}),'error',null);COMMIT;`)[0];respond(200,result);return
  }
  if(req.method==='POST'&&url.pathname==='/api/rpc'){
   assert([...reads,...writes].includes(data.name));assert.equal(data.token,'Bearer synthetic-local:'+owner)
   const result=sqlRpc(owner,data.name,data.args??{},!writes.includes(data.name));events.push({name:data.name,owner,success:result.data?.success??null,error:result.error});fs.writeFileSync(dir+'/events.json',JSON.stringify(events,null,2));respond(200,result);return
  }
  respond(404,{error:'Outside preview scope'})
 }catch(e){events.push({harnessError:e.message});fs.writeFileSync(dir+'/events.json',JSON.stringify(events,null,2));respond(400,{data:null,error:{message:e.message}})}
})
server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({status:'READY',url:'http://127.0.0.1:'+port+'/',evidence:dir,database:m.database,oid:m.oid})))
