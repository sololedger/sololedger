import type { BookingStorage } from './standardBookingAttempt'
import { makeInvoiceBookingAttempt, parseInvoiceAttemptReceipt } from './invoiceBookingAttempt'
import { parseCustomerInvoiceReview, reviewedCustomerInvoiceArgs, type CustomerInvoiceReview, type ReviewedReceivablesDraft } from './customerInvoiceReview'
import { sameBookingJson } from './purchaseBookingAttempt'

export type ReceivableItemStatus = 'unprocessed' | 'pending' | 'confirmed' | 'uncertain' | 'rejected'
export interface ReceivableBatchProgress {
  version: 1; userId: string; id: string
  items: { key: string; plan: CustomerInvoiceReview; status: ReceivableItemStatus; verNr?: number }[]
}
const uuid=/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
export const receivableBatchStorageKey=(owner:string)=>'sololedger.receivableReviewBatch.v1.'+owner
export const receivableBatchUncertain=(b:ReceivableBatchProgress|null)=>!!b?.items.some(i=>i.status==='pending'||i.status==='uncertain')
export function validateReceivableBatch(b:ReceivableBatchProgress,owner:string){
  if(b?.version!==1||b.userId!==owner||!uuid.test(b.id)||!Array.isArray(b.items)||!b.items.length||b.items.length>200||new Set(b.items.map(i=>i.key)).size!==b.items.length||new Set(b.items.map(i=>i.plan?.invoice?.id)).size!==b.items.length)throw Error('Den sparade fakturalistan kunde inte läsas säkert.')
  for(const i of b.items){if(!uuid.test(i.key)||!['unprocessed','pending','confirmed','uncertain','rejected'].includes(i.status)||i.status==='confirmed'&&(!Number.isSafeInteger(i.verNr)||Number(i.verNr)<1))throw Error('Fakturalistans delresultat kunde inte verifieras.')
    parseCustomerInvoiceReview(i.plan,owner,{action:'book_customer_invoice_year_end_receivable_atomic',args:i.plan.input})}
  return b
}
export function readReceivableBatch(storage:BookingStorage,owner:string):ReceivableBatchProgress|null{
  const raw=storage.getItem(receivableBatchStorageKey(owner));return raw===null?null:validateReceivableBatch(JSON.parse(raw),owner)
}
export function saveReceivableBatch(storage:BookingStorage,b:ReceivableBatchProgress){
  validateReceivableBatch(b,b.userId);const raw=JSON.stringify(b);storage.setItem(receivableBatchStorageKey(b.userId),raw)
  if(storage.getItem(receivableBatchStorageKey(b.userId))!==raw)throw Error('Fakturalistans delresultat kunde inte sparas säkert. Ingen nästa faktura skickas.')
}
export function makeReceivableBatch(draft:ReviewedReceivablesDraft):ReceivableBatchProgress{
  return {version:1,userId:draft.owner,id:crypto.randomUUID(),items:draft.server.items.map(plan=>({key:crypto.randomUUID(),plan,status:'unprocessed'}))}
}
export function receivableItemArgs(item:ReceivableBatchProgress['items'][number]){
  return reviewedCustomerInvoiceArgs({action:'book_customer_invoice_year_end_receivable_atomic',args:item.plan.input},item.plan,item.key)
}
export function applyReceivableReceipt(b:ReceivableBatchProgress,key:string,receipt:unknown):ReceivableBatchProgress{
  const item=b.items.find(i=>i.key===key);if(!item)throw Error('Kvittot hör inte till den granskade listan.')
  const parsed=parseInvoiceAttemptReceipt(receipt,makeInvoiceBookingAttempt(b.userId,'book_customer_invoice_year_end_receivable_atomic',receivableItemArgs(item)))
  return {...b,items:b.items.map(i=>i.key!==key?i:{...i,status:parsed.rejected?'rejected':'confirmed',...(!parsed.rejected?{verNr:Number(parsed.data.ver_nr)}:{})})}
}
export function assertSameReceivableBatch(current:ReceivableBatchProgress|null,expected:ReceivableBatchProgress){
  if(!sameBookingJson(current,expected))throw Error('Fakturalistan hanteras i en annan flik. Kontrollera resultatet först.')
}
