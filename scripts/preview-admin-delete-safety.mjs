import {mkdir,writeFile} from 'node:fs/promises'
import http from 'node:http'
import {buildAdminPresentation} from './admin-presentation-harness.mjs'
import {safetyApp,safetyMocks} from '../tests/fixtures/adminDeleteSafety.mjs'

const {html,csp}=await buildAdminPresentation({app:safetyApp,mocks:safetyMocks})
await mkdir('coverage/kan153-admin',{recursive:true})
await writeFile('coverage/kan153-admin/index.html',html)
if(!process.argv.includes('--build-only')) {
 http.createServer((req,res)=>{
  if(req.url!=='/'){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':csp})
  res.end(html)
 }).listen(3163,'127.0.0.1',()=>console.log('KAN-153 actual Admin, synthetic transport only: http://127.0.0.1:3163/'))
}
