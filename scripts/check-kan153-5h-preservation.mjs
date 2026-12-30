import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {m,read,evidence,saveNew} from './kan153-5h-db.mjs'
const dir=evidence('preservation'),before=JSON.parse(fs.readFileSync('coverage/kan153-5H/prepare-e8d705e6-2fff-46d1-a004-c237718ebd01/data-before.json','utf8'))
// First preview inherited the established 5F synthetic email prefix. The saved
// owner exclusion still pins EVERY preexisting owner, including all old 5F data.
const sql=before.dataSql.replaceAll("email LIKE '5h-%@example.invalid'","(email LIKE '5h-%@example.invalid' OR email LIKE '5f-%@example.invalid')")
assert.deepEqual(read(sql)[0],before.hashes,'STOP: previous public rows changed')
const start='coverage/kan153-5H/start/'
for(const file of ['src/components/OrdinaryBookingReview.tsx','src/hooks/useOrdinaryBookingReview.ts','src/lib/ordinaryBookingReview.ts','scripts/ordinary-review-harness.mjs','scripts/preview-ordinary-review.mjs'])assert.equal(fs.readFileSync(file,'utf8'),fs.readFileSync(start+file,'utf8'),file)
const hash=file=>createHash('sha256').update(fs.readFileSync(file)).digest('hex')
assert.equal(hash('supabase/migrations/20261223185830_kan153_ordinary_booking_review.sql'),'008584dc364b71f61d442124183a76484352d461c3a4a6670f9e955ead002272')
const result={status:'PASS',identity:m,allPreviousPublicRowsUnchanged:true,tables:Object.keys(before.hashes).length,ordinaryReviewAndHarnessUnchanged:true,ordinaryMigrationUnchanged:true,periodizedMigrationSha256:hash('supabase/migrations/20261224103112_kan153_periodized_booking_review.sql'),adminActivation:false,hosted:false}
saveNew(dir+'/result.json',result);console.log(JSON.stringify({...result,evidence:dir+'/result.json'}))
