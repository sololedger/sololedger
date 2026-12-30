import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {m,read,query,evidence,saveNew,identitySql} from './kan153-5p-db.mjs'
const filename=process.argv[2];assert.match(filename??'',/^coverage[\\/]kan153-5P[\\/]prepare-[0-9a-f-]+[\\/]preparation.json$/)
const prep=JSON.parse(fs.readFileSync(filename)),before=JSON.parse(fs.readFileSync(prep.dataBefore)),sql=fs.readFileSync(prep.migration,'utf8'),dry=process.argv.includes('--validate-ddl'),dir=evidence(dry?'ddl-rollback':'install')
assert.deepEqual(read(before.dataSql)[0],before.hashes)
saveNew(dir+'/identity-before.json',read(identitySql)[0])
query(dry?sql.replace(/COMMIT;\s*$/,'ROLLBACK;'):sql)
assert.deepEqual(read(before.dataSql)[0],before.hashes)
const result=read("SELECT jsonb_build_object('fn',to_regprocedure('public.preview_customer_invoice_receivables(uuid[],integer)'),'protocol',public.get_kan153_attempt_protocol());")[0]
assert.equal(result.fn,dry?null:'preview_customer_invoice_receivables(uuid[],integer)');assert.equal(result.protocol,'kan153-3e-v1')
saveNew(dir+'/result.json',{status:'PASS',mode:dry?'validated and rolled back':'installed isolated local only',identity:m,migration:prep.migration,sha256:createHash('sha256').update(sql).digest('hex'),historicalPublicRowsUnchanged:true,protocol:result.protocol})
console.log(JSON.stringify({status:'PASS',result:dir+'/result.json'}))
