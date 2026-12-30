// Local synthetic KAN-153 5D only. Never reads app env or credential contents.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'

export const bin = 'C:/Program Files/PostgreSQL/17/bin/'
export const q = value => "'" + String(value).replaceAll("'", "''") + "'"
export const j = value => q(JSON.stringify(value)) + '::jsonb'
export const env = Object.fromEntries(['SystemRoot','WINDIR','PATH','TEMP','TMP','COMSPEC'].filter(k => process.env[k]).map(k => [k,process.env[k]]))
Object.assign(env, { PGPASSFILE:'C:/SoloLedger/LocalTest/pgpass.conf', PGHOSTADDR:'127.0.0.1', PGSSLMODE:'disable', PGCONNECT_TIMEOUT:'5', PGCLIENTENCODING:'UTF8', PGAPPNAME:'kan153-5d-local-only', PGOPTIONS:'-c statement_timeout=45000 -c lock_timeout=15000' })
export const connection = ['-w','-h','localhost','-p','5432','-U','postgres']
export function cli(tool, args, input, readOnly = false) {
  const result = spawnSync(bin + tool + '.exe', args, { env:readOnly ? {...env,PGOPTIONS:env.PGOPTIONS+' -c default_transaction_read_only=on'} : env, input, encoding:'utf8', windowsHide:true, timeout:55000, maxBuffer:50e6 })
  assert.equal(result.status, 0, result.stderr || result.error?.message)
  return result.stdout
}
export function raw(database, sql, readOnly = false) {
  return cli('psql',[...connection,'-X','-Atq','-v','ON_ERROR_STOP=1','-d',database],sql,readOnly)
}
export const parse = output => output.split(/\r?\n/).filter(s => s.startsWith('{') || s.startsWith('[')).map(s => JSON.parse(s))
export const identitySql = "SELECT jsonb_build_object('database',current_database(),'address',host(inet_server_addr()),'port',inet_server_port(),'major',current_setting('server_version_num')::integer/10000,'oid',(SELECT oid::text FROM pg_database WHERE datname=current_database()),'user',session_user,'marker',(SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()),'foreignServers',(SELECT count(*) FROM pg_foreign_server),'subscriptions',(SELECT count(*) FROM pg_subscription));"
export function guardFor(m) {
  assert.match(m.database,/^sololedger_kan153_5d_\d{8}_[0-9a-f]{8}$/)
  assert.equal(m.address,'127.0.0.1'); assert.equal(m.port,5432); assert.equal(m.user,'postgres'); assert.equal(m.major,17)
  return `DO $identity$ BEGIN IF current_database()<>${q(m.database)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port() IS DISTINCT FROM 5432 OR session_user<>'postgres' OR current_setting('server_version_num')::integer/10000<>17 OR (SELECT oid::text FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(m.oid)} OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(m.marker)} OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION 'KAN153 5D local identity mismatch'; END IF; END $identity$;`
}
export function loadTarget() {
  assert.equal(process.env.SOLOLEDGER_KAN153_5D_GO,'isolated-synthetic')
  const filename=path.resolve(process.env.SOLOLEDGER_KAN153_5D_MANIFEST || '')
  const allowed=path.resolve('coverage/kan153-5D')+path.sep
  assert(filename.startsWith(allowed),'Manifest must be in KAN153 5D evidence directory')
  const m=JSON.parse(fs.readFileSync(filename,'utf8'))
  const guard=guardFor(m)
  return { m, filename, query:sql=>parse(raw(m.database,guard+'\n'+sql)), read:sql=>parse(raw(m.database,guard+'\n'+sql,true)) }
}
export const auth = owner => `SET LOCAL ROLE authenticated;SET LOCAL request.jwt.claim.sub=${q(owner)};SET LOCAL request.jwt.claims=${q(JSON.stringify({sub:owner,role:'authenticated'}))};`
export const call = (name,args) => 'SELECT public.'+name+'('+Object.entries(args).map(([key,value]) => key+'=>'+(value===null?'NULL':typeof value==='object'?j(value):typeof value==='boolean'?String(value):q(value))).join(',')+');'
export const saveNew = (filename,value) => fs.writeFileSync(filename,JSON.stringify(value,null,2)+'\n',{flag:'wx'})
