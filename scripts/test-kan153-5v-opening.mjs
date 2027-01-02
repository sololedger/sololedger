import assert from'node:assert/strict';import{build}from'esbuild';
import{m,read,query,evidence,fixtureText,source,parser,q,saveNew,rpc,register,census}from'./kan153-5v-db.mjs';
const b=await build({entryPoints:['src/lib/sieOpeningReview.ts'],bundle:true,write:false,platform:'node',format:'esm'}),{buildSieOpeningReview,sieStoredAmount}=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'));
const dir=evidence('opening'),checks=[];
const scenarios=['no-ib','balanced','bridge','debit-bridge','existing-2019'];
const extras=[['tolerance-exact','100.005','-100','0'],['tolerance-beyond','100.0051','-100','-0.0051'],['round-half','1.005','-1.005',null],['binary-half','1.015','-1.015',null],['large','123456789012.345','-123456789012.345',null]];
// KAN-163: retain the old rounding reproductions, now assert rejection before
// receipt/DB writes. Rounding helper parity below remains historical presentation.
for(const [name,debit,credit,result] of extras){const text=source('no-ib').replace('#VER A 1',`#IB 0 1930 ${debit}\n#IB 0 2010 ${credit}${result===null?'':`\n#RES -1 8999 ${result}`}\n#VER A 1`);assert(parser.parseSieFile(text,{strictImport:true}).errors.length>0,name);checks.push({name,rejected:true})}
for(const name of scenarios){
 const e=extras.find(x=>x[0]===name),text=e?source('no-ib').replace('#VER A 1',`#IB 0 1930 ${e[1]}\n#IB 0 2010 ${e[2]}${e[3]===null?'':`\n#RES -1 8999 ${e[3]}`}\n#VER A 1`):source(name),parsed=parser.parseSieFile(text,{strictImport:true});assert.deepEqual(parsed.errors,[]);
 const display=buildSieOpeningReview(parsed),f=await fixtureText(text),actual=read(`SELECT jsonb_agg(jsonb_build_object('account_number',e.account_number,'debit',e.debit,'credit',e.credit,'description',e.description,'date',e.date) ORDER BY e.account_number,e.description) FROM journal_entries e JOIN transactions t ON t.id=e.transaction_id WHERE e.user_id=${q(f.u)} AND t.source='sie_opening_balance';`)[0];
 if(!display)assert.equal(actual,undefined);else{const expected=display.rows.map(({bridge,...x})=>({...x,date:display.date})).sort((a,b)=>a.account_number.localeCompare(b.account_number)||a.description.localeCompare(b.description));assert.deepEqual(actual,expected,name);assert.equal(display.debit,Number(actual.reduce((n,r)=>n+r.debit,0).toFixed(2)));assert.equal(display.credit,Number(actual.reduce((n,r)=>n+r.credit,0).toFixed(2)))}
 const r=await register(f.u,text),before=census(f.u);let duplicate=false;try{rpc(f.u,'import_sie_batch',{p_payload:{receipt_id:r.id}})}catch(e){duplicate=/23505|redan|duplicate|dubblett|avvisades/i.test(e.message)}assert(duplicate,'same canonical file denied');assert.deepEqual(census(f.u),before);checks.push({name,display,actual,duplicateDenied:true});console.log('PASS SQL numeric + duplicate '+name);
}
for(const n of[0,0.005,0.0051,-0.005,1.005,1.015,1000000000.005]){const db=read(`SELECT jsonb_build_object('n',${n}::numeric(15,2));`)[0].n;assert.equal(sieStoredAmount(n),db)}
saveNew(dir+'/result.json',{status:'PASS',checks,identity:m});console.log(JSON.stringify({status:'PASS',groups:checks.length+1,result:dir+'/result.json'}));
