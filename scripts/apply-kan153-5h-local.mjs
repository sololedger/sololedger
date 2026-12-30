// Explicit local-only application; never connects to any other write target.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { randomUUID, createHash } from 'node:crypto'
import { loadTarget, identitySql, saveNew } from './kan153-5d-db.mjs'
assert.equal(process.env.SOLOLEDGER_KAN153_5H_GO,'periodized-review-implementation')
const {m,query,read}=loadTarget()
assert.equal(m.database,'sololedger_kan153_5d_20261223_9eb8acbc');assert.equal(m.oid,'111848')
assert.equal(m.marker,'KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d')
const prepPath=process.argv[2];assert.match(prepPath??'',/^coverage[\\/]kan153-5H[\\/]prepare-[0-9a-f-]+[\\/]preparation\.json$/)
const prep=JSON.parse(fs.readFileSync(prepPath,'utf8')),prior=JSON.parse(fs.readFileSync(prep.dataBefore,'utf8'))
assert.equal(prep.identity.database,m.database)
assert.deepEqual(read(prior.dataSql)[0],prior.hashes,'No original public fixture may have changed before DDL')
const migration=fs.readFileSync(prep.migration,'utf8'),dry=process.argv.includes('--validate-ddl')
assert(migration.trim().endsWith('COMMIT;'))
const dir='coverage/kan153-5H/'+randomUUID();fs.mkdirSync(dir,{recursive:true})
saveNew(dir+'/identity-before.json',read(identitySql)[0])
query(dry?migration.replace(/COMMIT;\s*$/,'ROLLBACK;'):migration)
assert.deepEqual(read(prior.dataSql)[0],prior.hashes,'Migration must not alter any historical public row')
// Historical public rows, including profiles and all existing owners, are compared above.
const definition=read("SELECT jsonb_build_object('preview',to_regprocedure('public.preview_periodized_booking(jsonb)'),'protocol',public.get_standard_booking_protocol());")[0]
assert.equal(definition.protocol,1)
assert.equal(definition.preview,dry?null:'preview_periodized_booking(jsonb)')
saveNew(dir+'/result.json',{status:'PASS',mode:dry?'DDL validated and rolled back':'Applied only to approved isolated local database',identity:read(identitySql)[0],migration:prep.migration,sha256:createHash('sha256').update(migration).digest('hex'),preparation:prepPath,publicHistoricalRowsUnchanged:true,authDmlInMigration:false,legacyProtocol:definition.protocol,hosted:false})
console.log(JSON.stringify({status:'PASS',mode:dry?'rollback':'applied',database:m.database,result:dir+'/result.json'}))


