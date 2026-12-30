'use client'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { previewFixedAssetAcquisition } from '@/lib/accountingService'
import { requireProfileContext } from '@/lib/profileContext'
import type { FixedAssetReviewInput, ReviewedFixedAssetDraft } from '@/lib/fixedAssetBookingReview'

export function useFixedAssetBookingReview(owner: string, scopeKey: string) {
  const [review, setReview] = useState<ReviewedFixedAssetDraft | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const live = useRef({ owner, scopeKey })
  useLayoutEffect(() => { live.current = { owner, scopeKey } }, [owner, scopeKey])
  const current = useRef<ReviewedFixedAssetDraft | null>(null)
  const request = useRef<object | null>(null), busy = useRef(false)
  const close = () => { current.current = null; setReview(null) }
  useEffect(() => {
    const r = current.current
    if (r && (r.owner !== owner || r.scopeKey !== scopeKey)) {
      current.current = null; setReview(null)
      setError('Uppgifterna ändrades. Granska inventarieköpet igen innan du bekräftar.')
    }
    return () => { request.current = null }
  }, [owner, scopeKey])
  const assertCurrent = (r: ReviewedFixedAssetDraft) => {
    requireProfileContext(r.ticket)
    if (r !== current.current || r.owner !== live.current.owner || r.scopeKey !== live.current.scopeKey) throw new Error('Uppgifterna ändrades. Granska inventarieköpet igen innan du bekräftar.')
  }
  const start = async (prepare: () => Promise<FixedAssetReviewInput>) => {
    if (busy.current) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    busy.current = true; setLoading(true); setError(null); close()
    const token = {}; request.current = token
    const captured = live.current
    const valid = () => request.current === token && live.current.owner === captured.owner && live.current.scopeKey === captured.scopeKey
    try {
      const input = await prepare(), ticket = requireProfileContext()
      if (!valid()) return
      const server = await previewFixedAssetAcquisition(input, owner)
      requireProfileContext(ticket)
      if (!valid()) return
      const result = { owner, scopeKey: captured.scopeKey, input, server, ticket, returnFocus: trigger }
      current.current = result; setReview(result)
    } catch (e) {
      if (valid()) setError(e instanceof Error ? e.message : 'Granskningen kunde inte hämtas. Ingen bokning skickades.')
    } finally { busy.current = false; setLoading(false) }
  }
  return { review: review && review.owner === owner && review.scopeKey === scopeKey ? review : null, loading, error, start, close, assertCurrent }
}
