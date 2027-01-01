import assert from 'node:assert/strict'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
export const root='coverage/kan158-staging'
export const ref='fzxqiqenqjzhlyxxpvhg'
export const url='postgresql://postgres.fzxqiqenqjzhlyxxpvhg@aws-1-eu-central-1.pooler.supabase.com:5432/postgres?sslmode=require'
export const env={...process.env,PGHOST:'aws-1-eu-central-1.pooler.supabase.com',PGPORT:'5432',PGDATABASE:'postgres',PGUSER:'postgres.fzxqiqenqjzhlyxxpvhg',PGPASSFILE:'C:/SoloLedger/LocalTest/pgpass_staging_supabase.conf',PGSSLMODE:'require',PGCONNECT_TIMEOUT:'12',PGAPPNAME:'kan158-staging'}
for(const k of ['PGPASSWORD','PGSERVICE','PGSERVICEFILE','PGOPTIONS','PGHOSTADDR'])delete env[k]
export const q=v=>"'"+String(v).replaceAll("'","''")+"'"
export const j=v=>q(JSON.stringify(v))+'::jsonb'
export const auth=u=>`SET LOCAL ROLE authenticated;SET LOCAL request.jwt.claim.sub=${q(u)};SET LOCAL request.jwt.claims=${q(JSON.stringify({sub:u,role:'authenticated'}))};`
export const guard=`DO $target$ BEGIN IF current_database()<>'postgres' OR session_user<>'postgres' OR current_user<>'postgres' THEN RAISE EXCEPTION 'KAN158 target identity mismatch'; END IF; END $target$;`
export function raw(sql,readOnly=true){return execFileSync('C:/Program Files/PostgreSQL/17/bin/psql.exe',['-X','-w','-A','-t','-v','ON_ERROR_STOP=1'],{input:guard+'\n'+sql,env:{...env,PGOPTIONS:'-c statement_timeout=45000 -c lock_timeout=15000'+(readOnly?' -c default_transaction_read_only=on':'')},windowsHide:true,encoding:'utf8',timeout:55000,maxBuffer:40e6})}
export const parse=s=>s.split(/\r?\n/).filter(s=>s.startsWith('{')||s.startsWith('[')).map(s=>JSON.parse(s))
export const read=sql=>parse(raw(sql,true))
export function verifyConnection(){const s=execFileSync('C:/Program Files/PostgreSQL/17/bin/psql.exe',['-X','-w','-c','\\conninfo'],{env,windowsHide:true,encoding:'utf8',timeout:20000});assert(s.includes(env.PGHOST)&&s.includes(env.PGUSER)&&/TLSv1\.[23]/.test(s));return s}
export const snapshotSql=`SELECT jsonb_build_object('database',current_database(),'user',session_user,
 'rules',(SELECT jsonb_agg(t ORDER BY tax_year) FROM tax_rule_parameters t),
 'ledger',(SELECT jsonb_agg(jsonb_build_object('version',version,'name',name,'statements_md5',md5(statements::text)) ORDER BY version) FROM supabase_migrations.schema_migrations),
 'functions',(SELECT jsonb_object_agg(oid::regprocedure::text,jsonb_build_object('definition_md5',md5(pg_get_functiondef(oid)),'acl',proacl::text)) FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('get_tax_rule_parameters_for_year','fixed_asset_acquisition_plan_v1','book_fixed_asset_acquisition_atomic','book_fixed_asset_acquisition_atomic_unchecked_kan54','inventory_depreciation_state','get_fixed_asset_depreciation_preview','book_fixed_asset_depreciation_checked','close_year_atomic')),
 'ruleTable',(SELECT jsonb_build_object('rls',relrowsecurity,'acl',relacl::text) FROM pg_class WHERE oid='tax_rule_parameters'::regclass));`
if(process.argv[2]==='--before'){
 fs.mkdirSync(root,{recursive:true});const connection=verifyConnection(),marker='kan158-session-'+Date.now();
 const session=read(`SELECT jsonb_build_object('pid',pg_backend_pid(),'marker',set_config('kan158.session',${q(marker)},false));\nSELECT jsonb_build_object('pid',pg_backend_pid(),'marker',current_setting('kan158.session',true));`)
 assert.deepEqual(session[0],session[1]);const state=read(snapshotSql)[0];assert.deepEqual(state.rules.map(r=>r.tax_year),[2025,2026]);assert(!state.ledger.some(r=>r.version==='20270101103000'))
 fs.writeFileSync(root+'/database-before.json',JSON.stringify({ref,connection,sessionContinuity:session,state},null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({status:'PASS_READONLY',ref,tls:true,sessionContinuity:true,rules:state.rules.map(r=>r.tax_year),ledger:state.ledger.length,last:state.ledger.at(-1)}))
}
