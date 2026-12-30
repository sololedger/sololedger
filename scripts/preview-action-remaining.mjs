import http from 'node:http'
import {mkdir,writeFile} from 'node:fs/promises'
import {buildRemainingPreview} from './action-remaining-harness.mjs'
const {html,csp,scenes,files}=await buildRemainingPreview(),dir='coverage/kan153-4D/preview-'+new Date().toISOString().replaceAll(':','-')
await mkdir(dir,{recursive:true});await writeFile(dir+'/index.html',html);for(const [name,source]of Object.entries(scenes))await writeFile(dir+'/'+name+'.html',source)
for(const [name,source]of Object.entries(files))await writeFile(dir+'/'+name,source)
if(!process.argv.includes('--build-only'))http.createServer((req,res)=>{const body=req.url==='/'?html:scenes[req.url.slice(1)]||files[req.url.slice(1)];if(!body){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':req.url.endsWith('.pdf')?'application/pdf':req.url.endsWith('.sie')?'text/plain; charset=utf-8':'text/html; charset=utf-8','Content-Security-Policy':csp,'Cache-Control':'no-store'});res.end(body)}).listen(3170,'127.0.0.1',()=>console.log('KAN-153 4D synthetic http://127.0.0.1:3170/ · '+dir))
