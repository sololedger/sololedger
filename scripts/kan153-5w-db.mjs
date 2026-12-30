import assert from 'node:assert/strict';import fs from 'node:fs';import{randomUUID}from'node:crypto';
import{loadTarget,q,j,auth,call,saveNew,identitySql}from'./kan153-5d-db.mjs';
assert.equal(process.env.SOLOLEDGER_KAN153_5W_GO,'annual-review-implementation');
const t=loadTarget();assert.equal(t.m.database,'sololedger_kan153_5d_20261223_9eb8acbc');assert.equal(t.m.oid,'111848');assert.equal(t.m.marker,'KAN153 5D disposable synthetic only 9eb8acbc-97ac-4832-bf56-fbae9ad00e6d');
export const{m,read,query}=t;export{q,j,auth,call,saveNew,identitySql,randomUUID};
export function evidence(k){const d='coverage/kan153-5W/'+k+'-'+randomUUID();fs.mkdirSync(d,{recursive:true});return d}
export const rpc=(u,n,a={},ro=false)=>(ro?read:query)('BEGIN'+(ro?' READ ONLY':'')+';'+auth(u)+call(n,a)+'COMMIT;')[0];
export function fixture({net=100000,deduction='full',year=2026,period='open',count=1}={}){
 const u=randomUUID(),type='5w-'+u;query(`BEGIN;INSERT INTO auth.users(id,email) VALUES(${q(u)},${q(type+'@example.invalid')});UPDATE profiles SET company_name='KAN153 5W syntetiskt',vat_status='registered',domestic_sales_vat_treatment='taxable',default_deduction_entitlement=${q(deduction)},vat_period_type='year',vat_management_from='2025-01-01' WHERE id=${q(u)};INSERT INTO company_payment_account_roles(user_id,role,account_number) VALUES(${q(u)},'business_payment_account','1930'),(${q(u)},'owner_private_payment','2018');INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source) VALUES(${q(u)},${q(year+'-01-01')},${q(year+'-12-31')},'year','open','sololedger');COMMIT;`);
 const purchases=[];for(let i=0;i<count;i++){const p={date:year+'-09-15',description:'Syntetisk inventarie '+(i+1),supplier_country:'SE',idempotency_key:randomUUID(),payment_account_role:'owner_private_payment',vat_deduction_entitlement:deduction,booking_contract_version:'kan62-rule-contract-v1',expected_threshold_basis_amount:net,expected_prior_asset_ids:[],expected_reclassification_amount:0,gross_amount:Math.round(net*1.25*100)/100,vat_rate:25,connection_assessment:'standalone',acquisition_group_id:null,acquisition_group_name:null,connected_asset_ids:[],planned_group_basis_amount:null,useful_life_answer:'more_than_three_years_or_unknown'};purchases.push({p,result:rpc(u,'book_fixed_asset_acquisition_atomic',{p_payload:p})});}
 if(period!=='open')query(`UPDATE vat_periods SET status=${q(period)},closing_amount=0${period==='declared'?',declared_at=now()':''} WHERE user_id=${q(u)};`);
 return{u,year,purchases,net,deduction,period};
}
export const preview=(u,y=2026)=>rpc(u,'get_fixed_asset_depreciation_preview',{p_fiscal_year:y},true);
export const request=(s,review=false)=>({fiscal_year:s.fiscal_year,year_start:s.fiscal_year+'-01-01',year_end:s.fiscal_year+'-12-31',normal_calendar_year_confirmed:true,all_purchases_complete:true,expected_signature:s.signature,expected_amount:s.depreciation_amount,...(review?{review_version:1,expected_review:s.review}:{})});
export const confirm=(u,p)=>rpc(u,'book_fixed_asset_depreciation_checked',{p_payload:p});
export const receipt=(u,p)=>rpc(u,'get_fixed_asset_depreciation_receipt',{p_payload:p},true);
export const census=u=>read(`SELECT jsonb_build_object('tx',(SELECT count(*) FROM transactions WHERE user_id=${q(u)}),'journal',(SELECT count(*) FROM journal_entries WHERE user_id=${q(u)}),'runs',(SELECT count(*) FROM fixed_asset_depreciation_runs WHERE user_id=${q(u)}),'events',(SELECT count(*) FROM fixed_asset_events WHERE user_id=${q(u)}),'sequence',(SELECT last_ver_nr FROM ver_nr_sequences WHERE user_id=${q(u)}));`)[0];
