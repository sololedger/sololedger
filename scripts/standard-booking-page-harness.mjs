// Runs the actual page handlers with explicit offline boundaries. No network.
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import ts from 'typescript'
import { standardBookingDomain as attempts } from './fixtures/standardBookingDomain.mjs'
import { parseStandardBookingAmount } from '../src/lib/standardBookingAmount.ts'
import { newBookingCategoryError } from '../src/lib/bookingCategoryVisibility.ts'
import { formatLocalDateOnly } from '../src/lib/vatLifecycleUi.ts'
const source=readFileSync('src/app/page.tsx','utf8')
const tree=ts.createSourceFile('page.tsx',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
const names=['handleAddTransaction','runStandardBooking','finishStandardBooking','startOrdinaryReview','startPeriodizedReview']
const nodes=[]
const dateInitializers = []
function visit(node) {
 if (ts.isFunctionDeclaration(node) && names.includes(node.name?.text)) nodes.push(node.getText(tree))
 if (ts.isCallExpression(node) && node.expression.getText(tree) === 'useEffect') {
  const [callback, dependencies] = node.arguments
  if (callback?.getText(tree).includes('setPeriodMonth(') && callback.getText(tree).includes('setSelectedYear(')) {
   if (!dependencies || !ts.isArrayLiteralExpression(dependencies) || dependencies.elements.length) {
    throw Error('Booking date defaults must only run on mount')
   }
   dateInitializers.push(callback.getText(tree))
  }
 }
 ts.forEachChild(node, visit)
}
visit(tree)
if(nodes.length!==names.length)throw Error('Actual page handlers missing')
if (dateInitializers.length !== 1) throw Error('Actual page date initializer missing or ambiguous')
const code=ts.transpileModule([...nodes, `function initializeBookingDates() { (${dateInitializers[0]})() }`].join('\n'),{compilerOptions:{target:ts.ScriptTarget.ES2020,module:ts.ModuleKind.CommonJS}}).outputText
export function bindPageHandlers(context) {
 Object.assign(context,attempts,{parseStandardBookingAmount,newBookingCategoryError,formatLocalDateOnly})
 configureReviewBoundary(context)
 vm.createContext(context)
 vm.runInContext(code,context)
 const handler=context.handleAddTransaction
 context.handleAddTransaction=async event=>{context.__preparedReview=null;await handler(event);if(context.__preparedReview)await context.runStandardBooking(false,context.__preparedReview)}
 return context
}
export function createBookingStorage(){const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}}
export function createBookingLocks(){const active=new Set();return {request:async(key,options,fn)=>{if(active.has(key))return fn(null);active.add(key);try{return await fn({name:key})}finally{active.delete(key)}}}}

// Only the synthetic server boundary is supplied. The actual extracted review
// preparation and confirmation handlers still enforce category/date/storage/locks.
function configureReviewBoundary(c) {
 const ticket=Object.freeze({userId:c.user.id})
 c.requireProfileContext=given=>{if(c.user.id!==ticket.userId||(given&&given!==ticket))throw Error('Synthetic profile changed');return ticket}
 c.isCurrentProfileContext=given=>given===ticket&&c.user.id===ticket.userId
 c.profileContextReady=true;c.correctionYear={busy:false};c.purchaseBooking={ready:true,pending:null}
 c.economicAction=attempts.createEconomicAction(()=>{})
 c.setPageResult=()=>{}
 c.showResult=message=>c.alert(message)
 c.confirmation={ask:async options=>c.window.confirm(options.description),isCurrent:()=>c.user.id===ticket.userId}
 c.plannedOrdinaryAttachment=(owner,file)=>owner+'/'+(file.name||'fixture.pdf')
 const fingerprint=()=>attempts.ordinaryReviewKey({form:{...c.formData,file:null},periodisera:c.periodisera,periodMonth:c.periodMonth})
 const controller=periodized=>({
  async start(inputBuilder){
   try{
    const input=await inputBuilder(),category=c.kontoplan.find(x=>x.id===input.type)
    const amounts={0.01:[0.01,0],0.03:[0.02,0.01],0.5:[0.4,0.1],100:[80,20],1000:[800,200],1250:[1000,250],1300:[1040,260],7500:[6000,1500]}[input.amount]
    if(!amounts||!category)throw Error('Unsupported synthetic review input')
    const [net,vat]=input.ne_sales_basis==='small_business_exempt'?[input.amount,0]:amounts
    const row=(account_number,debit,credit,date=input.date)=>({account_number,debit,credit,date,user_id:c.user.id,description:input.description})
    const server={contract:'ordinary-review-v1',version:1,input,context:{user_id:c.user.id,category:{id:category.id,name:'Syntetisk kategori',debit_account:category.debit_account||'1930',credit_account:category.credit_account||'3001'}},normalized:{...input,description:input.description.trim()},amounts:{vat,net,is_income:input.type==='sale',deduction:'full',deductible_vat:vat,expense:net,needs_vat_lock:vat>0},journal_rows:input.type==='sale'?[row('1930',input.amount,0),row(category.credit_account||'3001',0,net),...(vat?[row('2611',0,vat)]:[])]:[row(category.debit_account||'5420',net,0),...(vat?[row('2641',vat,0)]:[]),row('1930',0,input.amount)],total_debit:input.amount,total_credit:input.amount,ne:null}
    let checked
    if(periodized){const payment=input.date;assertK1(input,net);checked=attempts.parsePeriodizedBookingReview({...server,contract:'periodized-review-v1',normalized:{...server.normalized,future_date:input.future_date,booking_date:payment},amounts:{...server.amounts,periodized:net},bookings:[{date:payment,journal_rows:[row('1790',net,0),...(vat?[row('2641',vat,0)]:[]),row('1930',0,input.amount)],total_debit:input.amount,total_credit:input.amount},{date:input.future_date,journal_rows:[row('5420',net,0,input.future_date),row('1790',0,net,input.future_date)],total_debit:net,total_credit:net}]},c.user.id,input)}
    else checked=attempts.parseOrdinaryBookingReview(server,c.user.id,input)
    c.__preparedReview={owner:c.user.id,input,server:checked,file:c.formData.file,fingerprint:fingerprint()}
   }catch(error){c.__preparedReview=null;c.alert(error.message)}
  },
  assertCurrent(draft){if(c.__preparedReview!==draft||draft.owner!==c.user.id||draft.file!==c.formData.file||draft.fingerprint!==fingerprint())throw Error('Synthetic review changed')},
  close(){c.__preparedReview=null},
 })
 c.ordinaryReview=controller(false);c.periodizedReview=controller(true)
}
function assertK1(input,net){if(input.prepayment_basis!=='single_unstarted_delivery'||net<=5000)throw Error('Unsupported synthetic prepayment; requires confirmed single delivery above K1 threshold')}
