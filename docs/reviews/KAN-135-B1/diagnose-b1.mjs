import {spawn,spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
const root=process.cwd(),dir=root+'/test-results/kan135-step-b1-20261214',project='kan135-b1-20261214',network=project+'-isolated';
const cli='C:/Users/Familjedator/AppData/Local/npm-cache/_npx/aa8e5c70f9d8d161/node_modules/@supabase/cli-windows-x64/bin/supabase.exe';
const run=(args)=>{const r=spawnSync('docker',args,{encoding:'utf8',timeout:15000,windowsHide:true,maxBuffer:10e6});return {status:r.status,out:r.stdout?.trim(),err:r.stderr?.trim()};};
const safe=s=>s.replace(/postgres(?:ql)?:\/\/[^\s"']+/g,'[REDACTED_CONNECTION]').replace(/eyJ[A-Za-z0-9_.-]+/g,'[REDACTED_JWT]').split('\n').filter(l=>!/(password|secret|token|key)\s*[:=]/i.test(l)).join('\n');
mkdirSync(dir+'/supabase',{recursive:true});
writeFileSync(dir+'/supabase/config.toml',readFileSync(root+'/test-results/kan135-step-b-20261214/supabase/config.toml','utf8').replace('kan135-b-20261214',project));
cpSync(root+'/test-results/kan135-step-b-20261214/supabase/migrations',dir+'/supabase/migrations',{recursive:true});
const before={containers:run(['ps','-a','--format','{{.ID}}|{{.Names}}|{{.Status}}']).out.split('\n'),volumes:run(['volume','ls','--format','{{.Name}}']).out.split('\n'),networks:run(['network','ls','--format','{{.Name}}']).out.split('\n')};
if(before.containers.some(l=>l.includes(project))||before.networks.includes(network))throw Error('Target exists');
writeFileSync(dir+'/before-resources.json',JSON.stringify(before,null,2));
if(run(['network','create','--internal','--opt','com.docker.network.bridge.host_binding_ipv4=127.0.0.1','--label','purpose=KAN135_B1_SYNTHETIC',network]).status!==0)throw Error('Network failed');
let stdout='',stderr='';const observations=[];
const child=spawn(cli,['start','--workdir',dir,'--network-id',network,'--exclude','realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor','--debug'],{windowsHide:true});
child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);
const started=Date.now();
const interval=setInterval(()=>{
 const name='supabase_db_'+project;
 const x=run(['inspect',name,'--format','{{json .State}}|{{json .NetworkSettings.Ports}}|{{json .NetworkSettings.Networks}}']);
 if(x.status===0){const ready=run(['exec',name,'pg_isready','-U','postgres','-h','127.0.0.1','-p','5432']);const logs=run(['logs','--tail','100',name]);observations.push({elapsedMs:Date.now()-started,inspect:safe(x.out),ready,logs:safe(logs.out+'\n'+logs.err)});writeFileSync(dir+'/observations.json',JSON.stringify(observations,null,2));}
},1000);
child.on('close',code=>{clearInterval(interval);const report={code,elapsedMs:Date.now()-started,stdout:safe(stdout),stderr:safe(stderr),observations:observations.length};writeFileSync(dir+'/startup-result.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));});
