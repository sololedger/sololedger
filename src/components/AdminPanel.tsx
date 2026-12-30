'use client'

import { actionAvailability } from '@/lib/actionAvailability'
import { useEffect, useRef, useState } from 'react'
import AdminDeletePreviewDialog from './AdminDeletePreviewDialog'
import { supabase } from '@/lib/supabaseClient'
import { ADMIN_DELETE_PROTOCOL, readAdminDeleteOperation, adminDeleteCanConfirm, adminDeleteStatusText, type AdminDeleteOperation } from '@/lib/adminDeleteProtocol'
import {
  ADMIN_DELETE_DRY_RUN_COUNT_KEYS,
  ADMIN_DELETE_DRY_RUN_COUNT_LABELS,
  ADMIN_DELETE_PREVIEW_MAX_AGE_MS,
  readAdminDeletePreview,
  isAdminDeletePreviewCurrent,
  type AdminDeletePreview,
} from '@/lib/adminDeleteDryRun'

interface UserRow {
  id: string
  email: string
  company_name: string | null
  subscription_type: string
  subscription_end: string | null
  role: string
}

interface DryRunResult extends AdminDeletePreview {
  actorId: string
  operation: AdminDeleteOperation
}

function errorMessage(err: unknown) {
  const message = err instanceof Error ? err.message : 'Okänt fel'
  const notices: Record<string, string> = {
    ADMIN_DELETE_BLOCKED: 'Ett pågående eller oklart försök spärrar radering. Läs raderingsstatus nedan.',
    ADMIN_DELETE_EXPIRED: 'Granskningen har gått ut. Begär en ny förhandsvisning.',
    ADMIN_DELETE_CHANGED: 'Underlaget har ändrats. Begär en ny förhandsvisning.',
    ADMIN_DELETE_FORBIDDEN: 'Behörigheten kunde inte verifieras. Kontrollera din inloggning.',
    ADMIN_DELETE_DISABLED: 'Serverns radering är avstängd.',
    ADMIN_DELETE_PROTOCOL_REQUIRED: 'Servern kräver en annan version av raderingsflödet. Ingen äldre raderingsväg används.',
    ADMIN_DELETE_STATUS_REQUIRED: 'Svaret kunde inte verifieras. Läs serverstatus innan du gör något mer.',
    ADMIN_DELETE_UNCONFIRMED: 'Utfallet behöver kontrolleras via serverstatus. Ett nytt försök får inte startas.',
  }
  return notices[message] ?? message
}

export default function AdminPanel() {
  const [users, setUsers] = useState<UserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [dryRun, setDryRun] = useState<DryRunResult | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [deleteSent, setDeleteSent] = useState(false)
  const [operations, setOperations] = useState<AdminDeleteOperation[]>([])
  const [statusError, setStatusError] = useState<string | null>(null)
  const [previewLoading, setPreviewLoading] = useState<string | null>(null)
  const [previewBlocked, setPreviewBlocked] = useState(false)
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null)

  const previewPending = useRef(false)
  const statusPending = useRef(false)
  const [statusLoading, setStatusLoading] = useState(false)
  const deletionPending = useRef(false)
  const previewSequence = useRef(0)
  const currentPreview = useRef<DryRunResult | null>(null)
  // An ambiguous destructive response must not offer an immediate repeat.
  // Persistent recovery across DB/Storage/Auth/Stripe belongs to KAN-127.
  const uncertainTargets = useRef(new Set<string>())
  const active = useRef(true)
  const noticeRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    active.current = true
    return () => { active.current = false; previewSequence.current += 1; currentPreview.current = null }
  }, [])

  useEffect(() => {
    if (message?.type === 'success') noticeRef.current?.focus()
  }, [message])

  function cancelPreview() {
    if (!deletionPending.current) {
      previewSequence.current += 1
      currentPreview.current = null
      setDryRun(null)
      setPreviewLoading(null)
    }
  }

  useEffect(() => {
    if (!dryRun) return
    const expire = () => {
      currentPreview.current = null
      setPreviewBlocked(true)
    }
    const timer = window.setTimeout(expire, Math.max(0, dryRun.checkedAt + ADMIN_DELETE_PREVIEW_MAX_AGE_MS - Date.now()))
    const hidden = () => { if (document.hidden && !deletionPending.current) expire() }
    document.addEventListener('visibilitychange', hidden)
    return () => { window.clearTimeout(timer); document.removeEventListener('visibilitychange', hidden) }
  }, [dryRun])

  useEffect(() => {
    loadUsers()
    void loadOperations()
  // eslint-disable-next-line react-hooks/exhaustive-deps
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

  async function callServer(body: Record<string, unknown>, actorId?: string, onSend?: () => void) {
    const { data: { session } } = await supabase.auth.getSession()
    if (!session?.access_token || !session.user?.id || (actorId && session.user.id !== actorId)) throw Error('Inloggningssessionen kunde inte verifieras. Läs in sidan på nytt.')
    if (!active.current) throw Error('Vyn är inte längre aktiv. Ingen ny begäran skickades.')
    onSend?.()
    const res = await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + '/functions/v1/delete-user', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + session.access_token },
      body: JSON.stringify({ protocol: ADMIN_DELETE_PROTOCOL, ...body }),
    })
    const json = await res.json()
    if (json.protocol !== ADMIN_DELETE_PROTOCOL || json.success !== true || !res.ok) throw Error(json.code || 'Serverns svar kunde inte bekräftas. Läs status före ett nytt försök.')
    return { json, actorId: session.user.id }
  }
  async function loadOperations(operationId?: string) {
    if (statusPending.current) return
    statusPending.current = true; setStatusLoading(true)
    try {
      const { json } = await callServer({ action: 'status', ...(operationId ? { operationId } : {}) })
      if (!active.current) return
      const rows = operationId ? [json.operation] : json.operations
      if (!Array.isArray(rows)) throw Error('Statuslistan kunde inte verifieras.')
      const loaded = rows.map(readAdminDeleteOperation)
      setOperations(current => operationId ? [...current.filter(o => o.operationId !== operationId), ...loaded] : loaded)
      setStatusError(null)
    } catch { if (active.current) setStatusError('Raderingsstatus kunde inte läsas. Läs status igen innan du försöker radera något.') }
    finally { statusPending.current = false; if (active.current) setStatusLoading(false) }
  }
  async function fetchPreview(user: Pick<UserRow, 'id' | 'email'>): Promise<DryRunResult> {
    const { json, actorId } = await callServer({ action: 'preview', targetId: user.id })
    const operation = readAdminDeleteOperation(json.operation)
    if (operation.actorId !== actorId) throw Error('Granskningens administratör kunde inte verifieras.')
    const checkedAt = Date.parse(operation.expiresAt) - ADMIN_DELETE_PREVIEW_MAX_AGE_MS
    return { ...readAdminDeletePreview({ ...operation, success: true, action: 'dry-run' }, user, checkedAt), actorId, operation }
  }
  function previewAvailability(user: UserRow) {
    return actionAvailability({ busy: deleting || previewLoading !== null || statusLoading,
      busyReason: deleting ? 'Raderingsförsöket hanteras. Vänta tills kontrollen är klar.' : previewLoading ? 'Läser förhandsvisningen. Vänta tills den är klar.' : 'Läser raderingsstatus. Vänta tills den är klar.',
      blockedReason: user.role === 'admin' ? 'Administratörskonton kan inte raderas här.' : statusError })
  }
  async function handleDryRun(user: UserRow) {
    if (!active.current || deletionPending.current || previewPending.current || previewAvailability(user).disabled) return
    if (user.role === 'admin') return
    previewPending.current = true
    const sequence = ++previewSequence.current
    currentPreview.current = null
    setDryRun(null)
    setPreviewLoading(user.id)
    setPreviewBlocked(false)
    setMessage(null)
    try {
      const preview = await fetchPreview(user)
      if (!active.current || sequence !== previewSequence.current || deletionPending.current) return
      const blocked = !isAdminDeletePreviewCurrent(preview) || !adminDeleteCanConfirm(preview.operation, preview.actorId) || uncertainTargets.current.has(user.id) || statusError !== null
      currentPreview.current = blocked ? null : preview
      setDryRun(preview)
      setPreviewBlocked(blocked)
    } catch (err: unknown) {
      if (!active.current || sequence !== previewSequence.current || deletionPending.current) return
      setMessage({ text: 'Förhandsvisningen kunde inte verifieras: ' + errorMessage(err), type: 'error' })
    } finally {
      previewPending.current = false
      if (active.current && sequence === previewSequence.current) setPreviewLoading(null)
    }
  }

  async function handleDelete() {
    const reviewed = dryRun
    if (!active.current || !reviewed || currentPreview.current !== reviewed || deletionPending.current ||
        uncertainTargets.current.has(reviewed.userId)) return
    if (!isAdminDeletePreviewCurrent(reviewed)) {
      currentPreview.current = null
      setPreviewBlocked(true)
      return
    }
    deletionPending.current = true
    setDeleting(true)
    setDeleteSent(false)
    setMessage(null)
    let sent = false
    try {
      // Never retry confirm on transport failure; read the durable operation instead.
      const { json } = await callServer({ action: 'confirm', operationId: reviewed.operation.operationId,
        targetId: reviewed.userId, revision: reviewed.operation.revision }, reviewed.actorId, () => {
          if (currentPreview.current !== reviewed || !adminDeleteCanConfirm(reviewed.operation, reviewed.actorId)) throw Error('Granskningen är inte längre aktuell. Begär en ny förhandsvisning.')
          sent = true; setDeleteSent(true)
        })
      if (!active.current) return
      const operation = readAdminDeleteOperation(json.operation)
      if (operation.operationId !== reviewed.operation.operationId || operation.userId !== reviewed.userId) throw Error('Raderingssvaret gäller inte det granskade kontot.')
      currentPreview.current = null
      setOperations(current => [...current.filter(o => o.operationId !== operation.operationId), operation])
      if (operation.state === 'succeeded') {
        setMessage({ text: '✅ ' + reviewed.email + ' raderad.', type: 'success' })
        setDryRun(null)
        await loadUsers()
      } else {
        setPreviewBlocked(true)
        setDryRun({ ...reviewed, operation })
        setMessage({ text: adminDeleteStatusText(operation) + (json.code === 'ADMIN_DELETE_DISABLED' ? ' Serverns radering är avstängd.' : ''), type: 'error' })
      }
    } catch (err: unknown) {
      currentPreview.current = null
      if (sent) uncertainTargets.current.add(reviewed.userId)
      if (!active.current) return
      setPreviewBlocked(true)
      void loadOperations(reviewed.operation.operationId)
      setMessage({ text: sent ? 'Svaret på raderingsförsöket kunde inte läsas. Delar kan redan ha genomförts. Läs aktuell serverstatus nedan. Starta inte ett nytt försök. ' + errorMessage(err) :
        'Ingen radering skickades. Förhandskontrollen misslyckades: ' + errorMessage(err), type: 'error' })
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
    {previewLoading && <p id="admin-preview-reading" role="status" className="admin-waiting">Läser förhandsvisning för {users.find(user => user.id === previewLoading)?.email}…</p>}
    <section className="admin-users" aria-label="Beständig raderingsstatus">
      <header><div><h2>Raderingsstatus</h2><p>Pågående och oklara operationer visas även om målprofilen saknas. Läsning av status startar ingen radering.</p></div></header>
      {statusLoading && <p id="admin-status-reading" role="status">Läser raderingsstatus. Vänta tills den är klar.</p>}
      {statusError && <p id="admin-status-error" role="alert" className="admin-notice error">{statusError}</p>}
      <button type="button" className="sl-action admin-cancel min-h-11 px-4" disabled={deleting || statusLoading} aria-busy={statusLoading} onClick={() => void loadOperations()}>Läs raderingsstatus igen</button>
      {operations.map(operation => <div key={operation.operationId} className="admin-target"><p>{operation.email}</p><p>Konto-ID: {operation.userId}</p><p role="status">{adminDeleteStatusText(operation)}</p><p>Senast bekräftade steg: {operation.phase} av 6</p><button type="button" className="sl-action admin-cancel min-h-11" disabled={deleting || statusLoading} aria-busy={statusLoading} onClick={() => void loadOperations(operation.operationId)}>Läs status för operationen</button></div>)}
    </section>
    <section className="admin-users">
      <header><div><h2>Användare</h2><p>Granska rätt konto och berörda uppgifter innan permanent radering.</p></div><span className="admin-list-label">{loading?'Läser lista':listUnavailable?'Lista ej tillgänglig':`${users.length} konton`}</span></header>
      {loading?<p role="status" className="admin-empty">Laddar användare…</p>:users.length===0?<p className="admin-empty">{listUnavailable?'Användarlistan kunde inte visas.':'Inga användare att visa i den hämtade listan.'}</p>:<table>
        <caption className="sr-only">Registrerade användare, abonnemang, behörighet och raderingsförhandsvisning</caption>
        <thead><tr><th scope="col">Företag och konto</th><th scope="col">Abonnemang</th><th scope="col">Behörighet</th><th scope="col">Åtgärd</th></tr></thead>
        <tbody>{users.map(user=><tr key={user.id}>
          <td data-label="Företag och konto"><p className="admin-company">{user.company_name||'Företagsnamn saknas'}</p><p className="admin-email">{user.email}</p></td>
          <td data-label="Abonnemang"><div className="admin-subscription">{subscriptionBadge(user.subscription_type,user.subscription_end)}{user.subscription_end&&<span className="admin-end">t.o.m. {new Date(user.subscription_end).toLocaleDateString('sv-SE')}</span>}</div></td>
          <td data-label="Behörighet"><span className={user.role==='admin'?'admin-role admin':'admin-role'}>{user.role==='admin'?'Administratör':'Användare'}</span></td>
          <td data-label="Åtgärd"><button type="button" className="sl-action admin-review" onClick={()=>handleDryRun(user)} disabled={previewAvailability(user).disabled} aria-busy={previewAvailability(user).busy} aria-describedby={user.role==='admin'?`protected-${user.id}`:previewLoading?'admin-preview-reading':statusLoading?'admin-status-reading':statusError?'admin-status-error':undefined}>Förhandsgranska radering</button>{user.role==='admin'&&<p id={`protected-${user.id}`} className="admin-disabled-reason">Administratörskonton kan inte raderas här.</p>}
            {dryRun?.userId===user.id&&<AdminDeletePreviewDialog busy={deleting} onCancel={cancelPreview}>
              <header><p className="admin-dialog-kicker">Granskning inför permanent radering</p><h2 id="admin-preview-title">Radera användare?</h2>{deleting&&<p id="admin-deletion-pending" role="status" className="admin-waiting">{deleteSent ? 'Bekräftelsen behandlas på servern. Åtgärden kan inte avbrytas här. Vänta på resultatet.' : 'Kontrollerar underlaget igen. Ingen radering har skickats ännu. Vänta på resultatet.'}</p>}</header>
              <div className="admin-target"><p>{user.company_name||'Företagsnamn saknas'}</p><p>{dryRun.email}</p><p className="admin-end">Konto-ID: {dryRun.userId}</p></div>
              {message?.type==='error'&&<div role="alert" className="admin-notice error admin-dialog-error">{message.text}</div>}
              <div id="admin-preview-consequences" className="admin-consequences"><p>Det här tar bort användarens uppgifter permanent.</p><ul><li>Bokföring, rapportunderlag och historik tas bort.</li><li>Bilagor och inloggningskonto tas bort.</li><li>En kopplad Stripe-prenumeration avslutas innan dataraderingen fortsätter.</li><li>Ett begränsat administrativt raderingskvitto behålls för status och felsökning.</li><li>Raderingen kan inte ångras i appen.</li></ul></div>
              <section className="admin-counts"><h3>Berörda uppgifter</h3><p>Antal från förhandsvisningen. Kontrollera konto och omfattning. Underlaget kontrolleras igen före radering.</p><p>Kopplad Stripe-prenumeration: {dryRun.hasStripeSubscription ? 'Ja' : 'Nej'}</p><dl>{ADMIN_DELETE_DRY_RUN_COUNT_KEYS.map(key=><div key={key}><dt>{ADMIN_DELETE_DRY_RUN_COUNT_LABELS[key]}</dt><dd>{dryRun.counts[key] ?? 'Okänt'}</dd></div>)}</dl></section>
              {previewBlocked && <p id="admin-preview-blocked" role="alert" className="admin-notice error">{uncertainTargets.current.has(user.id) ? 'Ett tidigare raderingsförsök har oklart utfall. Radering är spärrad här tills utfallet har utretts separat.' : 'Radering är spärrad eftersom underlaget är ofullständigt eller inte längre aktuellt. Uppdatera förhandsvisningen och granska den igen.'}</p>}
              <footer><button type="button" data-safe-cancel disabled={deleting} onClick={cancelPreview} className="admin-cancel">Avbryt</button>{previewBlocked && !uncertainTargets.current.has(user.id) && <button type="button" disabled={deleting} onClick={() => void handleDryRun(user)} className="admin-cancel">Uppdatera förhandsvisning</button>}<button type="button" disabled={deleting || previewBlocked} aria-describedby={previewBlocked ? 'admin-preview-blocked' : undefined} onClick={handleDelete} className="admin-delete">{deleting ? deleteSent ? 'Raderar…' : 'Kontrollerar…' : 'Radera användare permanent'}</button></footer>
            </AdminDeletePreviewDialog>}
          </td>
        </tr>)}</tbody>
      </table>}
    </section>
  </div>
}
