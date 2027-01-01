// Oberoende belopp i kronor. Kör med Node 24 från reporoten. Inga ändringar av tid eller årsspärrar.
import assert from 'node:assert/strict'
import {build} from 'esbuild'
import {read,run,q,j,auth,uuid,postSynthetic2026} from './local.mjs'
import {calculateDashboard} from '../../../src/lib/calculations.ts'
import {calculateVatReportFromLoadedRows} from '../../../src/lib/vatReportService.ts'
const b=await build({entryPoints:['src/lib/neSourceSnapshot.ts'],bundle:true,write:false,platform:'node',format:'esm'})
const {validateNeSourceSnapshot}=await import('data:text/javascript;base64,'+Buffer.from(b.outputFiles[0].text).toString('base64'))
const [clock]=read("select jsonb_build_object('year',extract(year from clock_timestamp() at time zone 'Europe/Stockholm'));")
function setup(y,quarter=false){
  const u=uuid(),v=uuid(),other=uuid(),cats={deposit:uuid(),withdraw:uuid(),sale:uuid(),expense:uuid(),insurance:uuid()}
  const types=[['deposit',1930,2018],['withdraw',2013,1930],['sale',1930,3010],['expense',6110,1930],['insurance',6310,1930]]
  const start=y+'-01-01',end=y+'-12-31'
  const periods=quarter?[[uuid(),'07-01','09-30'],[v,'10-01','12-31']]:[[v,'01-01','12-31']]
  const seed=`INSERT INTO auth.users(id,email) values(${q(u)},${q(u+'@example.invalid')}),(${q(other)},${q(other+'@example.invalid')});
    UPDATE profiles SET company_name='KAN157 syntetisk',vat_status='registered',domestic_sales_vat_treatment='taxable',
    default_deduction_entitlement='full',vat_period_type='${quarter?'quarter':'year'}',vat_management_from='${start}',foreign_purchase_reporting='not_required' WHERE id='${u}';
    INSERT INTO company_payment_account_roles(user_id,role,account_number) VALUES('${u}','business_payment_account','1930');
    INSERT INTO storage.objects(bucket_id,name,owner_id,metadata) VALUES ${['a','b'].map(n=>`('attachments','${u}/${n}.pdf','${u}','{"synthetic":true}')`).join(',')};
    INSERT INTO accounts(id,user_id,name,debit_account,credit_account,hidden_from_new_booking) VALUES
    ${types.map(([k,a,b])=>`('${cats[k]}','${u}','KAN157 ${k}','${a}','${b}',false)`).join(',')};
    INSERT INTO vat_periods(id,user_id,period_start,period_end,period_type,status,source) VALUES
    ${periods.map(([id,a,b])=>`('${id}','${u}','${y}-${a}','${y}-${b}','${quarter?'quarter':'year'}','open','sololedger')`).join(',')};
    ${auth(u)}`
  const book=(k,amount,date,vat_rate=0,future_date)=> {
    const p={date,amount,type:cats[k],description:'KAN157 '+k,vat_rate,input_vat_deduction_entitlement:'profile_default',file_url:null,future_date}
    const preview=future_date?'preview_periodized_booking':'preview_ordinary_booking'
    const fn=future_date?'book_periodized_transaction_atomic':'book_transaction_atomic'
    return `SELECT ${fn}(${j(p)} || jsonb_build_object('review_version',1,'expected_review',${preview}(${j(p)}),'idempotency_key','${uuid()}'));`
  }
  return {u,v,other,seed,book,start,end}
}
function verify(actual,expected){for(const [k,n] of Object.entries(expected))assert.equal(actual[k],n,k)}
function clean(u,other){assert.deepEqual(read(`select jsonb_build_object('n',count(*)) from auth.users where id in ('${u}','${other}');`),[{n:0}])}
const journal=`SELECT jsonb_build_object('journalRows',(select jsonb_agg(to_jsonb(a)) from journal_entries a where user_id=auth.uid()),
 'transactions',(select jsonb_agg(to_jsonb(a)) from transactions a where user_id=auth.uid()),'vatV2Snapshots','[]'::jsonb);`
function annual(y){
  const recheck=process.argv[2]==='--recheck' && y===2026
  const fixture=setup(y)
  const {v,seed,other,book,start,end}=fixture
  const u=recheck?'c4c06398-1b59-45f8-925b-87653c793f7a':fixture.u,n=y+1
  const customer={invoice_number:'K157',customer_name:'Syntetisk kund',customer_country:'SE',currency:'SEK',invoice_date:y+'-12-20',service_date:y+'-12-19',due_date:n+'-01-15',gross_amount:1250,vat_treatment:'taxable',vat_rate:25,attachment_url:u+'/a.pdf',idempotency_key:uuid()}
  const supplier={action:'book',supplier_name:'Syntetisk leverantör',supplier_identity:'5561234567',invoice_number:'L157',invoice_date:y+'-12-21',received_date:y+'-12-22',fiscal_year:y,country:'SE',currency:'SEK',invoice_kind:'ordinary_expense',gross_amount:625,vat_rate:25,invoice_vat:125,deduction:'full',expense_account:'6110',wholly_unpaid:true,delivered_in_year:true,not_previously_booked:true,not_credit_or_partial:true,attachment_path:u+'/b.pdf'}
  const lock=recheck || process.argv[2]==='--lock-2026' && y===2026
  if(lock)assert(clock.year>y)
  const sql=seed+book('deposit',10000,y+'-02-01')+book('sale',2500,y+'-04-04',25)+book('withdraw',500,y+'-05-01')+
  book('insurance',6000,end,0,n+'-01-01')+`
  DO $invoices$ DECLARE a jsonb; r jsonb; s jsonb; p jsonb; BEGIN
    a:=create_customer_invoice_atomic(${j(customer)});
    IF a->>'invoice_id' IS NULL THEN RAISE EXCEPTION 'customer %',a;END IF;
    r:=book_customer_invoice_year_end_receivable_atomic((a->>'invoice_id')::uuid,${y},'${uuid()}');
    IF r->>'transaction_id' IS NULL THEN RAISE EXCEPTION 'receivable %',r;END IF;
    p:=${j(supplier)};
    s:=manage_supplier_year_end_invoice(p||jsonb_build_object('request_key','${uuid()}','review_version',1,'expected_review',preview_supplier_year_end_review(p)));
    IF s->>'transaction_id' IS NULL THEN RAISE EXCEPTION 'supplier %',s;END IF;
    PERFORM set_config('kan157.customer',a->>'invoice_id',true);
    PERFORM set_config('kan157.supplier',s->>'invoice_id',true);
  END $invoices$;
  ${journal}
  SELECT close_vat_period_atomic('${v}');
  SELECT close_vat_period_atomic('${v}');
  -- LOCK_BOUNDARY
  SELECT get_ne_source_snapshot(${y});
  SELECT settle_customer_invoice_receivable_atomic(current_setting('kan157.customer')::uuid,'${n}-01-15','${uuid()}');
  SELECT manage_supplier_year_end_invoice(jsonb_build_object('action','pay','request_key','${uuid()}','invoice_id',current_setting('kan157.supplier'),'payment_date','${n}-01-20','paid_amount',625));
  SELECT get_ne_source_snapshot(${n});
  SELECT jsonb_object_agg(account_number,balance) FROM get_cumulative_account_balances('${end}');
  SELECT jsonb_object_agg(account_number,balance) FROM get_period_account_balances('${n}-01-01','${n}-12-31');
  ${journal}
  SET CONSTRAINTS ALL IMMEDIATE;
  RESET ROLE; ${auth(other)}
  SELECT jsonb_build_object('otherRows',(SELECT count(*) FROM journal_entries WHERE user_id='${u}'),'otherInvoices',(SELECT count(*) FROM customer_invoices WHERE user_id='${u}'));`
  let out
  if(!lock){out=run(sql);clean(u,other)}
  else {
    const [before,after]=sql.split('-- LOCK_BOUNDARY')
    assert(after && before.includes(u) && before.includes('close_vat_period_atomic'))
    // Kör först alla ekonomiska assertions med återställning innan separat bokslutsprov.
    let first=[]
    if(!recheck){
    first=postSynthetic2026(before,u,other)
    console.log('Ny lokal syntetisk 2026-kohort',u)
    const [result]=run(auth(u)+'SELECT close_year_atomic(2026);SELECT get_ne_source_snapshot(2026);')
    assert(result && result.success!==false)
    // Själva årslåset publiceras bara i den lokala syntetdatabasen.
    assert.equal(postSynthetic2026(auth(u)+'SELECT close_year_atomic(2026);',u,other,true).length,1)
    }
    assert.deepEqual(read("SELECT jsonb_build_array(count(*)) FROM auth.users WHERE id="+q(u)+" AND email=id::text||'@example.invalid';"),[[1]])
    const [persisted]=read('BEGIN READ ONLY;'+auth(u)+'SELECT get_ne_source_snapshot(2026);ROLLBACK;')
    assert(persisted.year_lock?.id && persisted.year_lock.closed_at)
    const [old,now]=run(auth(u)+after.split('SELECT settle_customer')[0]+'SELECT get_ne_source_snapshot(2027);')
    assert.equal(old.year_lock.id,persisted.year_lock.id)
    // Båda avslagen provas i egna återställda transaktioner på syntetägaren.
    for(const [sql,pattern] of [
      ['SELECT close_year_atomic(2026);',/redan låst/],
      [`SELECT preview_ordinary_booking(jsonb_build_object('type',(select id from accounts where user_id=auth.uid() and name='KAN157 deposit'),'description','Syntetisk extrarad','date','2026-02-01','amount',10,'vat_rate',0,'input_vat_deduction_entitlement','profile_default','file_url',null));`,/2026 är låst/]
    ])assert.throws(()=>run(auth(u)+sql),pattern)
    console.log('Nytt lås och sen bokningsplan avvisade')
    verify(validateNeSourceSnapshot(now,u,n).openingBalances,{'1930':6000,'1510':1250,'1790':6000,'2440':-625,'2650':-625})
    const reconnect=`SELECT set_config('kan157.customer',(SELECT id::text FROM customer_invoices WHERE user_id=auth.uid()),true);
      SELECT set_config('kan157.supplier',(SELECT id::text FROM supplier_year_end_invoices WHERE user_id=auth.uid()),true);`
    if(recheck) first=run(auth(u)+journal+"SELECT jsonb_build_object('closing_amount',closing_amount) FROM vat_periods WHERE user_id=auth.uid() AND period_end='2026-12-31';")
    out=[...first,...run(auth(u)+reconnect+after)]
  }
  const [deposit,sale,withdraw,premium]=out
  const [rows,close,again]=recheck?out:out.slice(4)
  const [source,received,paid,next,ub,annualRows,final,isolation]=out.slice(-8)
  for(const a of recheck?[received,paid]:[deposit,sale,withdraw,premium,received,paid])assert(a.success,JSON.stringify(a))
  if(!recheck)assert.equal(again.closing_transaction_id,close.closing_transaction_id)
  if(!recheck)assert(again.already_closed)
  const vat=calculateVatReportFromLoadedRows({userId:u,startDate:start,endDate:end,rows})
  assert.equal(vat.status,'ready')
  verify(vat.report.fields,{'05':3000,'10':750,'48':125,'49':625})
  assert.equal(Number(close.closing_amount),625)
  const cur=validateNeSourceSnapshot(source,u,y),after=validateNeSourceSnapshot(next,u,n)
  assert.equal(!!source.year_lock,lock)
  verify(cur.report,{B7:1250,B8:6000,B9:6000,B10_total:12000,B14:625,B15:625,R1:3000,R6:500,R11:2500})
  verify(after.report,{B7:0,B8:0,B9:6625,B10_total:6000,B14:625,B15:0,R1:0,R6:6000,R11:-6000})
  // Kontroll av presentationsberäkningen med explicit vald reserv 30 procent.
  const dashboard=calculateDashboard(cur.calculationSources.annualBalances,30,
    {utgaendeMoms:750,ingaendeMoms:125,momsNetto:625,manualReviewRequired:false,manualReviewMessage:null})
  verify(dashboard,{intakter:3000,kostnader:500,bokfortResultat:2500,bankSaldo:6000,skattReserv:750})
  const closing={'1510':1250,'1790':6000,'1930':6000,'2013':500,'2018':-10000,'2440':-625,'2650':-625}
  verify(ub,{...closing,'3010':-3000,'6110':500})
  verify(after.openingBalances,closing)
  verify(annualRows,{'1510':-1250,'1790':-6000,'1930':625,'2440':625,'6310':6000})
  assert.equal(final.transactions.length,10)
  for(const tx of final.transactions){
    const lines=final.journalRows.filter(r=>r.transaction_id===tx.id)
    assert(lines.length>=2 && lines.every(r=>r.user_id===u && r.date===tx.date))
    assert.equal(lines.reduce((s,r)=>s+r.debit-r.credit,0),0)
  }
  verify(isolation,{otherRows:0,otherInvoices:0})
  console.log({y,locked:!!source.year_lock,vat:close.closing_amount,profit:cur.report.R11,equity:cur.report.B10_total,nextBank:after.report.B9,nextProfit:after.report.R11,rows:final.journalRows.length})
}
if(['--lock-2026','--recheck'].includes(process.argv[2]))annual(2026)
else if(process.argv[2]==='--edges') boundaries()
else {annual(2025);annual(2026)}
function boundaries(){
  const {seed,book,u,other}=setup(2026,true)
  const [p,entries]=run(seed+book('expense',7500,'2026-09-15',25,'2027-01-01')+journal)
  assert(p.success)
  const lines=entries.journalRows.map(e=>[e.date,e.account_number,e.debit-e.credit]).sort()
  console.log('Betalt 15 september',lines)
  assert.deepEqual(lines,[['2026-12-31','1790',6000],['2026-12-31','1930',-7500],['2026-12-31','2641',1500],['2027-01-01','1790',-6000],['2027-01-01','6110',6000]])
  clean(u,other)
  const f=setup(2026)
  const [buy,cancel,ledger]=run(f.seed+f.book('expense',1250,'2026-12-01',25)+`
    RESET ROLE;
    INSERT INTO vat_periods(user_id,period_start,period_end,period_type,status,source)
    VALUES('${f.u}','2027-01-01','2027-12-31','year','open','sololedger');
    ${auth(f.u)}
    SELECT create_correction_transaction_atomic((select id from transactions where user_id=auth.uid()));
    ${journal}`)
  // Separat historiskt par, ingen ändring av klockan. Speglingen är en journalfixtur.
  const rev=uuid()
  const [,pair]=run(f.seed+f.book('expense',1250,'2026-12-01',25)+`
    RESET ROLE;
    INSERT INTO transactions(id,user_id,date,description,amount,type,vat_rate,booked,source)
    VALUES('${rev}','${f.u}','2026-12-02','Syntetisk spegling',1250,'manual',25,true,'manual');
    INSERT INTO journal_entries(transaction_id,user_id,date,description,ver_nr,account_number,debit,credit)
    SELECT '${rev}',user_id,'2026-12-02','Syntetisk spegling',2,account_number,credit,debit FROM journal_entries WHERE user_id='${f.u}';
    ${auth(f.u)}
    ${journal}
    DO $zero$ BEGIN
      PERFORM preview_vat_action_review('close',jsonb_build_object('p_vat_period_id','${f.v}'));
      RAISE EXCEPTION 'expected zero rejection';
    EXCEPTION WHEN check_violation THEN IF SQLERRM NOT LIKE '%redan noll%' THEN RAISE;END IF; END $zero$;`)
  assert(buy.success && cancel.success,JSON.stringify(cancel))
  console.log('Rättat köp över årsskiftet',ledger.journalRows.filter(e=>e.account_number==='2641').map(r=>[r.date,r.debit-r.credit]))
  const tax=pair.journalRows.filter(e=>e.account_number==='2641')
  assert.deepEqual(tax.map(e=>e.debit-e.credit).sort(),[-250,250])
  console.log('Nollpar, momsavslut nekat',tax.map(e=>[e.date,e.debit-e.credit]))
  const [sale,expense,vat]=run(f.seed+f.book('sale',125,'2026-01-12',25)+f.book('expense',24.50,'2026-03-05',25)+`SELECT close_vat_period_atomic('${f.v}');`)
  assert(sale.success&&expense.success)
  assert.equal(Number(vat.closing_amount),20.1)
  console.log('Momsavslut med ören',vat.closing_amount)
  clean(f.u,f.other)
  const a=setup(2027)
  const [d,preview]=run(a.seed+a.book('deposit',100,'2027-01-01')+`
   DO $missing$ BEGIN PERFORM get_tax_rule_parameters_for_year(2027); RAISE EXCEPTION '2027 finns';
   EXCEPTION WHEN check_violation THEN IF SQLERRM NOT LIKE '%2027%' THEN RAISE; END IF;END $missing$;
   SELECT get_fixed_asset_depreciation_preview(2027);`)
  assert.equal(d.success,true)
  assert.equal(preview.status,'blocked')
  assert.match(preview.reason,/2027/)
  console.log('Insättning 2027',d.success,'avskrivning',preview)
  clean(a.u,a.other)
  const eu=setup(2026)
  const base=128.14
  const euPayload={date:'2026-12-29',description:'KAN157 EU',treatment_code:'EU_SERVICE_REVERSE_CHARGE',calculation_rate:25,deduction_entitlement:'full',taxable_base:base,acquisition_base_field:'21',output_vat_report_field:'30',deductible_input_vat_report_field:'48',payment_account_role:'business_payment_account',rule_version:'vat-rules-v1',facts_version:'vat-facts-v1',file_url:null,business_facts:{schemaVersion:'vat-v2-business-facts-v1',supplierCountry:'IE',customerCountry:'SE',purchaseClassification:'software_subscription_service',goodsOrService:'service',supplierVatCharged:'no',calculationRate:25,taxableBase:base,currency:'SEK',deductionEntitlement:'full',deductionEntitlementSource:'company_profile_default'}}
  const attempt=vat=>eu.seed.replace("foreign_purchase_reporting='not_required'","foreign_purchase_reporting='required'")+`SELECT preview_foreign_booking(${j({...euPayload,output_vat_amount:vat,deductible_input_vat_amount:vat})});`
  assert.throws(()=>run(attempt(32.03)),/25 procent av beskattningsunderlaget/)
  assert(run(attempt(32.04))[0])
  console.log('EU-tjänst 128,14. RPC nekar 32,03 men granskar 32,04.')
  clean(eu.u,eu.other)
}
