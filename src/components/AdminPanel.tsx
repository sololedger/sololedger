'use client'

import { useEffect, useRef, useState } from 'react'
import AdminDeletePreviewDialog from './AdminDeletePreviewDialog'
import { supabase } from '@/lib/supabaseClient'
import {
  ADMIN_DELETE_DRY_RUN_COUNT_KEYS,
  ADMIN_DELETE_DRY_RUN_COUNT_LABELS,
  normalizeAdminDeleteDryRunCounts,
  type AdminDeleteDryRunCounts,
} from '@/lib/adminDeleteDryRun'

interface UserRow {
  id: string
  email: string
  company_name: string | null
  subscription_type: string
  subscription_end: string | null
  role: string
}

interface DryRunResult {
  userId: string
  email: string
  counts: AdminDeleteDryRunCounts
}

function errorMessage(err: unknown) {
  return err instanceof Error ? err.message : 'Okänt fel'
}

export default function AdminPanel() {
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [dryRun, setDryRun] = useState<DryRunResult | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  const deletionPending = useRef(false)
  const active = useRef(true)
  const noticeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    active.current = true
    return () => { active.current = false }
  }, [])

  useEffect(() => {
    if (message?.type === 'success') noticeRef.current?.focus()
  }, [message])

  function cancelPreview() {
    if (!deletionPending.current) setDryRun(null)
  }

  useEffect(() => {
    loadUsers()
  }, [])

  async function loadUsers() {
    setLoading(true)
    try {
      const { data: profiles, error } = await supabase
        .from('profiles')
        .select('id, email, company_name, subscription_type, subscription_end, role')
        .order('company_name')

      if (error) throw error
      setUsers(profiles || [])
    } catch (err: unknown) {
      setMessage({ text: 'Kunde inte ladda användare: ' + errorMessage(err), type: 'error' })
    } finally {
      setLoading(false)
    }
  }

  async function handleDryRun(user: UserRow) {
    if (!active.current || deletionPending.current) return
    setDryRun(null)
    setMessage(null)

    try {
      const { data: { session } } = await supabase.auth.getSession()

      if (!session?.access_token) {
        throw new Error('Ingen giltig inloggningssession hittades')
      }

      if (!active.current || deletionPending.current) return

      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/delete-user`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            action: 'dry-run',
            userId: user.id,
          }),
        }
      )

      const json = await res.json()

      if (!res.ok) {
        throw new Error(json.error || 'Okänt fel')
      }

      // A late preview must not replace an operation already being processed.
      if (!active.current || deletionPending.current) return
      setDryRun({
        userId: json.userId,
        email: json.email,
        counts: normalizeAdminDeleteDryRunCounts(json.counts),
      })
    } catch (err: unknown) {
      if (!active.current || deletionPending.current) return
      setMessage({ text: 'Torrkörning misslyckades: ' + errorMessage(err), type: 'error' })
    }
  }

  async function handleDelete() {
    if (!active.current || !dryRun || deletionPending.current) return
    deletionPending.current = true
    setDeleting(true)
    setMessage(null)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      if (!active.current) return
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/delete-user`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session?.access_token}`,
          },
          body: JSON.stringify({ action: 'delete', userId: dryRun.userId }),
        }
      )
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Okänt fel')
      if (!active.current) return

      setMessage({ text: `✅ ${dryRun.email} raderad.`, type: 'success' })
      setDryRun(null)
      await loadUsers()
    } catch (err: unknown) {
      setMessage({ text: 'Radering misslyckades: ' + errorMessage(err), type: 'error' })
    } finally {
      deletionPending.current = false
      if (active.current) setDeleting(false)
    }
  }

  function subscriptionBadge(type: string, end: string | null) {
    const expired = end ? new Date(end).getTime() < Date.now() : false
    if (type === 'paid' && !expired) return <span className="text-[10px] bg-emerald-100 text-emerald-700 font-black px-2 py-0.5 rounded-full">Premium</span>
    if (type === 'trial' && !expired) return <span className="text-[10px] bg-blue-100 text-blue-700 font-black px-2 py-0.5 rounded-full">Provperiod</span>
    return <span className="text-[10px] bg-amber-100 text-amber-700 font-black px-2 py-0.5 rounded-full">Gratis / utgånget</span>
  }

  const listUnavailable = message?.type === 'error' && message.text.startsWith('Kunde inte ladda användare:')
  return <div className="admin-proposal">
    <div className="admin-overview" aria-label="Översikt över läst användarlista">
      <section><p>Användare</p><strong>{loading||listUnavailable?'–':users.length}</strong><span>Registrerade konton i listan</span></section>
      <section><p>Vanliga konton</p><strong>{loading||listUnavailable?'–':users.filter(user=>user.role!=='admin').length}</strong><span>Kan förhandsgranskas inför radering</span></section>
      <section><p>Administratörer</p><strong>{loading||listUnavailable?'–':users.filter(user=>user.role==='admin').length}</strong><span>Skyddade mot radering här</span></section>
    </div>
    {message&&<div ref={noticeRef} tabIndex={-1} role={message.type==='error'?'alert':'status'} className={`admin-notice ${message.type}`}>{message.text}</div>}
    <section className="admin-users">
      <header><div><h2>Användare</h2><p>Granska rätt konto och berörda uppgifter innan permanent radering.</p></div><span className="admin-list-label">{loading?'Läser lista':listUnavailable?'Lista ej tillgänglig':`${users.length} konton`}</span></header>
      {loading?<p role="status" className="admin-empty">Laddar användare…</p>:users.length===0?<p className="admin-empty">{listUnavailable?'Användarlistan kunde inte visas.':'Inga användare att visa i den hämtade listan.'}</p>:<table>
        <caption className="sr-only">Registrerade användare, abonnemang, behörighet och raderingsförhandsvisning</caption>
        <thead><tr><th scope="col">Företag och konto</th><th scope="col">Abonnemang</th><th scope="col">Behörighet</th><th scope="col">Åtgärd</th></tr></thead>
        <tbody>{users.map(user=><tr key={user.id}>
          <td data-label="Företag och konto"><p className="admin-company">{user.company_name||'Företagsnamn saknas'}</p><p className="admin-email">{user.email}</p></td>
          <td data-label="Abonnemang"><div className="admin-subscription">{subscriptionBadge(user.subscription_type,user.subscription_end)}{user.subscription_end&&<span className="admin-end">t.o.m. {new Date(user.subscription_end).toLocaleDateString('sv-SE')}</span>}</div></td>
          <td data-label="Behörighet"><span className={user.role==='admin'?'admin-role admin':'admin-role'}>{user.role==='admin'?'Administratör':'Användare'}</span></td>
          <td data-label="Åtgärd"><button type="button" className="admin-review" onClick={()=>handleDryRun(user)} disabled={user.role==='admin'||deleting} aria-describedby={user.role==='admin'?`protected-${user.id}`:undefined}>Förhandsgranska radering</button>{user.role==='admin'&&<p id={`protected-${user.id}`} className="admin-disabled-reason">Administratörskonton kan inte raderas här.</p>}
            {dryRun?.userId===user.id&&<AdminDeletePreviewDialog busy={deleting} onCancel={cancelPreview}>
              <header><p className="admin-dialog-kicker">Granskning inför permanent radering</p><h2 id="admin-preview-title">Radera användare?</h2>{deleting&&<p id="admin-deletion-pending" role="status" className="admin-waiting">Radering pågår och kan inte längre avbrytas. Vänta på resultatet.</p>}</header>
              <div className="admin-target"><p>{user.company_name||'Företagsnamn saknas'}</p><p>{dryRun.email}</p></div>
              {message?.type==='error'&&<div role="alert" className="admin-notice error admin-dialog-error">{message.text}</div>}
              <div id="admin-preview-consequences" className="admin-consequences"><p>Det här tar bort användarens uppgifter permanent.</p><ul><li>Bokföring, rapportunderlag och historik tas bort.</li><li>Bilagor och inloggningskonto tas bort.</li><li>En kopplad Stripe-prenumeration avslutas innan dataraderingen fortsätter.</li><li>Raderingen kan inte ångras i appen.</li></ul></div>
              <section className="admin-counts"><h3>Berörda uppgifter</h3><p>Antal från förhandsvisningen. Kontrollera konto och omfattning.</p><dl>{ADMIN_DELETE_DRY_RUN_COUNT_KEYS.map(key=><div key={key}><dt>{ADMIN_DELETE_DRY_RUN_COUNT_LABELS[key]}</dt><dd>{dryRun.counts[key]}</dd></div>)}</dl></section>
              <footer><button type="button" data-safe-cancel disabled={deleting} onClick={cancelPreview} className="admin-cancel">Avbryt</button><button type="button" disabled={deleting} onClick={handleDelete} className="admin-delete">{deleting?'Raderar…':'Radera användare permanent'}</button></footer>
            </AdminDeletePreviewDialog>}
          </td>
        </tr>)}</tbody>
      </table>}
    </section>
  </div>
}
