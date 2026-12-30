import http from 'node:http'
import { mkdir, writeFile } from 'node:fs/promises'
import { buildActionAvailabilityPreview } from './action-availability-harness.mjs'
const {html,csp}=await buildActionAvailabilityPreview()
const dir='coverage/kan153-4B/preview-'+new Date().toISOString().replaceAll(':','-')
await mkdir(dir,{recursive:true});await writeFile(dir+'/index.html',html)
if(!process.argv.includes('--build-only'))http.createServer((req,res)=>{
 if(req.url!=='/'){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':csp,'Cache-Control':'no-store'});res.end(html)
}).listen(3168,'127.0.0.1',()=>console.log('KAN-153 4B synthetic only http://127.0.0.1:3168/ · '+dir))
