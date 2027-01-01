// Körs från reporoten. Avvisar alla andra mål. Samma befintliga psql-väg som i 9C.
import {raw,parse,q,j,auth,call,identitySql} from '../../../scripts/kan153-5d-db.mjs'
import assert from 'node:assert/strict'
import {randomUUID as uuid} from 'node:crypto'
const db='sololedger_kan153_9c_20261229_0c4b6c76'
const marker='KAN153 9C disposable synthetic only 0c4b6c76-9953-4c27-9ca8-383453fa177f'
const guard=`DO $identity$ BEGIN IF current_database()<>${q(db)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port() IS DISTINCT FROM 5432 OR session_user<>'postgres' OR current_user<>'postgres' OR current_setting('server_version_num')::integer/10000<>17 OR (SELECT oid::text FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM '116922' OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(marker)} OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION 'KAN157 identity mismatch'; END IF; END $identity$;`
const read=sql=>parse(raw(db,guard+'\n'+sql,true))
assert.deepEqual(read(identitySql),[{database:db,address:'127.0.0.1',port:5432,major:17,oid:'116922',user:'postgres',marker,foreignServers:0,subscriptions:0}])
function run(sql) {
  assert(!/\b(commit|rollback|truncate|drop|alter|grant|revoke|create\s+database)\b|\\/i.test(sql))
  return parse(raw(db,guard+'\nBEGIN;\n'+sql+'\nROLLBACK;'))
}
export {read,run,q,j,auth,call,uuid}

// Endast för det separata, lokala 2026-provet. Inga migrationer eller återställningar.
export function postSynthetic2026(sql,u,other,lock=false) {
  assert(process.argv[2]==='--lock-2026' && process.argv[1].endsWith('helar.mjs'))
  assert(!/\b(commit|rollback|truncate|drop|alter|grant|revoke|delete|create\s+database)\b|\\/i.test(sql))
  const id=`(select count(*) from auth.users where id in ('${u}','${other}') and email=id::text||'@example.invalid')`
  if(lock)assert.equal(sql,auth(u)+'SELECT close_year_atomic(2026);')
  else assert(sql.startsWith('INSERT INTO auth.users') && sql.includes(q(u+'@example.invalid')) && sql.includes(q(other+'@example.invalid')))
  return parse(raw(db,guard+`
  BEGIN;
  DO $pre$ BEGIN IF ${id}<>${lock?2:0} THEN RAISE EXCEPTION 'synthetic identity'; END IF; END $pre$;
  ${sql}
  SET CONSTRAINTS ALL IMMEDIATE;
  RESET ROLE;
  DO $post$ BEGIN IF ${id}<>2 OR (select count(*) from closed_years where user_id='${u}' and year=2026)<>${lock?1:0}
  OR NOT EXISTS(select 1 from vat_periods where user_id='${u}' and status='closed' and closing_amount=625 and period_end='2026-12-31')
  THEN RAISE EXCEPTION 'synthetic incomplete'; END IF; END $post$;
  COMMIT;`))
}
