'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { previewCustomerInvoiceReview, previewCustomerInvoiceReceivables } from '@/lib/accountingService'
import type { CustomerInvoiceReviewInput, ReviewedCustomerInvoiceDraft, ReviewedReceivablesDraft } from '@/lib/customerInvoiceReview'
import { requireProfileContext, isCurrentProfileContext } from '@/lib/profileContext'

export function useCustomerInvoiceReview(owner: string | undefined, scopeKey: string, file: File | null) {
  const [review, setReview] = useState<ReviewedCustomerInvoiceDraft | null>(null)
  const [batchReview, setBatchReview] = useState<ReviewedReceivablesDraft | null>(null)
  const currentBatch = useRef<ReviewedReceivablesDraft | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const live = useRef({ owner, scopeKey, file })
  useLayoutEffect(() => { live.current = { owner, scopeKey, file } }, [owner, scopeKey, file])
  const current = useRef<ReviewedCustomerInvoiceDraft | null>(null)
  const request = useRef<object | null>(null)
  const busy = useRef(false)
  const close = () => { current.current = null; setReview(null); currentBatch.current = null; setBatchReview(null) }
  useEffect(() => {
    const r = current.current ?? currentBatch.current
    if (r && (r.owner !== owner || r.scopeKey !== scopeKey || r.file !== file)) {
      current.current = null; setReview(null); currentBatch.current = null; setBatchReview(null)
      setError('Uppgifterna ändrades. Granska igen innan du bekräftar.')
    }
    return () => { request.current = null }
  }, [owner, scopeKey, file])
  const assertCurrent = (r: ReviewedCustomerInvoiceDraft) => {
    requireProfileContext(r.profileTicket)
    if (r !== current.current || r.owner !== live.current.owner || r.scopeKey !== live.current.scopeKey || r.file !== live.current.file) {
      throw new Error('Uppgifterna ändrades. Granska igen innan du bekräftar.')
    }
  }
  const start = async (prepare: () => Promise<CustomerInvoiceReviewInput>) => {
    if (busy.current || !owner) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    busy.current = true; setLoading(true); setError(null); close()
    const token = {}; request.current = token
    const captured = live.current
    const valid = () => request.current === token && live.current.owner === captured.owner && live.current.scopeKey === captured.scopeKey && live.current.file === captured.file
    try {
      const profileTicket = requireProfileContext()
      const input = await prepare()
      if (!valid() || !isCurrentProfileContext(profileTicket)) return
      const server = await previewCustomerInvoiceReview(input, owner)
      if (!valid() || !isCurrentProfileContext(profileTicket)) return
      const result = { owner, scopeKey: captured.scopeKey, input, server, file: captured.file, returnFocus: trigger, profileTicket }
      current.current = result; setReview(result)
    } catch (e) {
      if (valid()) setError(e instanceof Error ? e.message : 'Granskningen kunde inte hämtas.')
    } finally { busy.current = false; setLoading(false) }
  }
  const assertCurrentBatch = (r:ReviewedReceivablesDraft) => {
    requireProfileContext(r.profileTicket)
    if(r!==currentBatch.current||r.owner!==live.current.owner||r.scopeKey!==live.current.scopeKey||r.file!==live.current.file)throw new Error('Fakturalistan ändrades. Granska igen.')
  }
  const startBatch = async(ids:string[],year:number) => {
    if(busy.current||!owner)return
    const trigger=document.activeElement instanceof HTMLElement?document.activeElement:null
    busy.current=true;setLoading(true);setError(null);close()
    const token={};request.current=token;const captured=live.current
    const valid=()=>request.current===token&&live.current.owner===captured.owner&&live.current.scopeKey===captured.scopeKey&&live.current.file===captured.file
    try{
      const profileTicket=requireProfileContext(),server=await previewCustomerInvoiceReceivables(ids,year,owner)
      if(!valid()||!isCurrentProfileContext(profileTicket))return
      const result={owner,scopeKey:captured.scopeKey,server,file:captured.file,returnFocus:trigger,profileTicket}
      currentBatch.current=result;setBatchReview(result)
    }catch(e){if(valid())setError(e instanceof Error?e.message:'Fakturalistan kunde inte granskas.')}
    finally{busy.current=false;setLoading(false)}
  }
  const visible = review && review.owner === owner && review.scopeKey === scopeKey && review.file === file ? review : null
  return { review: visible, batchReview: batchReview && batchReview.owner===owner && batchReview.scopeKey===scopeKey && batchReview.file===file ? batchReview : null, loading, error, start, startBatch, close, assertCurrent, assertCurrentBatch }
}
