import http from 'node:http'
import {mkdir,writeFile} from 'node:fs/promises'
import {buildAdminPresentation} from './admin-presentation-harness.mjs'
import {protocolApp,protocolMocks} from '../tests/fixtures/adminDeleteProtocol.mjs'
const {html,csp}=await buildAdminPresentation({app:protocolApp,mocks:protocolMocks})
await mkdir('coverage/kan153-2D',{recursive:true})
await writeFile('coverage/kan153-2D/index.html',html)
if(!process.argv.includes('--build-only'))http.createServer((req,res)=>{
if(req.url!=='/'){res.writeHead(404);res.end();return}
res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':csp,'Cache-Control':'no-store'});res.end(html)
}).listen(3164,'127.0.0.1',()=>console.log('KAN-153 2D synthetic only http://127.0.0.1:3164/'))
