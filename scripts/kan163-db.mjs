// Only the identified disposable audit DB. Every candidate DDL/fixture ROLLBACK.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {raw,parse,q,j,auth,identitySql} from './kan153-5d-db.mjs'
import {read,uuid} from '../docs/reviews/KAN-157/local.mjs'
export {q,j,auth,read,uuid}
const database='sololedger_kan153_9c_20261229_0c4b6c76',marker='KAN153 9C disposable synthetic only 0c4b6c76-9953-4c27-9ca8-383453fa177f'
export const identity=read(identitySql)[0]
assert.deepEqual(identity,{database,address:'127.0.0.1',port:5432,major:17,oid:'116922',user:'postgres',marker,foreignServers:0,subscriptions:0})
export const guard=`DO $identity$ BEGIN IF current_database()<>${q(database)} OR host(inet_server_addr()) IS DISTINCT FROM '127.0.0.1' OR inet_server_port() IS DISTINCT FROM 5432 OR session_user<>'postgres' OR current_user<>'postgres' OR current_setting('server_version_num')::integer/10000<>17 OR (SELECT oid::text FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM '116922' OR (SELECT shobj_description(oid,'pg_database') FROM pg_database WHERE datname=current_database()) IS DISTINCT FROM ${q(marker)} OR EXISTS(SELECT 1 FROM pg_foreign_server) OR EXISTS(SELECT 1 FROM pg_subscription) THEN RAISE EXCEPTION 'KAN163 identity mismatch'; END IF; END $identity$;`
export const migration=fs.readFileSync('supabase/migrations/20270102125412_kan163_sie_integrity.sql','utf8')
export const originals=read(`SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'md5',md5(pg_get_functiondef(oid)),'acl',proacl::text) ORDER BY proname) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('import_sie_batch','register_sie_import_input');`)[0]
assert.deepEqual(originals,JSON.parse(fs.readFileSync('docs/reviews/KAN-163/live-production.json','utf8')))
export const snapshot=()=>read(`SELECT jsonb_build_object('users',(select count(*) from auth.users),'journal',(select count(*) from journal_entries),'transactions',(select count(*) from transactions),'batches',(select count(*) from import_batches),'inputs',(select count(*) from sie_import_inputs),'functions',(select jsonb_object_agg(oid::regprocedure::text,jsonb_build_array(md5(pg_get_functiondef(oid)),proacl::text,proowner)) from pg_proc where pronamespace='public'::regnamespace and prokind='f'));`)
export function run(sql,candidate=true,prior='') {
  return parse(raw(database,guard+'\nBEGIN;\n'+prior+(candidate?migration:'')+'\n'+sql+'\nSET CONSTRAINTS ALL IMMEDIATE;\nROLLBACK;'))
}
export function fixture() {
  const u=uuid()
  return {u,seed:`RESET ROLE; INSERT INTO auth.users(id,email) VALUES('${u}','${u}@example.invalid');
    UPDATE profiles SET org_nr='5561234567',company_name='KAN163 syntetisk firma',vat_status='registered',vat_period_type='year',vat_management_from='2026-01-01',domestic_sales_vat_treatment='taxable',default_deduction_entitlement='full' WHERE id='${u}'; ${auth(u)}`}
}
export function register(u,p) {
 return `RESET ROLE; SET LOCAL ROLE service_role; SET LOCAL request.jwt.claim.role='service_role';
 SELECT set_config('kan163.receipt',public.register_sie_import_input('${u}',${j(p)},'${p.fiscal_year}-01-01','${p.fiscal_year}-12-31','${'a'.repeat(64)}')::text,true);
 RESET ROLE; SET LOCAL request.jwt.claim.role='authenticated'; ${auth(u)}`
}
export const apply="public.import_sie_batch(jsonb_build_object('receipt_id',current_setting('kan163.receipt')))"
export const book=(u,p)=>register(u,p)+'SELECT '+apply+';'
export function rejected(code,statement=apply) {return `DO $denied$ BEGIN PERFORM ${statement}; RAISE EXCEPTION 'Expected ${code} rejection'; EXCEPTION WHEN SQLSTATE '${code}' THEN NULL; END $denied$;`}
export const census=`jsonb_build_object('tx',(select count(*) from transactions where user_id=auth.uid()),'journal',(select count(*) from journal_entries where user_id=auth.uid()),'batch',(select count(*) from import_batches where user_id=auth.uid()),'sequence',(select coalesce(max(last_ver_nr),0) from ver_nr_sequences where user_id=auth.uid()))`
export const journal=`SELECT jsonb_build_object('journalRows',(SELECT coalesce(jsonb_agg(to_jsonb(e)),'[]') FROM journal_entries e WHERE user_id=auth.uid()),'transactions',(SELECT coalesce(jsonb_agg(to_jsonb(t)),'[]') FROM transactions t WHERE user_id=auth.uid()),'batches',(SELECT coalesce(jsonb_agg(to_jsonb(b)),'[]') FROM import_batches b WHERE user_id=auth.uid()),'neSummary',public.get_ne_sales_summary(2026));`
