import fs from 'node:fs'
import http from 'node:http'
import {randomUUID} from 'node:crypto'
import {buildAssetStatusPresentation} from './asset-status-presentation-harness.mjs'
const dir='coverage/kan153-8C1/preview-'+randomUUID(),port=3201
const artifact=await buildAssetStatusPresentation();fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(dir+'/index.html',artifact.html,{flag:'wx'});fs.writeFileSync(dir+'/artifact.json',JSON.stringify({...artifact,html:undefined},null,2),{flag:'wx'})
const server=http.createServer((req,res)=>{res.setHeader('Cache-Control','no-store');if(req.headers.host!==`127.0.0.1:${port}`||req.method!=='GET'||req.url!=='/'){res.writeHead(404);res.end();return}res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':artifact.csp});res.end(artifact.html)})
server.listen(port,'127.0.0.1',()=>console.log(JSON.stringify({status:'READY',url:`http://127.0.0.1:${port}/`,evidence:dir,databaseConnected:false})))
