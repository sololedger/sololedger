import {spawnSync} from 'node:child_process';
import {randomBytes,createHmac} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const dir=process.cwd()+'/test-results/kan135-step-b1-20261214';
const prev=JSON.parse(readFileSync(dir+'/test-result.json','utf8'));
writeFileSync(dir+'/baseline-attempt.json',JSON.stringify(prev,null,2));
function d(args,input){const r=spawnSync('docker',args,{input,encoding:'utf8',timeout:30000,windowsHide:true,maxBuffer:2e6});if(r.status!==0)throw Error((r.stderr??'').slice(-1000));return r.stdout.trim();}
const sql=s=>d(['exec','-i','kan135-b1-fixturedb','psql','-X','-v','ON_ERROR_STOP=1','-U','supabase_admin','-d','kan135_fixture','-Atq'],s);
if(sql('SELECT marker FROM kan135_verification.identity')!==prev.marker)throw Error('Marker mismatch');
if(sql('SELECT count(*) FROM auth.users')!=='0'||sql('SELECT count(*) FROM public.profiles')!=='0')throw Error('Must be empty synthetic target');
const pass=randomBytes(24).toString('hex'),secret=randomBytes(40).toString('hex');
sql(`ALTER ROLE supabase_storage_admin WITH PASSWORD '${pass}';`);
const jwt=role=>{const h=Buffer.from(JSON.stringify({alg:'HS256',typ:'JWT'})).toString('base64url'),p=Buffer.from(JSON.stringify({role,iss:'supabase',iat:Math.floor(Date.now()/1000),exp:Math.floor(Date.now()/1000)+3600})).toString('base64url');return h+'.'+p+'.'+createHmac('sha256',secret).update(h+'.'+p).digest('base64url');};
d(['run','-d','--pull','never','--name','kan135-b1-storage','--network','kan135-b1-20261214-isolated','--label','purpose=KAN135_B1_SYNTHETIC','--tmpfs','/tmp/storage:rw','--env',`DATABASE_URL=postgres://supabase_storage_admin:${pass}@fixturedb:5432/kan135_fixture?sslmode=disable`,'--env','AUTH_JWT_SECRET='+secret,'--env','ANON_KEY='+jwt('anon'),'--env','SERVICE_KEY='+jwt('service_role'),'--env','POSTGREST_URL=http://fixtureauth:9999','--env','STORAGE_BACKEND=file','--env','FILE_STORAGE_BACKEND_PATH=/tmp/storage','--env','TENANT_ID=kan135-b1','--env','REGION=local','--env','GLOBAL_S3_BUCKET=kan135-b1','supabase/storage-api:v1.90.0']);
let ok=false;for(let i=0;i<30;i++){if(sql("SELECT to_regclass('storage.objects') IS NOT NULL")==='t'){ok=true;break;}await new Promise(r=>setTimeout(r,500));}
writeFileSync(dir+'/storage-setup.json',JSON.stringify({objectsCreated:ok,version:'v1.90.0',syntheticEmpty:true},null,2));
if(!ok){const r=d(['logs','--tail','10','kan135-b1-storage']);console.log(r.replace(/postgres(?:ql)?:\/\/[^\s"']+/g,'[REDACTED]').replace(/eyJ[A-Za-z0-9_.-]+/g,'[REDACTED]'));throw Error('Storage initialization failed');}
// Only this newly created, marked database contains these incomplete installation objects.
sql('DROP SCHEMA public CASCADE; CREATE SCHEMA public AUTHORIZATION postgres; GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;');
console.log('STORAGE_PLATFORM_READY_AND_INCOMPLETE_SYNTHETIC_INSTALL_CLEARED');
