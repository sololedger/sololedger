'use client'
import { actionAvailability } from '@/lib/actionAvailability'
import ActionReason from './ActionReason'
import { useState, useEffect, useRef } from 'react'
import { supabase } from '@/lib/supabaseClient'

export interface Favorite {
  id: string
  name: string
  type: string
  amount: number
  vat_rate: number
}

interface Props {
  userId: string
  onSelect: (fav: Favorite) => void
  refreshKey: number
  categoryError: (id: string) => string | null
}

export default function FavoriteChips({ userId, onSelect, refreshKey, categoryError }: Props) {
  const deletingRef = useRef(false)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [favorites, setFavorites] = useState<Favorite[]>([])

  useEffect(() => {
    loadFavorites()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId, refreshKey])

  async function loadFavorites() {
    const { data } = await supabase
      .from('favorites')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
    if (data) setFavorites(data)
  }

  async function handleDelete(id: string, e: React.MouseEvent) {
    e.stopPropagation()
    if (deletingRef.current) return
    deletingRef.current = true; setDeleting(id); setError('')
    try {
      const { error } = await supabase.from('favorites').delete().eq('id', id)
      if (error) throw error
      setFavorites(prev => prev.filter(f => f.id !== id))
    } catch { setError('Favoriten kunde inte tas bort. Försök igen.') }
    finally { deletingRef.current = false; setDeleting(null) }
  }

  if (favorites.length === 0) return null

  return (
    <div className="mb-4 flex flex-wrap gap-2 items-center">
      <span className="text-[9px] font-black uppercase text-gray-400 tracking-widest">⭐ Favoriter:</span>
      {error && <p role="alert">{error}</p>}
      {deleting && <p id="favorite-deletion-status" role="status">Tar bort favoriten…</p>}
      {favorites.map(fav => {
        const state = actionAvailability({ busy: deleting !== null, blockedReason: categoryError(fav.type) })
        return (
        <div
          key={fav.id}
          className="group flex items-center gap-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 text-emerald-700 rounded-xl px-3 py-1.5 cursor-pointer transition-all"
        >
          <div className="min-w-0">
            <button type="button" disabled={state.disabled} aria-busy={state.busy} aria-describedby={state.busy?'favorite-deletion-status':'favorite-'+fav.id}
              onClick={() => { if (!state.disabled) onSelect(fav) }} className="sl-action text-left disabled:opacity-60">
              <span className="text-[11px] font-black truncate max-w-[38vw] sm:max-w-[160px]">{fav.name}</span>{' '}
              <span className="text-[10px] font-bold">{fav.amount.toLocaleString()} kr</span>
            </button>
            {!state.busy && <ActionReason state={state} id={'favorite-'+fav.id} />}
          </div>
          <button
            type="button"
            disabled={deleting !== null} aria-busy={deleting === fav.id} aria-label={'Ta bort favorit: '+fav.name}
            onClick={(e) => handleDelete(fav.id, e)}
            className="sl-action text-emerald-200 hover:text-red-400 font-black text-xs transition-colors ml-1 shrink-0"
            title="Ta bort favorit"
          >
            ✕
          </button>
        </div>
      )})}
    </div>
  )
}