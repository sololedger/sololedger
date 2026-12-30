'use client'
// Fetch the full server-bound plan. No economic request is sent by this trigger.
export default function SieImportUndoAction({ filename, disabled, onReview }: { filename: string; disabled: boolean; onReview: () => Promise<void> }) {
  return <button type="button" disabled={disabled} aria-label={'Granska ångring av ' + filename} onClick={() => { if (!disabled) void onReview() }} className="sl-action min-h-11 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 disabled:cursor-not-allowed disabled:opacity-50">Granska ångring</button>
}
