'use client'
import { actionAvailability, type ActionAvailability } from '@/lib/actionAvailability'
import HistoryActions from './HistoryActions'
import { correctionHistoryAvailability } from '@/lib/correctionActionAvailability'

import { BAS_ACCOUNT_HELP } from '@/lib/accountingKnowledge'
import { useEffect, useId, useLayoutEffect, useRef, useState, type Ref } from 'react'
import { createPortal } from 'react-dom'
import TransactionPresentation from './TransactionPresentation'
import TransactionCorrectionHistory, { type CorrectionHistoryState } from './TransactionCorrectionHistory'
import type { HistoryPresentation } from '@/lib/transactionHistoryPresentation'
import type { AttachmentDisplayItem, AttachmentGroupItem } from '@/lib/transactionAttachmentGroups'

export interface AttachmentGroupMember extends AttachmentGroupItem {
  presentation?: HistoryPresentation
  correctionHistory?: CorrectionHistoryState
  tx: AttachmentGroupItem['tx'] & {
    id: string
    description?: string | null
    amount?: number | string | null
    corrects_ver_nr?: number | null
    booked?: boolean
  }
  verNr?: number | null
  journal: Array<{
    id: string
    account_number: string | number
    debit?: number | string | null
    credit?: number | string | null
    description?: string | null
  }>
  isCorrection: boolean
  isNeutralized: boolean
  offerGenericEdit: boolean
  offerGenericCorrection: boolean
}

interface Props {
  group: Extract<AttachmentDisplayItem<AttachmentGroupMember>, { kind: 'attachmentGroup' }>
  expanded: boolean
  focusTargetRef?: Ref<HTMLElement>
  onToggle: () => void
  onOpenAttachment: (path: string) => void
  isYearLocked: boolean
  onEdit: (tx: AttachmentGroupMember['tx']) => void
  onDelete: (tx: AttachmentGroupMember['tx']) => void
  getCorrectionAvailability?: (tx: AttachmentGroupMember['tx']) => ActionAvailability
  getEditAvailability?: (tx: AttachmentGroupMember['tx']) => ActionAvailability
}

function money(value: number | string | null | undefined) {
  return Number(value ?? 0).toLocaleString('sv-SE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

export function ForeignPurchaseDetails() {
  return (
    <details className="group/foreign text-xs text-slate-600">
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded px-1 font-semibold text-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 [&::-webkit-details-marker]:hidden">
        Utlandsköp
        <span aria-hidden="true" className="text-[10px] transition-transform group-open/foreign:rotate-90">▸</span>
      </summary>
      <p className="pb-2">VAT V2 · utlandsinköp</p>
    </details>
  )
}

// Shared by the desktop table, mobile cards and grouped verifications.
// The portal is outside table layout/overflow; showing it never changes row geometry.
export function AccountPostingCard({ row, className = '', neutralized = false, showAccountPrefix = false }: {
  row: AttachmentGroupMember['journal'][number]
  className?: string
  neutralized?: boolean
  showAccountPrefix?: boolean
}) {
  const id = useId()
  const button = useRef<HTMLButtonElement>(null)
  const tooltip = useRef<HTMLDivElement>(null)
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hovered = useRef(false)
  const focused = useRef(false)
  const pinned = useRef(false)
  const [open, setOpen] = useState(false)
  const accountNumber = String(row.account_number)
  const name = BAS_ACCOUNT_HELP[accountNumber]
  const side = Number(row.debit) > 0 ? 'Debet' : 'Kredit'

  function cancelClose() {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current)
    closeTimer.current = null
  }
  function close() {
    cancelClose()
    pinned.current = false
    setOpen(false)
  }
  function reveal() {
    cancelClose()
    setOpen(true)
  }
  function leave() {
    cancelClose()
    closeTimer.current = setTimeout(() => {
      if (!hovered.current && !focused.current && !pinned.current) setOpen(false)
    }, 180)
  }

  useEffect(() => () => {
    if (closeTimer.current !== null) clearTimeout(closeTimer.current)
  }, [])

  useLayoutEffect(() => {
    if (!open || !button.current || !tooltip.current) return
    const anchor = button.current.getBoundingClientRect()
    const popup = tooltip.current
    const gap = 8, margin = 12
    const { width, height } = popup.getBoundingClientRect()
    const left = Math.max(margin, Math.min(anchor.left, window.innerWidth - width - margin))
    const below = anchor.bottom + gap
    const top = below + height <= window.innerHeight - margin
      ? below : Math.max(margin, anchor.top - height - gap)
    popup.style.left = `${left}px`
    popup.style.top = `${top}px`

    const dismiss = () => {
      pinned.current = false
      setOpen(false)
    }
    const outside = (event: PointerEvent) => {
      if (!button.current?.contains(event.target as Node) && !tooltip.current?.contains(event.target as Node)) dismiss()
    }
    const scroll = (event: Event) => {
      if (!tooltip.current?.contains(event.target as Node)) dismiss()
    }
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') dismiss() }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    window.addEventListener('scroll', scroll, true)
    window.addEventListener('resize', dismiss)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('scroll', scroll, true)
      window.removeEventListener('resize', dismiss)
    }
  }, [open])

  return <>
    <button ref={button} type="button" aria-label={`Konto ${accountNumber}, ${side}, visa kontodetaljer`}
      aria-describedby={open ? id : undefined}
      onPointerEnter={event => { if (event.pointerType === 'mouse') { hovered.current = true; reveal() } }}
      onPointerLeave={() => { hovered.current = false; leave() }}
      onFocus={() => { focused.current = true; reveal() }}
      onBlur={() => { focused.current = false; pinned.current = false; leave() }}
      onClick={() => { if (pinned.current) close(); else { pinned.current = true; reveal() } }}
      className={`inline-flex min-h-11 items-center gap-2 rounded-lg border px-2 text-xs font-mono font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${className}`}>
      <span>{showAccountPrefix ? 'Konto ' : ''}{accountNumber}</span>
      <span className={neutralized ? 'text-slate-600' : side === 'Debet' ? 'text-emerald-800' : 'text-orange-800'}>{side}</span>
    </button>
    {open && createPortal(
      <div ref={tooltip} id={id} role="tooltip"
        onPointerEnter={() => { hovered.current = true; cancelClose() }}
        onPointerLeave={() => { hovered.current = false; leave() }}
        className="fixed z-[100] max-h-[calc(100dvh-24px)] w-72 max-w-[calc(100vw-24px)] overflow-y-auto break-words rounded-xl border border-slate-300 bg-white p-3 text-xs leading-relaxed text-slate-800 shadow-lg"
        style={{ left: 0, top: 0 }}>
        <p className="font-semibold">Konto {accountNumber}</p>
        <p>{name ?? 'Kontonamn saknas i BAS-hjälpen.'}</p>
        {name && <p className="mt-1 text-slate-600">SoloLedgers BAS-hjälp · inte verifierat importnamn</p>}
        <p className="mt-2 tabular-nums">Debet: {money(row.debit)} kr · Kredit: {money(row.credit)} kr</p>
        {row.description && <p className="mt-1 whitespace-pre-wrap">{row.description}</p>}
      </div>, document.body)}
  </>
}

// The same content is used in desktop table cells and mobile cards.
export default function AttachmentTransactionGroup({
  group, expanded, focusTargetRef, onToggle, onOpenAttachment, isYearLocked, onEdit, onDelete,
  getCorrectionAvailability = () => actionAvailability({ blockedReason: isYearLocked ? 'Räkenskapsåret är låst för ändringar.' : null }),
  getEditAvailability = () => actionAvailability({ blockedReason: isYearLocked ? 'Räkenskapsåret är låst för ändringar.' : null }),
}: Props) {
  const detailsId = useId()
  const dateLabel = group.startDate === group.endDate
    ? group.startDate
    : `${group.startDate} – ${group.endDate}`

  return (
    <section ref={focusTargetRef} tabIndex={-1} aria-label="Gemensamt underlag"
      className="min-w-0 scroll-mt-6 rounded-xl border border-gray-200 bg-gray-50 p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 md:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-bold text-gray-800">Gemensamt underlag</h3>
          <p className="text-sm text-gray-600">{dateLabel}</p>
          <p className="text-sm font-semibold text-slate-700">{group.items.length} verifikationer</p>
        </div>
        <button type="button" onClick={() => onOpenAttachment(group.fileUrl)}
          className="min-h-11 rounded px-2 text-sm font-bold text-emerald-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-emerald-700">
          Visa gemensam bilaga
        </button>
      </div>
      <button type="button" aria-expanded={expanded} aria-controls={detailsId} onClick={onToggle}
        className="mt-2 min-h-11 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-bold text-gray-700">
        {expanded ? 'Dölj verifikationer' : 'Visa verifikationer'}
      </button>
      {expanded && (
        <div id={detailsId} className="mt-3 space-y-2">
          {group.items.map(member => (
            <article key={member.tx.id} aria-label={`VER-${member.verNr ?? '–'}`}
              className="min-w-0 rounded-xl border border-gray-200 bg-white p-3">
              <div className="flex flex-wrap justify-between gap-2 text-sm font-bold text-gray-700">
                <p>VER-{member.verNr ?? '–'} · {member.tx.date}</p>
                <p className={member.presentation?.amountClass}>
                  {member.presentation?.amountLabel ?? `Belopp: ${money(member.tx.amount)} kr`}
                </p>
              </div>
              {member.isCorrection && <p className="text-sm text-amber-700">Korrigering · rättar VER-{member.tx.corrects_ver_nr ?? '–'}</p>}
              {member.isNeutralized && <p className="text-sm text-gray-600">Rättad med korrigeringsverifikation</p>}
              {member.tx.source === 'vat_v2' && <ForeignPurchaseDetails />}
              <TransactionCorrectionHistory state={member.correctionHistory} />
              {member.presentation ? (
                <TransactionPresentation presentation={member.presentation} original={member.tx.description ?? ''} />
              ) : <p className="mt-2 whitespace-pre-wrap break-words text-sm text-gray-800">{member.tx.description}</p>}
              <div className="mt-3 flex flex-wrap gap-1.5">
                {member.journal.map(row => (
                  <AccountPostingCard key={row.id} row={row} showAccountPrefix neutralized={member.isNeutralized}
                    className="border-gray-200 bg-gray-50 text-slate-700" />
                ))}
              </div>
              <p className="mt-2 text-xs text-gray-600">Bilaga: gemensamt underlag, öppnas ovan.</p>
              {!member.isCorrection && !member.isNeutralized && <HistoryActions variant="link" booked={member.tx.booked === true}
                edit={member.offerGenericEdit ? getEditAvailability(member.tx) : undefined} correction={member.offerGenericCorrection ? correctionHistoryAvailability(getCorrectionAvailability(member.tx), member.correctionHistory) : undefined}
                onEdit={() => onEdit(member.tx)} onCorrect={() => onDelete(member.tx)} />}
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
