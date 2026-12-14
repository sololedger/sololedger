import {spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
const dir=process.cwd()+'/test-results/kan135-step-b1-20261214';
function d(args,input){const r=spawnSync('docker',args,{input,encoding:'utf8',timeout:45000,windowsHide:true,maxBuffer:5e6});if(r.status!==0)throw Error('Docker '+args.slice(0,3).join(' ')+' failed: '+(r.stderr||'').slice(-700));return r.stdout.trim();}
if(d(['ps','-a','--filter','name=^/kan135-b1-fixturedb$','--format','{{.ID}}']))throw Error('Target exists');
const network=JSON.parse(d(['network','inspect','kan135-b1-20261214-isolated']))[0];
if(!network.Internal||network.Labels.purpose!=='KAN135_B1_SYNTHETIC'||Object.keys(network.Containers??{}).length)throw Error('Isolation guard');
d(['run','-d','--pull','never','--name','kan135-b1-fixturedb','--network',network.Name,'--network-alias','fixturedb','--label','purpose=KAN135_B1_SYNTHETIC','--tmpfs','/var/lib/postgresql/data:rw','--env','POSTGRES_PASSWORD='+randomBytes(24).toString('hex'),'--env','POSTGRES_DB=kan135_fixture','supabase/postgres:17.11.0.002']);
let ready=false;for(let i=0;i<30;i++){const r=spawnSync('docker',['exec','kan135-b1-fixturedb','pg_isready','-U','supabase_admin','-d','kan135_fixture'],{encoding:'utf8',windowsHide:true});if(r.status===0){ready=true;break;}await new Promise(r=>setTimeout(r,500));}
if(!ready)throw Error('Database not ready');
await new Promise(r=>setTimeout(r,2000));
const metadata=d(['exec','kan135-b1-fixturedb','psql','-X','-U','supabase_admin','-d','kan135_fixture','-Atq','-c',"SELECT json_build_object('database',current_database(),'version',version(),'auth',to_regnamespace('auth'),'extensions',to_regnamespace('extensions'),'roles',(SELECT json_agg(rolname) FROM pg_roles WHERE rolname IN ('postgres','anon','authenticated','service_role','supabase_auth_admin')))" ]);
const curl=d(['exec','kan135-b1-fixturedb','bash','-c','command -v curl || true']);
writeFileSync(dir+'/manual-db-start.json',JSON.stringify({ready,metadata:JSON.parse(metadata),curl},null,2));console.log(metadata+'\ncurl='+curl);
