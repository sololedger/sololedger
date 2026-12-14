import {spawn,spawnSync} from 'node:child_process';
import net from 'node:net';
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
const dir=process.cwd()+'/test-results/kan135-step-b1-20261214',project='kan135-b1-20261214',db='supabase_db_'+project;
const run=a=>spawnSync('docker',a,{encoding:'utf8',timeout:15000,windowsHide:true,maxBuffer:2e6});
const network=JSON.parse(run(['network','inspect',project+'-isolated']).stdout)[0];
if(!network.Internal||network.Labels.purpose!=='KAN135_B1_SYNTHETIC'||Object.keys(network.Containers??{}).length)throw Error('Network identity guard');
const servers=[],bridges=new Set();let connections=0;
for(const [port,host,target] of [[61322,'127.0.0.1',5432],[61321,'supabase_kong_'+project,8000]]){
 const server=net.createServer(socket=>{
  connections++;
  const command=`exec 3<>/dev/tcp/${host}/${target}; cat <&3 & relay_pid=$!; cat >&3; kill $relay_pid 2>/dev/null; wait $relay_pid 2>/dev/null`;
  const p=spawn('docker',['exec','-i',db,'bash','-c',command],{windowsHide:true});bridges.add(p);
  socket.pipe(p.stdin);p.stdout.pipe(socket);p.stderr.on('data',()=>{});
  p.stdin.on('error',()=>socket.destroy());p.on('error',()=>socket.destroy());p.on('close',()=>{bridges.delete(p);socket.destroy();});socket.on('error',()=>p.kill());socket.on('close',()=>p.kill());
 });
 await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve));servers.push(server);
}
const cli='C:/Users/Familjedator/AppData/Local/npm-cache/_npx/aa8e5c70f9d8d161/node_modules/@supabase/cli-windows-x64/bin/supabase.exe';
let out='',err='';
const child=spawn(cli,['start','--workdir',dir,'--network-id',project+'-isolated','--exclude','realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor'],{windowsHide:true});
child.stdout.on('data',b=>out+=b);child.stderr.on('data',b=>err+=b);
child.on('close',code=>{
 const result={code,connections,loopbackOnly:true,transport:'Docker exec stdin/stdout; contents neither inspected nor logged',error:code===0?null:out.replace(/eyJ[A-Za-z0-9_.-]+/g,'[REDACTED]').replace(/postgres(?:ql)?:\/\/[^\s"']+/g,'[REDACTED]').slice(-2500),diagnostic:err.split('\n').filter(l=>!/secret|password|token|key|postgresql:\/\//i.test(l)).slice(-20)};
 writeFileSync(dir+'/relay-startup-result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 if(code!==0){for(const s of servers)s.close();for(const p of bridges)p.kill();process.exitCode=1;clearInterval(stopTimer);}
});
const stopTimer=setInterval(()=>{if(existsSync(dir+'/STOP-RELAY')){for(const s of servers)s.close();for(const p of bridges)p.kill();clearInterval(stopTimer);writeFileSync(dir+'/relay-stopped.json',JSON.stringify({stopped:true,connections}));}},1000);
