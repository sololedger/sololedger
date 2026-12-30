// Bounded lint, unchanged 5E migration, and original 5D fixture preservation.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { ESLint } from 'eslint'
import { loadTarget, identitySql, q } from './kan153-5d-db.mjs'
const dir='coverage/kan153-5F/check-'+randomUUID();fs.mkdirSync(dir,{recursive:true})
const beforeDir='coverage/kan153-5F/13d070d6-47bf-42d3-a96f-d5fdfb89b558/before/'
const changed=['src/app/page.tsx','src/components/TransactionForm.tsx','src/lib/accountingService.ts','src/lib/standardBookingAttempt.ts']
const fresh=['src/lib/ordinaryBookingReview.ts','src/hooks/useOrdinaryBookingReview.ts','src/components/OrdinaryBookingReview.tsx']
const eslint=new ESLint(),lint=[]
// React diagnostics embed source line numbers/code frames; compare stable messages.
function counts(r){const c={};for(const m of r.messages){const k=m.severity+':'+m.ruleId+':'+m.message.split('\n')[0];c[k]=(c[k]??0)+1}return c}
for(const file of changed){const [a]=await eslint.lintText(fs.readFileSync(beforeDir+file.replaceAll('/','__'),'utf8'),{filePath:file}),[b]=await eslint.lintFiles([file]);const before=counts(a),after=counts(b),increased=Object.keys(after).filter(k=>after[k]>(before[k]??0));lint.push({file,before,after,increased})}
const newMessages=(await eslint.lintFiles(fresh)).flatMap(r=>r.messages)
fs.writeFileSync(dir+'/lint.json',JSON.stringify({lint,newMessages},null,2))
assert(lint.every(r=>!r.increased.length),'New lint finding; see evidence');assert.deepEqual(newMessages,[])
const migrationSha256=createHash('sha256').update(fs.readFileSync('supabase/migrations/20261223185830_kan153_ordinary_booking_review.sql')).digest('hex')
assert.equal(migrationSha256,'008584dc364b71f61d442124183a76484352d461c3a4a6670f9e955ead002272')
const {m,read}=loadTarget();assert.equal(m.database,'sololedger_kan153_5d_20261223_9eb8acbc');assert.equal(m.oid,'111848')
const before=JSON.parse(fs.readFileSync('coverage/kan153-5E/45f0d7ef-1cd5-4cdd-b987-cb9b4132e134/data-before.json','utf8'))
const tables=read("SELECT jsonb_agg(jsonb_build_object('name',tablename,'ownerColumn',EXISTS(SELECT 1 FROM pg_attribute WHERE attrelid=('public.'||quote_ident(tablename))::regclass AND attname='user_id' AND NOT attisdropped)) ORDER BY tablename) FROM pg_tables WHERE schemaname='public';")[0]
assert.equal(tables.length,Object.keys(before.publicRows).length)
const cohorts="SELECT id FROM public.profiles WHERE email LIKE '5e-%@example.invalid' OR email LIKE '5f-%@example.invalid'"
const select=t=>{const name='public."'+t.name.replaceAll('"','""')+'"',owner=t.name==='profiles'?'id':t.ownerColumn?'user_id':null,filter=owner?`WHERE NOT EXISTS(SELECT 1 FROM (${cohorts}) u WHERE u.id=x.${owner})`:'';return `SELECT ${q(t.name)} name,md5(coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text)::text FROM ${name} x ${filter}),'')) hash`}
const current=read(`SELECT jsonb_object_agg(name,hash) FROM (${tables.map(select).join(' UNION ALL ')}) d;`)[0]
assert.deepEqual(current,before.publicRows,'STOP: original 5D fixtures changed')
const identity=read(identitySql)[0];assert.equal(identity.marker,m.marker)
const result={status:'PASS',lint:'no increased findings in four changed files; three new modules clean',original5DFixturesUnchanged:true,tablesCompared:tables.length,newPersistentPublicTables:0,migrationSha256,identity,noDatabaseWrites:true}
fs.writeFileSync(dir+'/result.json',JSON.stringify(result,null,2));console.log(JSON.stringify({...result,evidence:dir+'/result.json'}))
