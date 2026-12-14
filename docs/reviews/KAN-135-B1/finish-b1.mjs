import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync,cpSync} from 'node:fs';
import assert from 'node:assert/strict';
const root=process.cwd(),dir=root+'/test-results/kan135-step-b1-20261214',out=root+'/docs/reviews/KAN-135-B1';
function d(args,input){const r=spawnSync('docker',args,{input,encoding:'utf8',timeout:30000,windowsHide:true,maxBuffer:5e6});if(r.status!==0)throw Error('Docker operation failed: '+(r.stderr??'').slice(-500));return r.stdout.trim();}
const before=JSON.parse(readFileSync(dir+'/before-resources.json','utf8')),tests=JSON.parse(readFileSync(dir+'/test-result.json','utf8'));
assert.equal(tests.status,'PASS');
const sql=s=>d(['exec','-i','kan135-b1-fixturedb','psql','-X','-v','ON_ERROR_STOP=1','-U','postgres','-d','kan135_fixture','-Atq'],s);
assert.equal(sql('SELECT marker FROM kan135_verification.identity'),tests.marker);assert.equal(sql('SELECT system_identifier FROM pg_control_system()'),tests.cluster);
const pre=JSON.parse(sql("SELECT json_build_object('database',current_database(),'authUsers',(SELECT count(*) FROM auth.users),'syntheticAuthUsers',(SELECT count(*) FROM auth.users WHERE email IN ('kan135-b1-fresh@example.invalid','kan135-b1-upgrade@example.invalid')),'profiles',(SELECT count(*) FROM public.profiles),'identities',(SELECT count(*) FROM auth.identities),'sessions',(SELECT count(*) FROM auth.sessions),'refreshTokens',(SELECT count(*) FROM auth.refresh_tokens),'storageObjects',(SELECT count(*) FROM storage.objects),'postgresSuperuser',(SELECT rolsuper FROM pg_roles WHERE rolname='postgres'),'authInherit',(SELECT rolinherit FROM pg_roles WHERE rolname='supabase_auth_admin'))"));
assert.equal(pre.database,'kan135_fixture');assert.equal(pre.authUsers,2);assert.equal(pre.syntheticAuthUsers,2);assert.equal(pre.profiles,2);assert.equal(pre.storageObjects,0);assert.equal(pre.postgresSuperuser,false);assert.equal(pre.authInherit,false);
const networkName='kan135-b1-20261214-isolated',n=JSON.parse(d(['network','inspect',networkName]))[0];assert(n.Internal);assert.equal(n.Labels.purpose,'KAN135_B1_SYNTHETIC');
const names=['kan135-b1-auth','kan135-b1-storage','kan135-b1-fixturedb'];
const inventory=names.map(name=>JSON.parse(d(['inspect',name]))[0]);
for(const c of inventory){assert.equal(c.Config.Labels.purpose,'KAN135_B1_SYNTHETIC');assert.equal(Object.keys(c.HostConfig.PortBindings??{}).length,0);assert.equal(Object.keys(c.NetworkSettings.Networks).length,1);assert(c.NetworkSettings.Networks[networkName]);}
const newVolumes=inventory.flatMap(c=>c.Mounts.filter(m=>m.Type==='volume').map(m=>m.Name));assert(newVolumes.every(v=>!before.volumes.includes(v)));
// Approved removal of only resources newly created for this synthetic test. Database is in tmpfs.
for(const name of names)d(['rm','-f','-v',name]);
const empty=JSON.parse(d(['network','inspect',networkName]))[0];assert.equal(Object.keys(empty.Containers??{}).length,0);d(['network','rm',networkName]);
const after={containers:d(['ps','-a','--format','{{.ID}}|{{.Names}}|{{.Status}}']).split('\n'),volumes:d(['volume','ls','--format','{{.Name}}']).split('\n'),networks:d(['network','ls','--format','{{.Name}}']).split('\n')};
const canonical=a=>JSON.stringify([...a].map(x=>x.trim()).sort());
const preservation=Object.fromEntries(Object.keys(before).map(k=>[k,canonical(before[k])===canonical(after[k])]));
assert(Object.values(preservation).every(Boolean));
const cleanup={status:'PASS',preCleanup:pre,disposedOnlyNewResources:names,newVolumesRemoved:newVolumes,remainingNewContainers:0,remainingNewVolumes:0,remainingNewNetworks:0,databaseMemoryDisposed:true,existingResourcesPreserved:preservation,existingContainerCount:before.containers.length,existingVolumeCount:before.volumes.length,existingNetworkCount:before.networks.length,verifiedAt:new Date().toISOString()};
mkdirSync(out,{recursive:true});
writeFileSync(out+'/test-result.json',JSON.stringify(tests,null,2)+'\n');writeFileSync(out+'/cleanup.json',JSON.stringify(cleanup,null,2)+'\n');
const observations=JSON.parse(readFileSync(dir+'/observations.json','utf8'));
const diagnosis={status:'PASS',startError:'DbConnectError ECONNREFUSED 127.0.0.1:61322',supabaseCli:'2.119.0',dockerServer:'29.9.2',observations:observations.map(o=>({elapsedMs:o.elapsedMs,inspect:o.inspect,readiness:o.ready})),conclusion:'Database becomes ready inside container; NetworkSettings.Ports contains no published binding for 5432/tcp on the internal network; CLI uses unavailable host port 61322. Not a database startup crash. Temporary remedy bypasses host publication and CLI orchestration: isolated Docker services, docker exec psql and internal HTTP signup.',limits:['Exact Docker implementation reason for suppressed mapping not independently established','Loopback relay attempt caused a separate local bind conflict and was stopped','No reinstallation, version update, permanent setting, product or migration source change','Initial standalone platform needed postgres database ownership and Storage schema initialization','SQL files executed with LF transport; original source hashes retained; no guard weakened','Standalone SQL fixture uses transaction-only SUPERUSER/INHERIT prerequisites; original flags verified restored before normal Auth signup tests','Full application/restore verification outside scope'],finished:new Date().toISOString()};
writeFileSync(out+'/diagnosis.json',JSON.stringify(diagnosis,null,2)+'\n');
cpSync(root+'/supabase/tests/kan135_auth_profile_trigger.sql',out+'/existing-fixture.sql');
// Preserve the exact temporary test orchestration for review; generated secrets are never persisted by these files.
for(const name of ['test-b1.mjs','manual-b1.mjs','storage-b1.mjs','diagnose-b1.mjs','relay-b1.mjs','finish-b1.mjs'])cpSync(root+'/test-results/kan135-step-b-20261214/'+name,out+'/'+name);
writeFileSync(dir+'/after-resources.json',JSON.stringify(after,null,2));
console.log(JSON.stringify({tests:tests.tests.length,status:'PASS',cleanup}));
