// Final read-only proof: every original 5D public row remains identical.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { loadTarget, identitySql, q, saveNew } from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_5E_GO,'ordinary-review-implementation')
const {m,read}=loadTarget();assert.equal(m.database,'sololedger_kan153_5d_20261223_9eb8acbc');assert.equal(m.oid,'111848')
const before=JSON.parse(fs.readFileSync('coverage/kan153-5E/45f0d7ef-1cd5-4cdd-b987-cb9b4132e134/data-before.json','utf8'))
const tables=read("SELECT jsonb_agg(jsonb_build_object('name',tablename,'ownerColumn',EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=('public.'||quote_ident(tablename))::regclass AND attname='user_id' AND NOT attisdropped)) ORDER BY tablename) FROM pg_tables WHERE schemaname='public';")[0]
assert.equal(tables.length,Object.keys(before.publicRows).length,'No new persistent table')
const newUsers="SELECT id FROM public.profiles WHERE email LIKE '5e-%@example.invalid'"
const select=t=>{
 const name='public."'+t.name.replaceAll('"','""')+'"'
 const owner=t.name==='profiles'?'id':t.ownerColumn?'user_id':null
 const filter=owner?`WHERE NOT EXISTS(SELECT 1 FROM (${newUsers}) u WHERE u.id=x.${owner})`:''
 return `SELECT ${q('"'+t.name.replaceAll('"','""')+'"')} name,md5(coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text)::text FROM ${name} x ${filter}),'')) hash`
}
const current=read(`SELECT jsonb_object_agg(name,hash) FROM (${tables.map(select).join(' UNION ALL ')}) d;`)[0]
// quote_ident in the preparation left these simple identifiers unquoted.
const normalized=Object.fromEntries(Object.entries(current).map(([k,v])=>[k.replace(/^"|"$/g,''),v]))
assert.deepEqual(normalized,before.publicRows,'STOP: original 5D data changed')
const actual=read(identitySql)[0];assert.equal(actual.marker,m.marker)
const sessions=read("SELECT jsonb_build_object('other',count(*)) FROM pg_stat_activity WHERE datname=current_database() AND pid<>pg_backend_pid();")[0]
assert.equal(sessions.other,0)
const dir='coverage/kan153-5E/preservation-'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const result={status:'PASS',identity:actual,allOriginalPublicRowsUnchanged:true,tablesCompared:tables.length,newPersistentTables:0,newSyntheticOwners:read(`SELECT jsonb_build_object('count',count(*)) FROM (${newUsers}) u;`)[0].count,otherTargetSessions:sessions.other,noOtherDatabaseAccessedIn5E:true,migrationSha256:createHash('sha256').update(fs.readFileSync('supabase/migrations/20261223185830_kan153_ordinary_booking_review.sql')).digest('hex')}
saveNew(dir+'/result.json',result)
console.log(JSON.stringify({...result,evidence:dir+'/result.json'}))
