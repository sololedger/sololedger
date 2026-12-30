'use client'
import { requireProfileContext, isCurrentProfileContext, type ProfileTicket } from '@/lib/profileContext'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { previewPeriodizedBooking } from '@/lib/accountingService'
import type { PeriodizedReviewInput, ReviewedPeriodizedDraft } from '@/lib/periodizedBookingReview'

export function usePeriodizedBookingReview(owner: string | undefined, scopeKey: string, file: File | null) {
  const [review, setReview] = useState<ReviewedPeriodizedDraft | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const live = useRef({ owner, scopeKey, file })
  useLayoutEffect(() => { live.current = { owner, scopeKey, file } }, [owner, scopeKey, file])
  const reviewTicket = useRef<ProfileTicket | null>(null)
  const current = useRef<ReviewedPeriodizedDraft | null>(null)
  const request = useRef<object | null>(null)
  const busy = useRef(false)
  const close = () => { current.current = null; setReview(null) }
  useEffect(() => {
    const r = current.current
    if (r && (r.owner !== owner || r.scopeKey !== scopeKey || r.file !== file)) {
      current.current = null; setReview(null)
      setError('Uppgifterna ändrades. Granska bokföringen igen innan du bekräftar.')
    }
    return () => { request.current = null }
  }, [owner, scopeKey, file])
  const assertCurrent = (r: ReviewedPeriodizedDraft) => {
    if (!reviewTicket.current) throw new Error('Granska underlaget igen.')
    requireProfileContext(reviewTicket.current)
    if (r !== current.current || r.owner !== live.current.owner || r.scopeKey !== live.current.scopeKey || r.file !== live.current.file) {
      throw new Error('Uppgifterna ändrades. Granska bokföringen igen innan du bekräftar.')
    }
  }
  const start = async (prepare: () => Promise<PeriodizedReviewInput>) => {
    if (busy.current || !owner) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    busy.current = true; setLoading(true); setError(null); close()
    const token = {}; request.current = token
    const captured = live.current
    const valid = () => request.current === token && live.current.owner === captured.owner && live.current.scopeKey === captured.scopeKey && live.current.file === captured.file
    try {
      const ticket = requireProfileContext()
      const input = await prepare()
      if (!valid() || !isCurrentProfileContext(ticket)) return
      const server = await previewPeriodizedBooking(input, owner)
      if (!valid() || !isCurrentProfileContext(ticket)) return
      const result = { owner, scopeKey: captured.scopeKey, input, server, file: captured.file, returnFocus: trigger }
      reviewTicket.current = ticket
      current.current = result; setReview(result)
    } catch (e) {
      if (valid()) setError(e instanceof Error ? e.message : 'Granskningen kunde inte hämtas. Ingen bokning skickades.')
    } finally { busy.current = false; setLoading(false) }
  }
  const visible = review && review.owner === owner && review.scopeKey === scopeKey && review.file === file ? review : null
  return { review: visible, loading, error, start, close, assertCurrent }
}
