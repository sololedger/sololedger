import assert from'node:assert/strict';import fs from'node:fs';import{createHash}from'node:crypto';import ts from'typescript';
import{readResponse}from'./vercel.mjs';
const root='coverage/kan158-staging',dir=root+'/client-diagnosis',initial=JSON.parse(fs.readFileSync(dir+'/initial-resources.json')),prior=JSON.parse(fs.readFileSync(root+'/stopped-state.json'));
assert.equal(prior.stagingCheckpoint,'7c1314b48891df124d501731fb4914682ea30522');assert.equal(prior.deployment.id,'dpl_E8qrEas58awwopgiSTmEX1RDRTou');
const hit=initial.resources.filter(r=>r.asciiTextFound);assert.equal(hit.length,1);
const chunk=hit[0],bytes=fs.readFileSync(dir+'/'+chunk.sha256+'.js'),source=bytes.toString();assert.equal(createHash('sha256').update(bytes).digest('hex'),chunk.sha256);
// Parse JavaScript literals; do not execute fetched code. The AST decodes
// hexadecimal/unicode string escapes exactly as a browser parser does.
const ast=ts.createSourceFile('delivered.js',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS),literals=[];
function walk(n){if(ts.isStringLiteral(n)||ts.isNoSubstitutionTemplateLiteral(n)||n.kind===ts.SyntaxKind.TemplateHead||n.kind===ts.SyntaxKind.TemplateMiddle||n.kind===ts.SyntaxKind.TemplateTail)literals.push(n.text);ts.forEachChild(n,walk)}walk(ast);
assert.equal(chunk.exactOldProbeFound,false);assert(source.includes('inventarieregler f\\xf6r'));
assert(literals.includes('SoloLedger saknar verifierade inventarieregler för '));
assert(literals.includes('. Inga belopp visas. Inköp och avskrivning är spärrade tills årsregeln har lagts till. Kontakta support.'));
const unique=readResponse(prior.deployment.url,chunk.path);assert.deepEqual(unique.body,bytes,'Alias chunk differs from the exact approved unique deployment');
const result={status:'PASS',sha:prior.stagingCheckpoint,stagingSupabase:'fzxqiqenqjzhlyxxpvhg',deployment:prior.deployment,alias:prior.alias,
 diagnosis:{cause:'Original extra probe searched for literal UTF-8 Swedish text; the delivered JavaScript encodes ö/å/ä as hexadecimal escapes such as \\xf6. Module was present in one of 10 initial Next.js chunks.',productDefect:false,codeSplittingConsidered:true,initialChunkCount:initial.resources.length,foundInInitialChunk:true,rawOriginalProbeMatched:false,decodedJavaScriptLiteralsMatch:true,parser:'TypeScript JavaScript AST; no fetched code execution',resource:chunk.path,sha256:chunk.sha256,bytes:bytes.length,aliasUniqueDeploymentByteParity:true},
 approvedIdentityAndSupabaseChecksReused:true,newDeployment:false,productChanged:false,databaseWrites:0};
fs.writeFileSync(root+'/deployment-verification.json',JSON.stringify(result,null,2)+'\n',{flag:'wx'});fs.writeFileSync('docs/reviews/KAN-158/client-diagnosis.json',JSON.stringify(result,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({status:'PASS',cause:result.diagnosis.cause,decodedTextVerified:true,sha:result.sha,chunk:chunk.path,chunkSha256:chunk.sha256,exactDeploymentByteParity:true,productDefect:false},null,2));
