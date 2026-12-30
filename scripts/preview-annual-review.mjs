import assert from 'node:assert/strict'
import fs from 'node:fs'
import http from 'node:http'
import {createHash} from 'node:crypto'
const port=Number(process.env.SOLOLEDGER_ANNUAL_PREVIEW_PORT??3191);assert(Number.isInteger(port)&&port>=3191&&port<=3199)
import {spawnSync} from 'node:child_process'
import {m,read,query,evidence,fixture,preview,request,confirm,census,auth,call,q,j,saveNew,randomUUID,identitySql} from './kan153-5w-db.mjs'
import {bin,connection,env,parse,guardFor} from './kan153-5d-db.mjs'
import {buildAnnualReviewPreview} from './annual-review-harness.mjs'
assert.equal(read("SELECT jsonb_build_object('fn',to_regprocedure('public.get_fixed_asset_depreciation_receipt(jsonb)'));")[0].fn,'get_fixed_asset_depreciation_receipt(jsonb)')
const dir=evidence('preview'),nonce=randomUUID(),owners=new Map(),events=[]
function cohort(scenario='ordinary'){
 assert(['ordinary','carry','large'].includes(scenario));const f=fixture({year:scenario==='carry'?2025:2026,net:scenario==='carry'?40000:100000,count:scenario==='large'?18:1});if(scenario==='carry')confirm(f.u,request(preview(f.u,2025)));const owner=f.u;
 const config={owner,scenario,roles:[{role:'business_payment_account',accountNumber:'1930'},{role:'owner_private_payment',accountNumber:'2018'}],profile:{id:owner,subscription_type:'paid',subscription_end:'2099-12-31',vat_status:'registered',domestic_sales_vat_treatment:'taxable',default_deduction_entitlement:'full',vat_period_type:'year',vat_management_from:'2025-01-01'}};owners.set(owner,config);return config;
}
const sourceHashes={};function capture(d){for(const e of fs.readdirSync(d,{withFileTypes:true})){const p=d+'/'+e.name;if(e.isDirectory())capture(p);else if(e.isFile()){sourceHashes[p]=createHash('sha256').update(fs.readFileSync(p)).digest('hex');const out=dir+'/source/'+p;fs.mkdirSync(out.slice(0,out.lastIndexOf('/')),{recursive:true});fs.copyFileSync(p,out)}}}capture('src');saveNew(dir+'/source-hashes.json',sourceHashes);
const initial=cohort(),{html,csp,entry}=await buildAnnualReviewPreview(nonce)
fs.writeFileSync(dir+'/index.html',html,{flag:'wx'});fs.writeFileSync(dir+'/entry.tsx',entry,{flag:'wx'})
saveNew(dir+'/identity.json',{...read(identitySql)[0],url:'http://127.0.0.1:'+port+'/',initialOwner:initial.owner,real:'Product FixedAssetsPanel, annual review/hook/attempt/profile-token and actual isolated SQL preview/checked/receipt/journal/year guards',simulated:'Auth, subscription and surrounding shell; no attachment functionality',adminActivation:false})
function sqlRpc(owner,name,args,readonly=false){const statement=call(name,args).replace(/^SELECT /,"SELECT jsonb_build_object('value',").replace(/;$/,');');const r=spawnSync(bin+'psql.exe',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-v','VERBOSITY=verbose','-d',m.database],{env,input:guardFor(m)+(readonly?'BEGIN READ ONLY;':'BEGIN;')+auth(owner)+statement+'COMMIT;',encoding:'utf8',windowsHide:true,timeout:25000,maxBuffer:5e6});if(r.status===0)return{data:parse(r.stdout)[0].value,error:null};return{data:null,error:{message:r.stderr.split(/\r?\n/)[0].replace(/^(FEL|ERROR):\s+[A-Z0-9]{5}:\s*/,''),code:r.stderr.match(/(?:FEL|ERROR):\s+([A-Z0-9]{5}):/)?.[1]??'LOCAL'}}}
const server=http.createServer(async(req,res)=>{res.setHeader('Cache-Control','no-store');const url=new URL(req.url,'http://127.0.0.1:'+port);const respond=(status,value)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(value))}
 try{
  if(req.headers.host!=='127.0.0.1:'+port){respond(403,{error:'Loopback host required'});return}
  if(req.method==='GET'&&url.pathname==='/'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':csp});res.end(html);return}
  if(req.method==='POST'&&(req.headers.origin!=='http://127.0.0.1:'+port||req.headers['x-sololedger-preview']!==nonce)){respond(403,{error:'Local preview origin/nonce required'});return}
  let data={};if(req.method==='POST'){let body='';for await(const chunk of req){body+=chunk;if(body.length>300000)throw Error('Preview request too large')}data=JSON.parse(body||'{}')}
  if(req.method==='POST'&&url.pathname==='/api/cohort'){respond(200,cohort(data.scenario));return}
  if(req.method==='GET'&&url.pathname==='/api/session'){const owner=url.searchParams.get('cohort')??initial.owner;if(!owners.has(owner)){respond(403,{error:'Unknown cohort'});return}respond(200,owners.get(owner));return}
  const owner=data.owner??url.searchParams.get('owner');if(!owners.has(owner)){respond(403,{error:'Unknown synthetic cohort'});return}
  if(req.method==='GET'&&url.pathname==='/api/proof'){respond(200,census(owner));return}
  if(req.method==='GET'&&url.pathname==='/api/state'){respond(200,read(`SELECT jsonb_build_object('transactions',(SELECT coalesce(jsonb_agg(jsonb_build_object('id',t.id,'description',t.description,'date',t.date,'amount',t.amount,'ver_nr',(SELECT min(ver_nr) FROM journal_entries WHERE transaction_id=t.id AND user_id=${q(owner)})) ORDER BY date,description),'[]') FROM transactions t WHERE t.user_id=${q(owner)}));`)[0]);return}
  if(req.method==='POST'&&url.pathname==='/api/mutate'){query(`UPDATE fixed_assets SET name=name||' – ändrat namn' WHERE user_id=${q(owner)};`);respond(200,{ok:true});return}
  if(req.method==='POST'&&url.pathname==='/api/table'){
   assert(['fixed_assets','fixed_asset_depreciation_runs'].includes(data.table));assert.equal(data.filters.user_id,owner);assert(Number.isInteger(data.filters.lte_fiscal_year));assert(Array.isArray(data.range)&&data.range.every(Number.isInteger));const [a,b]=data.range;assert(a>=0&&b>=a&&b-a<1000)
   const result=read('BEGIN READ ONLY;'+auth(owner)+`SELECT jsonb_build_object('data',(SELECT coalesce(jsonb_agg(to_jsonb(x)),'[]') FROM (SELECT * FROM public.${data.table} WHERE user_id=${q(owner)} AND fiscal_year<=${data.filters.lte_fiscal_year} ORDER BY id OFFSET ${a} LIMIT ${b-a+1}) x),'count',(SELECT count(*) FROM public.${data.table} WHERE user_id=${q(owner)} AND fiscal_year<=${data.filters.lte_fiscal_year}),'error',null);COMMIT;`)[0];respond(200,result);return
  }
  if(req.method==='POST'&&url.pathname==='/api/rpc'){
   assert(['book_fixed_asset_depreciation_checked','get_fixed_asset_depreciation_receipt','get_kan153_attempt_protocol','get_tax_rule_parameters_for_year','get_fixed_asset_depreciation_preview'].includes(data.name));assert.equal(data.token,'Bearer synthetic-local:'+owner)
   const before=census(owner),result=sqlRpc(owner,data.name,data.args??{},data.name!=='book_fixed_asset_depreciation_checked'),after=census(owner)
   if(data.name!=='book_fixed_asset_depreciation_checked')assert.deepEqual(after,before);events.push({kind:data.name,owner,before,after,success:result.data?.success??null});fs.writeFileSync(dir+'/events.json',JSON.stringify(events,null,2));respond(200,result);return
  }
  respond(404,{error:'Outside asset preview scope'})
 }catch(e){events.push({kind:'harness-error',message:e.message});fs.writeFileSync(dir+'/events.json',JSON.stringify(events,null,2));respond(400,{data:null,error:{message:e.message}})}
})
server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({status:'READY',url:'http://127.0.0.1:'+port+'/',evidence:dir,database:m.database,oid:m.oid})))
