'use client'
import { useEffect, useRef } from 'react'
import { useSieUndoReview } from '@/hooks/useSieUndoReview'
import type { SieUndoPlan } from '@/lib/sieUndoReview'
import SieUndoReviewDialog from './SieUndoReviewDialog'
import ResultNotice from './ResultNotice'
export default function SieUndoReviewFeedback({ controller: c, onRun }: { controller: ReturnType<typeof useSieUndoReview>; onRun: (plan?: SieUndoPlan) => Promise<void> }) {
  const notice = useRef<HTMLDivElement>(null)
  useEffect(() => { if (c.attempt && c.attempt.outcome.kind !== 'unknown') notice.current?.focus() }, [c.attempt])
  return <>
    {c.error && <ResultNotice kind="warning" message={c.error} />}
    {c.attempt && <div ref={notice} tabIndex={-1}><ResultNotice kind={c.attempt.outcome.kind === 'succeeded' ? 'success' : c.attempt.outcome.kind === 'unknown' ? 'warning' : 'error'} receipt busy={c.busy} message={c.attempt.outcome.message}>{c.attempt.outcome.kind === 'unknown' && <button type="button" disabled={c.busy} className="sl-action mt-3 min-h-11 rounded-lg border px-3 py-2 font-semibold" onClick={() => void onRun()}>Kontrollera och avsluta sparat försök</button>}</ResultNotice></div>}
    {c.review && <SieUndoReviewDialog plan={c.review.plan} returnFocus={c.review.returnFocus} busy={c.busy} confirmDisabled={c.blocked} onBack={c.close} onConfirm={() => onRun(c.review!.plan)} />}
  </>
}
