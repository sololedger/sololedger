import fs from 'node:fs'
import assert from 'node:assert/strict'
import {read} from '../docs/reviews/KAN-157/local.mjs'
import {createHash} from 'node:crypto'
const local=read("SELECT jsonb_agg(jsonb_build_object('signature',oid::regprocedure::text,'definition',pg_get_functiondef(oid),'acl',proacl::text) ORDER BY oid::regprocedure::text) FROM pg_proc WHERE pronamespace='public'::regnamespace AND prokind='f';")[0]
fs.writeFileSync('docs/reviews/KAN-162/local-originals.json',JSON.stringify(local,null,2)+'\n')
const live=JSON.parse(fs.readFileSync('docs/reviews/KAN-162/live-fzxqiqenqjzhlyxxpvhg.json','utf8'))
const prod=JSON.parse(fs.readFileSync('docs/reviews/KAN-162/live-wbaxmuvudpnkvuliicuy.json','utf8'))
assert.deepEqual(live,prod)
for(const f of live){const old=local.find(x=>x.signature===f.signature);console.log(f.signature,old?.definition===f.definition?'EXACT local/live':'DIFF local/live',old?.acl===f.acl?'ACL exact':'ACL differs')}
const changed=new Map()
function edit(signature,from,to,all=false){
 const f=live.find(x=>x.signature===signature);let d=changed.get(signature)??f.definition
 assert(d.includes(from),signature+': anchor missing');if(!all)assert.equal(d.split(from).length,2,signature+': ambiguous anchor')
 d=all?d.replaceAll(from,to):d.replace(from,to);changed.set(signature,d)
}
const plan='periodized_booking_plan_v1(jsonb,jsonb)',rpc='book_periodized_transaction_atomic(jsonb)'
edit(plan,"BEGIN\n IF jsonb_typeof",`BEGIN
 -- KAN-162: explicit, narrow K1 case. Legacy receipts replay before this plan.
 IF p_payload->>'prepayment_basis' IS DISTINCT FROM 'single_unstarted_delivery' THEN
  RAISE EXCEPTION 'Bekräfta att hela förskottet gäller en enda ännu inte påbörjad leverans nästa år. Delbetalningar, leasing, ränta och försäkring över två år stöds inte här. Granska på nytt.' USING ERRCODE='23514';
 END IF;
 IF jsonb_typeof`)
edit(plan,'  IF v_future_date <= v_year_end THEN',`  IF extract(year from v_future_date) <> extract(year from v_original_date)+1 OR extract(day from v_future_date)<>1 THEN
    RAISE EXCEPTION 'Välj den månad nästa räkenskapsår då den enskilda leveransen eller tjänsten börjar.' USING ERRCODE='22023';
  END IF;
  IF v_future_date <= v_year_end THEN`)
edit(plan,'  v_needs_vat_lock :=',`  IF v_periodized_amount <= 5000 THEN
    RAISE EXCEPTION 'Förskott om högst 5 000 kr efter avdrag för avdragsgill moms kostnadsförs enligt K1. Använd vanlig kostnadsbokning. Delbetalningar måste bedömas tillsammans och stöds inte här.' USING ERRCODE='23514';
  END IF;
  IF left(v_debit_account,1) NOT IN ('4','5','6') OR left(v_debit_account,2)='63' OR v_debit_account='5615' THEN
    RAISE EXCEPTION 'Detta konto kräver separat bedömning och stöds inte för automatiskt leverantörsförskott.' USING ERRCODE='23514';
  END IF;
  v_needs_vat_lock :=`)
// Year boundary is still validated separately. Only payment/VAT/journal dates move.
edit(plan,"'booking_date',v_year_end","'booking_date',v_original_date",true)
edit(plan,"'date',v_year_end","'date',v_original_date",true)
edit(plan,'        v_year_end\n','        v_original_date\n',true)
edit(rpc,'ARRAY[v_year_end]','ARRAY[v_original_date]',true)
edit(rpc,'v_year_end BETWEEN','v_original_date BETWEEN',true)
edit(rpc,'        v_year_end\n','        v_original_date\n',true)
edit(rpc,"    v_year_end,\n    '[Periodisering 1/2] '","    v_original_date,\n    '[Periodisering 1/2] '")
// preview uses booking_date from the shared plan, so its existing local variable
// already selects payment's VAT context. Its function body remains unchanged.
let sql='-- KAN-162 / 157-09. Payment and VAT on payment date, cost on delivery next year.\n-- Forward only; no updates of historical journals, receipts or customer data.\n'
for(const [signature,d] of changed){
 const original=live.find(x=>x.signature===signature)
 sql+=`DO $pre$ BEGIN IF md5(pg_get_functiondef('${signature}'::regprocedure)) <> '${createHash('md5').update(original.definition).digest('hex')}' THEN RAISE EXCEPTION 'Stale KAN-162 preimage: ${signature}'; END IF; END $pre$;\n${d};\n`
}
fs.writeFileSync('supabase/migrations/20270102075647_kan162_prepaid_payment_date.sql',sql)
