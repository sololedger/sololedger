// Explicit review/confirmation adapter for the legacy actual-handler assertions.
// Review never submits. Only the test's separate confirm() invokes a real handler.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {build} from 'esbuild'
import {siePlan} from '../tests/fixtures/sieUndoReview.mjs'
const bundle=await build({stdin:{contents:"export * from './src/lib/annualDepreciationReview';export * from './src/lib/sieUndoReview';export * from './src/lib/receivableBatchAttempt';export * from './src/lib/customerInvoiceReview';",resolveDir:process.cwd()},bundle:true,write:false,platform:'node',format:'esm',metafile:true,plugins:[{name:'deny-real-sdk',setup(b){b.onResolve({filter:/supabaseClient$/},()=>({path:'sdk',namespace:'synthetic'}));b.onLoad({filter:/.*/,namespace:'synthetic'},()=>({contents:"export const supabase=new Proxy({},{get(){throw Error('Real transport forbidden in handler fixture')}})",loader:'js'}))}}]})
assert(!Object.keys(bundle.metafile.inputs).some(p=>/accountingService|node_modules/.test(p)))
const models=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'))
const noop=()=>{},ref=current=>({current})
export const handlerOwner='00000000-0153-4000-8000-000000000001'
export function prepareHandlerFixture(scope,{name,file,write,read,invoice,getWrites}){
 const owner=handlerOwner
 Object.assign(scope,{React:{createElement:(...args)=>({args})},requireProfileContext:()=>({userId:owner,sequence:1}),isCurrentProfileContext:()=>true,
  confirmation:{ask:async()=>true,isCurrent:()=>true},setPageResult:noop,showResult:noop,setCreateResetGeneration:noop,
  uploadedInvoiceFile:ref(null),plannedInvoiceFile:ref(null),busyKey:null,invoiceAttemptReason:null,writeConditions:{blockedReason:null},
  formatCustomerInvoiceDate:String,fmtCustomerInvoiceCurrency:String,customerInvoiceVatLabel:()=>'',setDeclarationResult:noop,
  setAnnualRefreshError:noop,profile:{id:owner},selectedPeriodId:'p',isVatReportRequestCurrent:()=>true,VatReviewRejectedError:class extends Error{},
  setForeignBookingGeneration:noop,uploadedForeignFile:ref(null),bookingOwnerLoaded:owner,bookingStorageError:null,profileContextReady:true,
  ordinaryReview:{close:noop},periodizedReview:{close:noop},review:{close:noop},foreignReviewInput:p=>({...p,file_url:null}),fixedAssetReviewInput:p=>p})
 scope.owner=owner;scope.user.id=owner;scope.userId=owner;scope.verifyProfile=async()=>owner
 scope.form.attachment={type:'application/pdf',name:'synthetic.pdf'}
 scope.onUploadAttachment=async(_file,path)=>path??owner+'/synthetic.pdf'
 if(name==='handleEditInvoice')scope.editForm={...scope.editForm,invoiceNumber:'SYN-1',customerName:'Syntetisk kund',invoiceDate:'2026-12-01',serviceDate:'2026-12-01',dueDate:'2026-12-31'}
 function review(input){return{owner,input,file:scope.form.attachment,server:{contract:'customer-invoice-review-v1',version:1,action:input.action,input:input.args,context:{user_id:owner},invoice:{id:input.args.p_invoice_id,user_id:owner,invoice_number:'SYN-1',customer_name:'Syntetisk kund',invoice_date:'2026-12-01',service_date:'2026-12-01',due_date:'2026-12-31',gross_amount:125,net_amount:100,vat_amount:25,vat_rate:25,vat_treatment:'taxable',attachment_url:input.args.p_payload?.attachmentUrl??owner+'/synthetic.pdf'},date:input.action==='create_customer_invoice_atomic'?null:input.action==='book_customer_invoice_year_end_receivable_atomic'?'2026-12-31':'2026-12-22',original_ver_nr:41,journal_rows:input.action==='create_customer_invoice_atomic'?[]:[{account_number:'1930',debit:125,credit:0,description:'Syntetiskt'},{account_number:'3001',debit:0,credit:125,description:'Syntetiskt'}],total_debit:input.action==='create_customer_invoice_atomic'?0:125,total_credit:input.action==='create_customer_invoice_atomic'?0:125}}}
 scope.invoiceReview={review:null,batchReview:null,start:async prepare=>{scope.invoiceReview.review=review(await prepare())},startBatch:async(ids,year)=>{scope.invoiceReview.batchReview={owner,server:{items:ids.map(id=>review({action:'book_customer_invoice_year_end_receivable_atomic',args:{p_invoice_id:id,p_fiscal_year:year}}).server)}}},assertCurrent:noop,assertCurrentBatch:noop,close:noop}
 scope.reviewedCustomerInvoiceArgs=models.reviewedCustomerInvoiceArgs
 Object.assign(scope,{makeReceivableBatch:models.makeReceivableBatch,readReceivableBatch:models.readReceivableBatch,receivableBatchUncertain:models.receivableBatchUncertain,assertSameReceivableBatch:models.assertSameReceivableBatch,receivableItemArgs:models.receivableItemArgs,applyReceivableReceipt:models.applyReceivableReceipt,persistBatch:p=>models.saveReceivableBatch(scope.localStorage,p)})
 scope.assetReview={draft:null,start:async prepare=>{scope.assetReview.draft={input:await prepare(),server:{},ticket:scope.requireProfileContext()}},assertCurrent:noop,close:noop}
 scope.foreignReview={draft:null,start:async prepare=>{scope.foreignReview.draft={input:await prepare(),server:{},file:null}},assertCurrent:noop,close:noop}
 if(name==='handleVatV2RuntimeBooking'){scope.editingId=null;Object.assign(scope.purchaseBooking,{ready:true,pending:null})}
 scope.correctionReview={review:null,start:async input=>{scope.correctionReview.review={input,server:{bookings:[{original:{description:'Syntetiskt'}}]}}},assertCurrent:noop,close:noop}
 scope.vatReview={blocked:false,review:null,start:async(action,args)=>{scope.vatReview.review={input:{action,args}}},run:async(_recover,sent)=>{sent();await write();return{ver_nr:42}},close:noop}
 let projected=null,reviewed=false,flight=false,attempt=null,refreshError=null
 if(name==='handleDepreciation'||name==='handleUndoSieImport'){
  const annual=name==='handleDepreciation',originalFixture=JSON.parse(fs.readFileSync('tests/fixtures/annualDepreciationReview.json','utf8')),fixture=JSON.parse(JSON.stringify(originalFixture).replaceAll(originalFixture.request.expected_review.user_id,owner)),plan=annual?fixture.request.expected_review:siePlan(owner,invoice.id),planOwner=annual?plan.user_id:owner
  assert.equal(planOwner,owner,'Prepared review and component profile must have the same synthetic owner')
  projected={get current(){const outcome=annual?(attempt?models.annualDepreciationOutcome(attempt):{kind:'idle',message:''}):attempt?.outcome??{kind:'idle',message:''};return{...outcome,kind:refreshError?'refresh_failed':flight?'pending':outcome.kind,busy:flight,message:outcome.message??''}}}
  const locks={request:async(_name,_opts,fn)=>fn({})}
  const run=async()=>{if(flight)return null;assert(reviewed,'Explicit review required');flight=true;try{
   if(annual)attempt=await models.runAnnualDepreciation({owner:planOwner,storage:scope.localStorage,locks,assertOwner:noop,changed:noop,plan,send:async()=>{await write();return fixture.result}})
   else attempt=await models.runSieUndo({owner,storage:scope.localStorage,locks,assertOwner:noop,changed:noop,plan,send:async a=>{await write();return models.parseSieUndoReceipt({success:true,outcome:'succeeded',status:'undone',import_batch_id:plan.import_batch_id,filename:plan.batch.filename,correction_count:1,undone_at:'2026-12-29T12:00:00.000Z',package:[{transaction_id:crypto.randomUUID(),ver_nr:42,corrects_ver_nr:1,date:plan.bookings[0].date}],review_contract:plan.contract,attempt_user:owner,attempt_key:a.id,attempt_closed:true,attempt_request:models.sieUndoRequest(plan)},a)}})
   return attempt
  }finally{flight=false}}
  if(annual){scope.annualReview={start:async()=>{reviewed=true},run};scope.annualDepreciationOutcome=models.annualDepreciationOutcome;scope.setAnnualRefreshError=value=>{refreshError=value}}
  else{scope.sieUndo={start:async()=>{reviewed=true},run};scope.setSieUndoNotice=value=>{refreshError=value}}
 }
 return{projected,async bind(handler){
  const map={handleCreateInvoice:'confirmInvoiceReview',handlePayment:'confirmInvoiceReview',handleBookYearEndReceivable:'confirmInvoiceReview',confirmUndoPayment:'confirmInvoiceReview',handleBookAllYearEndReceivables:'confirmReceivableBatch',handleSubmit:'confirmAssetReview',handleDepreciation:'runAnnualReview',handleUndoSieImport:'finishSieUndo',handleDelete:'confirmReviewedCorrection',handleVatV2RuntimeBooking:'runForeignPurchase',handleClosePeriod:'confirmReviewedVat',handleRecordSettlement:'confirmReviewedVat',handleRecordTaxAccountMovement:'confirmReviewedVat'}
  const target=map[name]
  if(!target)return null
  const prepareName=name==='confirmUndoPayment'?'requestUndoPayment':name
  const prepare=await handler(file,prepareName,scope),confirm=await handler(file,target,scope)
  let ready=false
  return async(...args)=>{
  if(!ready){await prepare(...(name==='confirmUndoPayment'?[invoice]:args));ready=true;assert.equal(getWrites(),0,'review must not submit');assert.equal(projected?.current.busy??scope.action.current.busy,false,'review has no active write')}
   if(target==='confirmAssetReview')return confirm(scope.assetReview.draft)
   if(target==='runForeignPurchase')return confirm(false,scope.foreignReview.draft)
   return confirm()
  }
 }}
}
