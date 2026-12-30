import assert from 'node:assert/strict'
import {fixture,context,request,execute,rpc,read,query,q,auth,j,evidence,saveNew,m} from './kan153-8c-db.mjs'
import {loadSieTestApi,fakeDb,balanceSheet} from './sie-export-test-fixtures.mjs'
const dir=evidence('integration'),api=await loadSieTestApi(),checks=[]
function tables(u){const r=read(`SELECT jsonb_build_object('transactions',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM transactions x WHERE user_id=${q(u)}),'journal_entries',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM journal_entries x WHERE user_id=${q(u)}),'profiles',(SELECT jsonb_agg(to_jsonb(x)) FROM profiles x WHERE id=${q(u)}),'accounts',(SELECT jsonb_agg(to_jsonb(x) ORDER BY id) FROM accounts x WHERE user_id=${q(u)}));`)[0];return Object.fromEntries(Object.entries(r).map(([k,v])=>[k,v??[]]))}
async function exported(u){const b={owner:u,tables:tables(u)};return api.exportSIEForUserFromDb(fakeDb(b.tables),u,2026,async y=>balanceSheet(b,y),new Date('2026-12-28T12:00:00Z'))}
for(const deduction of ['full','none']){
 const f=fixture({deduction}),id=f.purchases[0].result.asset_id,sie=await exported(f.u),withdrawal=rpc(f.u,'get_withdrawal_context',{p_as_of:'2026-12-01'},true)
 execute(f.u,request(context(f.u,id),'retire','Felaktigt avslut'));execute(f.u,request(context(f.u,id)))
 assert.equal(await exported(f.u),sie);assert.deepEqual(api.parseSieFile(sie,{strictImport:true}).errors,[])
 assert.deepEqual(rpc(f.u,'get_withdrawal_context',{p_as_of:'2026-12-01'},true),withdrawal)
 checks.push(deduction+': byte-identical actual SIE export from SQL rows, strict parser, unchanged actual withdrawal context')
 let sizes=[];for(let i=0;i<4;i++){execute(f.u,request(context(f.u,id),'retire','Ny felmarkering'));execute(f.u,request(context(f.u,id)));sizes.push(JSON.stringify(context(f.u,id)).length)}
 assert(sizes[3]<sizes[0]*2.5,'review history must grow linearly without recursive command copies');checks.push(deduction+': repeated-cycle context remains bounded')
 const c=context(f.u,id),result=query(`BEGIN;DELETE FROM profiles WHERE id=${q(f.u)};${auth(f.u)}DO $t$ BEGIN BEGIN PERFORM public.get_fixed_asset_status_context(${q(id)});RAISE EXCEPTION 'Unexpected success' USING ERRCODE='XX999';EXCEPTION WHEN invalid_authorization_specification THEN NULL;END;END $t$;RESET ROLE;SELECT jsonb_build_object('passed',true);ROLLBACK;`)[0];assert(result.passed);assert.deepEqual(context(f.u,id),c);checks.push(deduction+': missing profile denied; rollback restores original state')
}
saveNew(dir+'/result.json',{status:'PASS',identity:m,checks,limitations:'Withdrawal context unchanged; no complete tax recommendation or hosted HTTP chain'});console.log(JSON.stringify({status:'PASS',groups:checks.length,result:dir+'/result.json'}))
