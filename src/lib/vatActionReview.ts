import { sameBookingJson } from './purchaseBookingAttempt'
import { verifiedProfileRpc, verifyProfileWrite } from './profileWriteGuard'
import { requireProfileContext } from './profileContext'
import { supabase } from './supabaseClient'
import type { ProfileTicket } from './profileContext'
import { VAT_SETTLEMENT_IDEMPOTENCY_STORAGE_KEY } from './vatSettlementUi'
import { TAX_ACCOUNT_MOVEMENT_IDEMPOTENCY_STORAGE_KEY } from './taxAccountMovementUi'

export type VatReviewAction='close'|'settle'|'move'
export interface VatActionReview {
 contract:'vat-action-review-v1';version:1;action:VatReviewAction;input:Record<string,unknown>;context:{user_id:string;[key:string]:unknown}
 period:{id:string;start:string;end:string;closing_amount:number|null}|null;date:string;amount:number;direction:string|null;payment_role:string|null;counter_account:string|null;transaction_created:boolean
 journal_rows:{account_number:string;debit:number;credit:number;description:string}[];total_debit:number;total_credit:number
 information:{total:number;registered:number;remaining:number}|null
}
export interface VatReviewDraft {owner:string;scopeKey:string;input:{action:VatReviewAction;args:Record<string,unknown>};server:VatActionReview;profileTicket:ProfileTicket;returnFocus:HTMLElement|null}
export interface LegacyVatMarker {action:'settle'|'move';args:Record<string,unknown>;key:string;storageKey:string;raw:string}
export interface VatReviewAttempt {version:1;owner:string;key:string;request:{action:VatReviewAction;args:Record<string,unknown>;review_version?:1;expected_review?:VatActionReview;legacy?:true};legacySource?:LegacyVatMarker}
export class VatReviewRejectedError extends Error {}
export const vatAttemptStorageKey=(owner:string)=>'sololedger.vatActionAttempt.v1.'+owner
export const vatAttemptLockKey=(owner:string)=>'sololedger.vatActionAttempt.'+owner
const uuid=/^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i
export function parseVatActionReview(data:unknown,owner:string,action:VatReviewAction,args:Record<string,unknown>):VatActionReview {
 const r=data as VatActionReview|null,invalid=()=>{throw new Error('Momsgranskningen kunde inte verifieras. Granska igen.')}
 if(!r||r.contract!=='vat-action-review-v1'||r.version!==1||r.action!==action||!['close','settle','move'].includes(action)||r.context?.user_id!==owner||!sameBookingJson(r.input,args)||!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(r.amount)||typeof r.transaction_created!=='boolean'||!Array.isArray(r.journal_rows)||![r.total_debit,r.total_credit].every(n=>Number.isFinite(n)&&n>=0)||r.total_debit!==r.total_credit)return invalid()
 if(args.p_vat_period_id!=null&&r.period?.id!==args.p_vat_period_id)return invalid()
 if(!r.journal_rows.every(x=>/^\d{4}$/.test(x.account_number)&&typeof x.description==='string'&&[x.debit,x.credit].every(n=>Number.isFinite(n)&&n>=0))||Math.round(r.journal_rows.reduce((s,x)=>s+x.debit,0)*100)!==Math.round(r.total_debit*100)||Math.round(r.journal_rows.reduce((s,x)=>s+x.credit,0)*100)!==Math.round(r.total_credit*100))return invalid()
 if(r.transaction_created?r.journal_rows.length<2||r.total_debit<=0:r.journal_rows.length!==0||r.total_debit!==0||action!=='close')return invalid()
 if(action!=='close'&&(r.amount!==args.p_amount||r.date!==(args.p_event_date??args.p_movement_date)))return invalid()
 if(action==='move'&&(typeof r.counter_account!=='string'||!/^\d{4}$/.test(r.counter_account)))return invalid()
 return r
}
export function readLegacyVatMarkers(storage:Pick<Storage,'getItem'>):LegacyVatMarker[] {
 const result:LegacyVatMarker[]=[]
 for(const [action,key]of [['settle',VAT_SETTLEMENT_IDEMPOTENCY_STORAGE_KEY],['move',TAX_ACCOUNT_MOVEMENT_IDEMPOTENCY_STORAGE_KEY]] as const){
  const raw=storage.getItem(key);if(!raw)continue
  const s=JSON.parse(raw) as {key?:string;intent?:{periodId?:string;eventDate?:string;movementDate?:string;amount?:number;movementKind?:string}}
  if(s.key===null&&s.intent===null)continue
  if(!s.key||!uuid.test(s.key)||!s.intent||typeof s.intent.periodId!=='string'||!uuid.test(s.intent.periodId)||typeof s.intent.amount!=='number'||!Number.isFinite(s.intent.amount)||s.intent.amount<=0)throw new Error('Ett äldre momsförsök kan inte ägarbindas säkert. Kontrollera det ursprungliga kontot; markören bevaras.')
  const args=action==='settle'?{p_vat_period_id:s.intent.periodId,p_event_date:s.intent.eventDate,p_amount:s.intent.amount}:{p_vat_period_id:s.intent.periodId,p_movement_kind:s.intent.movementKind,p_movement_date:s.intent.movementDate,p_amount:s.intent.amount}
  if(!/^\d{4}-\d{2}-\d{2}$/.test(String(s.intent.eventDate??s.intent.movementDate)))throw new Error('Det äldre försöksdatumet kunde inte verifieras.')
  result.push({action,args,key:s.key,storageKey:key,raw})
 }return result
}
export function readVatReviewAttempt(storage:Pick<Storage,'getItem'>,owner:string):VatReviewAttempt|null {
 const raw=storage.getItem(vatAttemptStorageKey(owner));if(raw===null)return null
 const a=JSON.parse(raw) as VatReviewAttempt
 if(a.version!==1||a.owner!==owner||!uuid.test(a.key)||!a.request||!['close','settle','move'].includes(a.request.action))throw new Error('Det sparade momsförsöket kunde inte läsas säkert. Behåll försöket.')
 if(a.request.legacy){if(!a.legacySource||a.legacySource.key!==a.key||a.request.action!==a.legacySource.action||!sameBookingJson(a.request.args,a.legacySource.args))throw new Error('Det äldre försökets bindning kunde inte verifieras.')}
 else {if(a.request.review_version!==1)throw new Error('Försöksversionen stöds inte.');parseVatActionReview(a.request.expected_review,owner,a.request.action,a.request.args)}
 return a
}
export function parseVatAttemptReceipt(data:unknown,a:VatReviewAttempt){
 const r=data as Record<string,unknown>|null
 if(!r||r.review_contract!=='vat-action-review-v1'||r.attempt_user!==a.owner||r.attempt_key!==a.key||!sameBookingJson(r.attempt_request,a.request))throw new Error('Försökskvittot kunde inte verifieras. Behåll samma försök.')
 if(r.success===false&&r.outcome==='rejected'&&r.attempt_closed===true&&typeof r.message==='string')return{rejected:true,data:r}
 if(r.success!==true)throw new Error('Momsåtgärdens resultat är oklart. Återuppta samma försök.')
 if(a.request.action==='close'&&(r.vat_period_id!==a.request.args.p_vat_period_id||r.status!=='closed'||typeof r.transaction_created!=='boolean'||r.transaction_created!==a.request.expected_review?.transaction_created||r.closing_amount!==a.request.expected_review?.amount||(r.transaction_created?typeof r.closing_transaction_id!=='string':r.closing_transaction_id!=null||r.ver_nr!=null)))throw new Error('Momsavslutets kvitto kunde inte verifieras.')
 if(a.request.action!=='close'){const id=a.request.action==='settle'?r.event_id:r.movement_id;if(typeof id!=='string'||!uuid.test(id))throw new Error('Händelsekvittots identitet saknas.')}
 const tx=r.transaction_id??r.closing_transaction_id
 if(tx!=null&&(typeof tx!=='string'||!uuid.test(tx)||!Number.isSafeInteger(r.ver_nr)||Number(r.ver_nr)<1))throw new Error('Verifikationskvittot kunde inte verifieras.')
 if(a.request.action!=='close'&&tx==null)throw new Error('Verifikationskvittot saknas.')
 return{rejected:false,data:r}
}
export async function previewVatAction(owner:string,action:VatReviewAction,args:Record<string,unknown>){const c=await verifiedProfileRpc();if(c.userId!==owner)throw new Error('Inloggningen har ändrats.');const r=await c.rpc('preview_vat_action_review',{p_action:action,p_args:args});if(r.error)throw new Error(r.error.message);return parseVatActionReview(r.data,owner,action,args)}
export async function verifyLegacyVatOwner(owner:string,marker:LegacyVatMarker){const ticket=requireProfileContext();if(ticket.userId!==owner)throw new Error('Inloggningen har ändrats.');const token=await verifyProfileWrite(ticket);const {data,error}=await supabase.from('vat_periods').select('id,user_id').eq('id',marker.args.p_vat_period_id as string).eq('user_id',owner).single().setHeader('Authorization',`Bearer ${token}`);requireProfileContext(ticket);if(error||data?.user_id!==owner||data?.id!==marker.args.p_vat_period_id)throw new Error('Det äldre försöket kunde inte knytas till detta företag. Logga in på det ursprungliga kontot; markören bevaras.')}
export async function submitVatReviewAttempt(a:VatReviewAttempt){const c=await verifiedProfileRpc();if(c.userId!==a.owner)throw new Error('Inloggningen har ändrats.');const r=await c.rpc(a.request.legacy?'resolve_legacy_vat_attempt':'confirm_vat_action_review',a.request.legacy?{p_action:a.request.action,p_args:a.request.args,p_key:a.key}:{p_action:a.request.action,p_args:a.request.args,p_key:a.key,p_review_version:a.request.review_version,p_expected_review:a.request.expected_review});if(r.error)throw new Error('Försöket kunde inte bekräftas. Behåll samma försök och kontrollera resultatet.');return parseVatAttemptReceipt(r.data,a)}
