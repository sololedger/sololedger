import http from 'node:http'
import {mkdir,writeFile} from 'node:fs/promises'
import {buildSettingsPreview} from './action-settings-harness.mjs'
const {html,csp}=await buildSettingsPreview(),dir='coverage/kan153-4C1/preview-'+new Date().toISOString().replaceAll(':','-')
await mkdir(dir,{recursive:true});await writeFile(dir+'/index.html',html)
if(!process.argv.includes('--build-only'))http.createServer((req,res)=>{if(req.url!=='/'){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':csp,'Cache-Control':'no-store'});res.end(html)}).listen(3169,'127.0.0.1',()=>console.log('KAN-153 4C.1 synthetic http://127.0.0.1:3169/ · '+dir))
