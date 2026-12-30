import assert from'node:assert/strict';import fs from'node:fs';
import{fixture,evidence,query,auth,call,normalized,preview,request,saveNew}from'./kan153-5u-db.mjs';
const previous=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2])):null,dir=evidence('reference');
const cases=previous?.cases??['ordinary','periodized','future','vat','sale'].map(fixture);
const results=[];
for(const c of cases){const legacy=query('BEGIN;'+auth(c.u)+call('create_correction_transaction_atomic',{p_original_tx_id:c.target.transactionId})+'RESET ROLE;'+normalized(c.u)+'ROLLBACK;').at(-1);
 if(previous){assert.deepEqual(legacy,previous.results.find(x=>x.u===c.u).economic);const pl=preview(c.u,c.target);const reviewed=query('BEGIN;'+auth(c.u)+call('confirm_correction_review',request(c.target,pl))+'RESET ROLE;'+normalized(c.u)+'ROLLBACK;').at(-1);assert.deepEqual(reviewed,legacy)}
 results.push({u:c.u,scenario:c.scenario,economic:legacy});
}
saveNew(dir+'/result.json',{status:'PASS',cases,results,compared:!!previous});console.log(JSON.stringify({status:'PASS',references:cases.length,result:dir+'/result.json'}));
