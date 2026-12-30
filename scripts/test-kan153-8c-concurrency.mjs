import assert from 'node:assert/strict'
import {Worker,workers} from './kan153-8c-workers.mjs'
import {fixture,context,request,execute,rpc,read,query,q,j,auth,call,evidence,saveNew,m,randomUUID} from './kan153-8c-db.mjs'
const dir=evidence('concurrency'),races=[]
const expression=(p)=>'SELECT public.'+(p.operation==='reactivate'?'reactivate_fixed_asset_atomic':'retire_fixed_asset_checked')+'('+j(p)+')'
function retired(opts={}){const f=fixture(opts);f.id=f.purchases[0].result.asset_id;rpc(f.u,'retire_fixed_asset_atomic',{p_asset_id:f.id,p_retirement_date:(opts.year??2026)+'-12-31',p_reason:'Felaktig markering'});return f}
try{
 const one=await new Worker().open(),two=await new Worker().open()
 async function wait(){for(let i=0;i<80;i++){if(read(`SELECT jsonb_build_object('blockers',pg_blocking_pids(${two.pid}));`)[0].blockers.includes(one.pid))return true;await new Promise(r=>setTimeout(r,25))}return false}
 for(const kind of ['same-key','other-key','legacy-retire','checked-retire-stale','purchase','depreciation','close-year']){
  const f=retired(kind==='close-year'?{year:2025,deduction:'none',period:'declared'}:{}),c=context(f.u,f.id),p=request(c,'reactivate','Rätta felaktig markering',(kind==='close-year'?2025:2026)+'-12-31')
  await one.run('BEGIN;'+auth(f.u)+expression(p)+';')
  let command=expression(kind==='other-key'?{...p,request_key:randomUUID()}:p)
  if(kind==='legacy-retire')command=`SELECT public.retire_fixed_asset_atomic(${q(f.id)},'2026-12-31','sent old request')`
  if(kind==='checked-retire-stale')command=expression({...p,operation:'retire',request_key:randomUUID()})
  if(kind==='purchase')command=call('book_fixed_asset_acquisition_atomic',{p_payload:{...f.purchases[0].p,idempotency_key:randomUUID(),description:'Samtidigt nytt direktkostnadsköp'}}).replace(/;$/,'')
  if(kind==='depreciation')command='SELECT public.book_fixed_asset_depreciation_atomic(2026)'
  if(kind==='close-year')command='SELECT public.close_year_atomic(2025)'
  const pending=two.run('BEGIN;'+auth(f.u)+`SELECT pg_temp.capture_8c(${q(command)});`)
  assert(await wait(),kind+':actual blocked connection required');await one.run('COMMIT;');const result=(await pending)[0];await two.run('COMMIT;')
  if(['same-key','purchase','close-year'].includes(kind))assert(result.success,JSON.stringify(result));else assert(result.code,JSON.stringify(result))
  const events=context(f.u,f.id).basis.events.filter(e=>e.event_type==='reactivation');assert.equal(events.length,1)
  races.push({kind,waitObserved:true,result});console.log('PASS '+kind)
 }
 // Closing wins first: the waiting reactivation must re-read the newly closed year.
 const f=retired({year:2025,deduction:'none',period:'declared'}),p=request(context(f.u,f.id),'reactivate','Åter i bruk','2025-12-31')
 await one.run('BEGIN;'+auth(f.u)+'SELECT public.close_year_atomic(2025);')
 const pending=two.run('BEGIN;'+auth(f.u)+`SELECT pg_temp.capture_8c(${q(expression(p))});`);assert(await wait());await one.run('COMMIT;');const denied=(await pending)[0];await two.run('COMMIT;');assert(denied.code);assert.equal(context(f.u,f.id).basis.asset.status,'retired');races.push({kind:'closing-wins-first',waitObserved:true,result:denied})
 const a=retired(),b=retired();await one.run('BEGIN;'+auth(a.u)+expression(request(context(a.u,a.id)))+';')
 const independent=(await two.run('BEGIN;'+auth(b.u)+expression(request(context(b.u,b.id)))+';COMMIT;'))[0];assert(independent.success);await one.run('COMMIT;');races.push({kind:'independent-owner',unblocked:true})
}finally{for(const w of workers)await w.close()}
saveNew(dir+'/result.json',{status:'PASS',identity:m,races});console.log(JSON.stringify({status:'PASS',groups:races.length,result:dir+'/result.json'}))
