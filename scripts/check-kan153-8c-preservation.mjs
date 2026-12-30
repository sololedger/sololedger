import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {read,evidence,saveNew,m} from './kan153-8c-db.mjs'
const p=JSON.parse(fs.readFileSync(process.argv[2])),dir=evidence('preservation'),data=JSON.parse(fs.readFileSync(p.dataBefore))
assert.deepEqual(read(data.dataSql)[0],data.hashes,'all earlier owners and global public rows preserved')
const canonical=x=>Array.isArray(x)?x.map(canonical).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b))):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x
const old=JSON.parse(fs.readFileSync(p.catalogBefore)),now=read(p.catalogSql)[0]
assert.equal(now.constraints.filter(x=>x.name==='fixed_asset_status_event_check').length,1)
assert.match(now.constraints.find(x=>x.name==='fixed_asset_events_type_check').definition,/reactivation/)
assert.equal(now.indexes.filter(x=>['fixed_asset_status_request_unique','fixed_asset_reactivation_target_unique'].includes(x.indexname)).length,2)
for(const c of [old,now]){c.constraints=c.constraints.filter(x=>!['fixed_asset_events_type_check','fixed_asset_status_event_check'].includes(x.name));c.indexes=c.indexes.filter(x=>!['fixed_asset_status_request_unique','fixed_asset_reactivation_target_unique'].includes(x.indexname))}
assert.deepEqual(canonical(now),canonical(old),'unrelated constraints/indexes/RLS/grants/triggers unchanged')
const functions=read("SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'acl',proacl::text) ORDER BY oid::regprocedure::text) FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f';")[0],previous=JSON.parse(fs.readFileSync(p.functionsBefore))
for(const f of previous){const current=functions.find(n=>n.signature===f.signature);assert(current);assert.equal(current.acl,f.acl);if(f.signature!=='retire_fixed_asset_atomic(uuid,date,text)')assert.equal(current.definition,f.definition,f.signature)}
assert.equal(functions.length-previous.length,8)
const legacyBefore=previous.find(x=>x.signature==='retire_fixed_asset_atomic(uuid,date,text)').definition,legacyAfter=functions.find(x=>x.signature==='retire_fixed_asset_atomic(uuid,date,text)').definition
const fence="  IF EXISTS(SELECT 1 FROM public.fixed_asset_events WHERE user_id=v_user_id AND asset_id=p_asset_id AND event_type='reactivation') THEN\n    RAISE EXCEPTION 'Inventarien har återaktiverats. Använd en ny granskad statusåtgärd.' USING ERRCODE='23514';\n  END IF;\n\n"
assert.equal(legacyAfter.replace(fence,''),legacyBefore)
const manifest=JSON.parse(fs.readFileSync(p.filesBefore)),changed=[]
for(const[file,hash]of Object.entries(manifest)){
 assert(fs.existsSync(file),'Preserved file missing: '+file)
 if(createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==hash){changed.push(file);assert(['src/components/FixedAssetsPanel.tsx','PROJECT_STATE.md','Architecture.md','package.json','docs/reviews/KAN-153-8B/README.md','docs/reviews/KAN-153-8B/TECHNICAL-CONTRACT.md'].includes(file)||/^scripts\/(kan153-8c|prepare-kan153-8c)/.test(file),'Unexpected historical file change: '+file)}
}
saveNew(dir+'/functions.json',functions)
saveNew(dir+'/result.json',{status:'PASS',identity:m,historicalPublicTables:Object.keys(data.hashes).length,earlierFilesPreserved:Object.keys(manifest).length,changed,oldFunctions:previous.length,allOldFunctionACLsUnchanged:true,onlyLegacyRetirementFenceChanged:true,newFunctions:8,unrelatedCatalogUnchanged:true,hosted:false})
console.log(JSON.stringify({status:'PASS',result:dir+'/result.json'}))
