'use client'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { previewCorrectionReview, type CorrectionTarget, type CorrectionReviewPlan } from '@/lib/correctionReview'
export type ReviewedCorrectionDraft = { owner: string; scopeKey: string; input: CorrectionTarget; server: CorrectionReviewPlan; returnFocus: HTMLElement | null }

export function useCorrectionReview(owner: string | undefined, scopeKey: string) {
  const [review, setReview] = useState<ReviewedCorrectionDraft | null>(null)
  const [loading, setLoading] = useState(false)
  const [failure, setFailure] = useState<{owner: string | undefined; scopeKey: string; message: string} | null>(null)
  const setError = useCallback((message: string | null) => setFailure(message ? {owner, scopeKey, message} : null), [owner, scopeKey])
  const live = useRef({ owner, scopeKey })
  useLayoutEffect(() => { live.current = { owner, scopeKey } }, [owner, scopeKey])
  const current = useRef<ReviewedCorrectionDraft | null>(null)
  const request = useRef<object | null>(null)
  const busy = useRef(false)
  const close = () => { current.current = null; setReview(null) }
  useEffect(() => {
    const r = current.current
    if (r && (r.owner !== owner || r.scopeKey !== scopeKey)) {
      current.current = null; setReview(null)
      setError('Uppgifterna ändrades. Granska rättelsen igen innan du bekräftar.')
    }
    return () => { request.current = null }
  }, [owner, scopeKey, setError])
  const assertCurrent = (r: ReviewedCorrectionDraft) => {
    if (r !== current.current || r.owner !== live.current.owner || r.scopeKey !== live.current.scopeKey) {
      throw new Error('Uppgifterna ändrades. Granska bokföringen igen innan du bekräftar.')
    }
  }
  const start = async (target: CorrectionTarget) => {
    if (busy.current || !owner) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    busy.current = true; setLoading(true); setError(null); close()
    const token = {}; request.current = token
    const captured = live.current
    const valid = () => request.current === token && live.current.owner === captured.owner && live.current.scopeKey === captured.scopeKey
    try {
      const input = target
      if (!valid()) return
      const server = await previewCorrectionReview(input, owner)
      if (!valid()) return
      const result = { owner, scopeKey: captured.scopeKey, input, server, returnFocus: trigger }
      current.current = result; setReview(result)
    } catch (e) {
      if (valid()) {
        if (e instanceof Error && 'correctionBlocked' in e && e.correctionBlocked === true) return { blocked: e.message }
        setError(e instanceof Error ? e.message : 'Granskningen kunde inte hämtas. Ingen rättelse skickades.')
      }
    } finally { busy.current = false; setLoading(false) }
  }
  const visible = review && review.owner === owner && review.scopeKey === scopeKey ? review : null
  return { review: visible, loading, error: failure && failure.owner === owner && failure.scopeKey === scopeKey ? failure.message : null, start, close, assertCurrent }
}
