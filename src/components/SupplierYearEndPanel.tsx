'use client'
import { economicActionMessages } from '@/lib/economicAction'
import { useLastVerifiedValue } from '@/hooks/useLastVerifiedValue'
import { useProfileContextReady } from '@/hooks/useProfileContextReady'
import { useEconomicAction } from '@/hooks/useEconomicAction'
import ResultNotice from './ResultNotice'
import EconomicActionNotice from './EconomicActionNotice'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { getSupplierYearEndInvoices, openSupplierAttachment, submitSupplierCommand, supplierExpenseChoices, SupplierRejectedError,
  type SupplierYearEndInvoice, type SupplierCommand } from '@/lib/supplierYearEnd'
import SwedishDateInput from '@/components/SwedishDateInput'
import AccountingAttachmentHistory from './AccountingAttachmentHistory'
import {formatIsoDateSv} from '@/lib/dateUi'
import { actionAvailability, formActionAvailability, type ActionConditions } from '@/lib/actionAvailability'
import { useActionForms } from '@/hooks/useActionForms'
import ActionReason from './ActionReason'
import { useSupplierYearEndReview } from '@/hooks/useSupplierYearEndReview'
import SupplierYearEndReview from './SupplierYearEndReview'
import { requireProfileContext, isCurrentProfileContext } from '@/lib/profileContext'

interface Props {
  owner: string; selectedYear: number; isYearLocked: boolean
  accountingReady?: boolean
  externalActionReason?: string | null; externalBusy?: boolean
  onUploadAttachment: (file: File, plannedPath?: string) => Promise<string>; onBookkeepingChanged: () => Promise<void>
  onOpenBookkeeping?: (year: number) => void
}
const money = (n: number) => Number(n).toLocaleString('sv-SE',{minimumFractionDigits:2,maximumFractionDigits:2})
const inputClass = 'block min-h-11 w-full min-w-0 max-w-full rounded-xl border border-gray-300 bg-white p-3 text-base text-gray-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700'
const buttonClass = 'min-h-11 max-w-full rounded-xl border px-4 py-3 text-sm font-semibold whitespace-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700'
export default function SupplierYearEndPanel({owner,selectedYear,isYearLocked,accountingReady=true,externalActionReason=null,externalBusy=false,onUploadAttachment,onBookkeepingChanged,onOpenBookkeeping}: Props) {
  const { action, state: actionState } = useEconomicAction()
  const [rows,setRows] = useState<SupplierYearEndInvoice[]>([])
  const [ready,setReady] = useState(false)
  const [error,setError] = useState('')
  const [notice,setNotice] = useState('')
  const [pending,setPending] = useState<SupplierCommand | null>(null)
  const [busy,setBusy] = useState(false)
  const [storageReady,setStorageReady] = useState(false)
  const [storageError,setStorageError] = useState('')
  const [file,setFile] = useState<File | null>(null)
  const [fileError,setFileError] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)
  const fileButton = useRef<HTMLButtonElement>(null)
  const fileId = useId()
  const fileLabelId = useId()
  const fileNameId = useId()
  const fileErrorId = useId()
  const [invoiceDate,setInvoiceDate]=useState('')
  const [receivedDate,setReceivedDate]=useState('')
  const [paymentDates,setPaymentDates]=useState<Record<string,string>>({})
  const inFlight = useRef(false)
  const loadSeq = useRef(0)
  const alive = useRef(true)
  const key = `sololedger.supplierYearEnd.${owner}`
  const { connect: connectForms, observe: observeForms, reason: formReason } = useActionForms()
  const [formRevision,setFormRevision]=useState(0)
  const profileReady = useProfileContextReady()
  const verifiedActionReason = useLastVerifiedValue(externalActionReason, profileReady)
  const review = useSupplierYearEndReview(owner,JSON.stringify([selectedYear,rows,formRevision,accountingReady,verifiedActionReason,externalBusy]),file)
  async function load() {
    const seq=++loadSeq.current
    setReady(false); setRows([]); setError('')
    try {
      const data=await getSupplierYearEndInvoices(selectedYear,owner)
      if(alive.current && seq===loadSeq.current) {setRows(data);setReady(true);return true}
      return false
    } catch {if(alive.current && seq===loadSeq.current) setError('Skulderna kunde inte hämtas. Inga tidigare belopp visas. Försök igen.');return false}
  }
  useEffect(()=>{
    alive.current=true
    let disposed=false
    void Promise.resolve().then(()=>{
    if(disposed)return
    try {
      const saved=localStorage.getItem(key)
      if(saved) {
        const parsed=JSON.parse(saved)
        if(parsed.owner!==owner || typeof parsed.command?.request_key!=='string' || typeof parsed.command?.action!=='string') throw Error('invalid')
        setPending(parsed.command)
      }
      setStorageReady(true)
    } catch {setStorageError('Det sparade försöket kunde inte läsas. Skapa ingen ny bokning innan det kontrollerats.'); return}
    void load()
    })
    return ()=>{disposed=true;alive.current=false}
    // Parent keys the panel by owner and year, including auth generation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[owner,selectedYear,key])
  async function perform(command: SupplierCommand, recover=false, upload: File|null=null, assertReview?:()=>void) {
    const wording = command.action === 'pay' ? economicActionMessages.supplierPay
      : command.action === 'undo_payment' ? economicActionMessages.supplierUndoPayment
      : command.action === 'cancel' ? economicActionMessages.supplierCancelDebt
      : economicActionMessages.supplierBook
    if(inFlight.current || !action.begin(wording)) return
    inFlight.current=true;setBusy(true);setNotice('')
    let confirmed=false
    try {
      const ticket=requireProfileContext()
      if(ticket.userId!==owner)throw new Error('Inloggningen har ändrats.')
      if(!recover && (command.review_version!==1 || !command.expected_review))throw new Error('Granska först innan du bekräftar ett nytt försök.')
      if(!storageReady || !navigator.locks) throw new Error('Säker bokningslagring saknas. Använd en uppdaterad webbläsare och kontrollera det sparade försöket.')
      await navigator.locks.request(`sololedger.supplierYearEnd.${owner}`,{ifAvailable:true},async lock=>{
      if(!lock){
        const saved=localStorage.getItem(key)
        if(saved){const previous=JSON.parse(saved);if(previous.owner===owner&&alive.current)setPending(previous.command)}
        throw new Error('Ett försök hanteras i en annan flik. Kontrollera samma försök innan du fortsätter.')
      }
      requireProfileContext(ticket)
      if(!alive.current)throw new Error('Vyn har ändrats före sändning.')
      assertReview?.()
      const saved=localStorage.getItem(key)
      if(saved && saved!==JSON.stringify({owner,command})) {
        const previous=JSON.parse(saved)
        if(previous.owner!==owner) throw new Error('Försökets ägare kunde inte verifieras.')
        setPending(previous.command)
        throw new Error('Ett annat sparat försök finns. Återuppta det först.')
      }
      // Persist the exact immutable request before submitting; reload replays this key/payload.
      localStorage.setItem(key,JSON.stringify({owner,command}))
      setPending(command)
      if(upload){
        const path=String(command.attachment_path)
        const uploaded=await onUploadAttachment(upload,path)
        if(uploaded!==path)throw new Error('Bilagan överensstämmer inte med granskningen. Behåll försöket.')
      }
      requireProfileContext(ticket)
      if(!alive.current)throw new Error('Vyn har ändrats före sändning. Behåll försöket.')
      assertReview?.()
      action.sent()
      let receipt
      try {receipt=await submitSupplierCommand(owner,command,recover)}
      catch(e){
        if(e instanceof SupplierRejectedError && localStorage.getItem(key)===JSON.stringify({owner,command})) {
          localStorage.removeItem(key)
          if(alive.current&&isCurrentProfileContext(ticket))setPending(null)
        }
        throw e
      }
      confirmed=true
      if(localStorage.getItem(key)!==JSON.stringify({owner,command}))throw new Error('Det sparade försöket ändrades. Kontrollera kvittot igen.')
      localStorage.removeItem(key)
      if(!alive.current||!isCurrentProfileContext(ticket))return
      setPending(null)
      review.close()
      action.confirm(`${wording.done} VER-${receipt.ver_nr}. Kontrollera journalen i Bokföring.`)
      await action.refresh(async () => { const ok = await load(); await onBookkeepingChanged(); return ok })
      })
    } catch(e) {
      action.fail(e instanceof SupplierRejectedError && !confirmed)
      if(!alive.current)return
      if(e instanceof SupplierRejectedError && !confirmed) {
        setNotice(`Ingen ny bokning genomfördes: ${e.message}`)
      } else setNotice(action.current.message)
    } finally {action.end();inFlight.current=false;if(alive.current)setBusy(false)}
  }
  async function book(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if(formActionAvailability(e.currentTarget,registrationConditions).disabled)return
    if(pending || busy || inFlight.current || !storageReady || !ready || isYearLocked || !file)return
    const form=e.currentTarget
    const values=new FormData(form)
    await review.start(async()=>{
      const ext=file.name.split('.').pop()?.toLowerCase()
      if(!ext||!['pdf','jpg','jpeg','png','webp'].includes(ext))throw new Error('Välj en PDF eller bild som fakturabilaga.')
      const path=`${owner}/${crypto.randomUUID()}.${ext}`
      const command: Record<string,unknown>={action:'book',fiscal_year:selectedYear,
        country:'SE',currency:'SEK',invoice_kind:'ordinary_expense',wholly_unpaid:true,delivered_in_year:true,
        not_previously_booked:true,not_credit_or_partial:true,attachment_path:path}
      for(const name of ['supplier_name','supplier_identity','invoice_number','invoice_date','received_date','expense_account','deduction']) command[name]=String(values.get(name)??'')
      for(const name of ['gross_amount','vat_rate','invoice_vat']) command[name]=Number(values.get(name))
      return command
    })
  }
  function act(row: SupplierYearEndInvoice,action: string,form: HTMLFormElement) {
    if(formActionAvailability(form,supplierActionConditions(row,action)).disabled)return
    if(pending || busy || !storageReady)return
    const values=new FormData(form)
    const command:Record<string,unknown>={action,invoice_id:row.id}
    if(action==='pay'){command.payment_date=String(values.get('payment_date'));command.paid_amount=Number(values.get('paid_amount'))}
    else command.reason=String(values.get('reason'))
    void review.start(async()=>command)
  }
  async function confirmReview(){
    const draft=review.review
    if(!draft||busy)return
    try{
      review.assertCurrent(draft)
      const command:SupplierCommand={...draft.input,action:draft.server.action,request_key:crypto.randomUUID(),review_version:1,expected_review:draft.server}
      await perform(command,false,draft.server.action==='book'?draft.file:null,()=>review.assertCurrent(draft))
      review.close()
    }catch(e){setNotice(e instanceof Error?e.message:'Granska igen innan du bekräftar.')}
  }
  const blockedReason = busy ? 'Bokning pågår. Vänta på bekräftelsen innan du fortsätter.'
    : pending ? 'Ett tidigare försök behöver bekräftas. Välj Återuppta samma försök först.'
    : !storageReady ? 'Säker bokningslagring kunde inte kontrolleras. Kontrollera det sparade försöket innan du fortsätter.' : ''
  const registrationReason = blockedReason || (isYearLocked ? 'Året är låst. Nya bokslutsskulder kan inte läggas till.' : '')
  const supplierConditions: ActionConditions = { busy: busy || review.loading || externalBusy, blockedReason: externalActionReason || blockedReason || (!ready ? 'Läs in skulderna innan du fortsätter.' : null) }
  const registrationConditions: ActionConditions = { ...supplierConditions, blockedReason: supplierConditions.blockedReason || (!accountingReady ? 'Läs in årets ekonomiska uppgifter före en ny bokslutsskuld.' : registrationReason) }
  const registrationState = actionAvailability({ ...registrationConditions, validationReason: formReason('book') })
  function supplierActionConditions(row: SupplierYearEndInvoice, action: string): ActionConditions {
    // Apply only the already known year lock to this action's actual date.
    // Payment in a later open year must remain possible for an older debt.
    const date = action === 'pay' ? paymentDates[row.id] : action === 'undo_payment'
      ? row.events?.filter(event => event.kind === 'payment').at(-1)?.event_date : `${row.fiscal_year}-12-31`
    return { ...supplierConditions, blockedReason: supplierConditions.blockedReason ||
      (isYearLocked && date?.slice(0,4) === String(selectedYear) ? 'Räkenskapsåret för denna åtgärd är låst.' : null) }
  }
  return <><section ref={connectForms} onInput={()=>{observeForms();setFormRevision(n=>n+1)}} onChange={()=>{observeForms();setFormRevision(n=>n+1)}} aria-label="Bokslutsskulder" className="sl-supplier min-w-0 w-full space-y-5 pb-6">
    <header className="space-y-4 rounded-[2rem] border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
    <h2 className="text-xl font-bold">Obetalda leverantörsfakturor vid bokslut {selectedYear}</h2>
    <div className="grid gap-6 text-sm leading-relaxed text-gray-700 lg:grid-cols-2">
    <section aria-label="Vad ska jag göra?" className="min-w-0 max-w-prose space-y-3">
    <h3 className="font-semibold text-gray-900">Vad ska jag göra?</h3>
    <p>Öppna fakturorna och jämför med bankens betalningar till och med 31 december. Ta bara med helt obetalda svenska kostnadsfakturor i SEK som hör till året. Du bekräftar själv att alla underlag finns med; SoloLedger kan inte hitta saknade fakturor.</p>
    </section>
    <section aria-label="Viktigt att känna till" className="min-w-0 max-w-prose space-y-3">
    <h3 className="font-semibold text-gray-900">Viktigt att känna till</h3>
    <p>Först bokas kostnad, eventuell avdragsgill moms och skuld den 31 december. När betalningen kommer nästa år öppnar du samma skuld här. <strong>Bokför inte betalningen som en ny vanlig kostnad.</strong></p>
    <p className="text-sm">Delbetalningar, kreditfakturor, utlandsinköp, inventarier, lager, förskott och osäker eller delvis avdragsgill moms stöds inte här. Stanna och kontrollera underlaget; ingen automatisk alternativ bokning görs.</p>
    </section>
    </div>
    </header>
    <section aria-label="Registrerade bokslutsskulder" className="min-w-0 space-y-4 rounded-[2rem] border border-gray-200 bg-white p-4 shadow-sm sm:p-6">
    <h3 className="text-lg font-bold text-gray-900">Registrerade bokslutsskulder</h3>
    {error && <p role="alert">{error}</p>}
    {storageError && <p role="alert">{storageError}</p>}
    {review.error && <p role="alert">{review.error}</p>}
    {review.loading && <p role="status">Hämtar skuldgranskningen…</p>}
    <EconomicActionNotice state={actionState} detail={actionState.kind !== 'succeeded' ? notice || undefined : undefined} />
    {busy && actionState.kind === 'idle' && <p role="status">Underlaget behandlas. Vänta på resultatet. Stängning avbryter inte en redan skickad åtgärd.</p>}
    {notice && (actionState.kind === 'idle' || actionState.kind === 'succeeded') && <ResultNotice kind="error" message={notice} />}
    <button type="button" disabled={busy} onClick={()=>void load()} className={buttonClass+' w-full border-gray-300 sm:w-auto'}>Läs in skulderna igen</button>
    {pending && <div className="rounded-lg border border-amber-500 p-3"><p>Ett sparat försök behöver bekräftas. Inga nya försök kan skapas under tiden.</p>
      <button disabled={busy} onClick={()=>void perform(pending,true)} className={buttonClass+' mt-3 w-full border-emerald-700 bg-emerald-700 text-white sm:w-auto'}>Återuppta samma försök</button></div>}
    {!ready && !error && <p>Hämtar rätt års skulder…</p>}
    {ready && <>
      <p>{rows.filter(r=>r.status==='booked').length} registrerade obetalda bokslutsskulder till och med {selectedYear}. En registrerad post är också bokförd.</p>
      {rows.map(row=>{
        const payState=actionAvailability({...supplierActionConditions(row,'pay'),validationReason:formReason(row.id+'-pay')})
        const reverseState=actionAvailability({...supplierActionConditions(row,row.status==='paid'?'undo_payment':'cancel'),validationReason:formReason(row.id+'-reverse')})
        return <article key={row.id} className="min-w-0 space-y-4 rounded-2xl border border-gray-200 p-4 break-words sm:p-5">
        <header className="grid min-w-0 gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] md:items-start">
        <h4 className="min-w-0 font-bold [overflow-wrap:anywhere]">{row.supplier_name} · {row.invoice_number}</h4>
        <p className="min-w-0 text-sm md:text-right">Bokslut {row.fiscal_year}: <strong className="tabular-nums">{money(row.gross_amount)} kr.</strong> <span className="mt-1 block font-semibold text-gray-700">{row.status==='booked'?'Bokförd skuld, ännu inte betald':row.status==='paid'?'Betalningen är bokförd':'Rättad med spegelbokning'}.</span></p>
        </header>
        <p className="max-w-prose text-sm text-gray-600">Fakturamoms {money(row.invoice_vat)} kr; avdragsgill del {money(row.deductible_vat)} kr.</p>
        <div className="flex min-w-0 flex-wrap items-start gap-3">
        <button type="button" className={buttonClass+' w-full border-gray-300 sm:w-auto'} onClick={()=>void openSupplierAttachment(owner,row.attachment_path).catch(()=>setNotice('Bilagan kunde inte öppnas. Försök igen.'))}>Öppna fakturabilagan</button>
        <AccountingAttachmentHistory owner={owner} entityType="supplier_invoice" entityId={row.id} locked={isYearLocked} onUpload={onUploadAttachment} />
        </div>
        {row.events?.map((event,i)=><p key={i} className="max-w-prose text-sm">
          {{year_end:'Bokslutsskuld',payment:'Betalning',payment_reversal:'Återförd betalning',year_end_reversal:'Återförd skuld'}[event.kind] ?? 'Bokföringshändelse'} {formatIsoDateSv(event.event_date)} · VER-{event.ver_nr}
          {onOpenBookkeeping && <button type="button" className="min-h-11 max-w-full px-2 py-2 underline focus-visible:outline-2 focus-visible:outline-offset-2" onClick={()=>onOpenBookkeeping(Number(event.event_date.slice(0,4)))}>Visa i Bokföring</button>}
        </p>)}
        {row.status==='booked' && <form data-action-id={row.id+'-pay'} onSubmit={e=>{e.preventDefault();act(row,'pay',e.currentTarget)}} className="grid min-w-0 gap-3 rounded-xl bg-gray-50 p-3 md:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end sm:p-4">
          <label className="block min-w-0 text-sm font-medium">Betalningsdatum <SwedishDateInput ariaLabel="Betalningsdatum" value={paymentDates[row.id]??''} onChange={v=>setPaymentDates(p=>({...p,[row.id]:v}))} required min={`${row.fiscal_year+1}-01-01`} className={inputClass}/><input type="hidden" name="payment_date" value={paymentDates[row.id]??''}/></label>
          <label className="block min-w-0 text-sm font-medium">Hela beloppet som betalats (kr) <input name="paid_amount" type="number" step="0.01" required defaultValue={row.gross_amount} className={inputClass}/></label>
          <div className="md:col-span-2 xl:col-span-1"><button disabled={payState.disabled} aria-busy={payState.busy} className={'sl-action '+buttonClass+' w-full border-emerald-700 bg-emerald-700 text-white'} aria-describedby={payState.disabled ? fileId+row.id+'-pay-reason' : undefined}>Granska betalning</button><ActionReason id={fileId+row.id+'-pay-reason'} state={payState}/></div>
        </form>}
        {row.status!=='cancelled' && <details className="min-w-0 border-t border-gray-100 pt-2 text-sm"><summary className="min-h-11 cursor-pointer py-3 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2">Rätta en felbokning</summary><p className="max-w-prose leading-relaxed">Historiken sparas. Rättelse görs på ursprungsdatum och stoppas om året eller relevant momsperiod är låst. En betald skuld behöver först få betalningen återförd. Registrera sedan korrekt underlag om själva skulden var fel.</p>
          <form data-action-id={row.id+'-reverse'} onSubmit={e=>{e.preventDefault();act(row,row.status==='paid'?'undo_payment':'cancel',e.currentTarget)}} className="mt-3 max-w-3xl space-y-3">
            <label className="block min-w-0">Orsak <input name="reason" required minLength={5} maxLength={300} className={inputClass}/></label>
            <button disabled={reverseState.disabled} aria-busy={reverseState.busy} aria-describedby={reverseState.disabled ? fileId+row.id+'-reverse-reason' : undefined} className={'sl-action '+buttonClass+' w-full border-gray-300 sm:w-auto'}>{row.status==='paid'?'Granska betalningsångring':'Granska makulering'}</button><ActionReason id={fileId+row.id+'-reverse-reason'} state={reverseState}/>
          </form></details>}
      </article>})}
    </>}
    </section>
    {ready && <details open className="min-w-0 rounded-[2rem] border border-gray-200 bg-white p-4 shadow-sm sm:p-6"><summary className="min-h-11 cursor-pointer py-2 text-lg font-bold focus-visible:outline-2 focus-visible:outline-offset-2">Registrera och bokför en obetald faktura för {selectedYear}</summary>
        {!accountingReady ? <p>Årets ekonomiska uppgifter kunde inte kontrolleras. Läs om dem före en ny bokslutsskuld. Ett sparat försök kan fortfarande återupptas säkert.</p>
          : isYearLocked && <p>Året är låst. Nya bokslutsskulder kan inte läggas till.</p>}
        <form data-action-id="book" onSubmit={book} className="mt-3 space-y-3">
          <fieldset disabled={busy||!!pending||isYearLocked||!storageReady} className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
            <h4 className="border-b border-gray-100 pb-2 font-semibold md:col-span-2">Leverantör och faktura</h4>
            <label className="block min-w-0">Leverantörens namn <input name="supplier_name" required maxLength={160} className={inputClass}/></label>
            <label className="block min-w-0">Leverantörens organisations- eller personnummer (10 siffror) <input name="supplier_identity" required pattern={'[0-9 \\-]{10,12}'} className={inputClass}/></label>
            <label className="block min-w-0">Fakturanummer <input name="invoice_number" required maxLength={80} className={inputClass}/></label>
            <label className="block min-w-0">Fakturadatum <SwedishDateInput ariaLabel="Fakturadatum" value={invoiceDate} onChange={setInvoiceDate} required min={`${selectedYear}-01-01`} max={`${selectedYear}-12-31`} className={inputClass}/><input type="hidden" name="invoice_date" value={invoiceDate}/></label>
            <label className="block min-w-0">Datum du fick fakturan <SwedishDateInput ariaLabel="Datum du fick fakturan" value={receivedDate} onChange={setReceivedDate} required max={`${selectedYear}-12-31`} className={inputClass}/><input type="hidden" name="received_date" value={receivedDate}/></label>
            <label className="block min-w-0">Vad gäller inköpet? <select name="expense_account" required defaultValue="" className={inputClass}><option value="" disabled>Välj vanlig kostnad</option>{supplierExpenseChoices.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
            <h4 className="border-b border-gray-100 pb-2 font-semibold md:col-span-2">Belopp och moms</h4>
            <label className="block min-w-0">Hela fakturabeloppet inklusive moms (SEK) <input name="gross_amount" type="number" min="0.01" step="0.01" required className={inputClass}/></label>
            <label className="block min-w-0">Fakturans svenska momssats <select name="vat_rate" required defaultValue="" className={inputClass}><option value="" disabled>Kontrollera fakturan</option>{[0,6,12,25].map(n=><option key={n} value={n}>{n} %</option>)}</select></label>
            <label className="block min-w-0">Momsbelopp som faktiskt står på fakturan (kr) <input name="invoice_vat" type="number" min="0" step="0.01" required className={inputClass}/></label>
            <label className="block min-w-0">Rätt att dra av denna moms <select name="deduction" required defaultValue="" className={inputClass}><option value="" disabled>Kontrollera avdragsrätten</option><option value="none">Ingen avdragsrätt – hela fakturan blir kostnad</option><option value="full">Full avdragsrätt för detta inköp</option></select></label>
            <h4 className="border-b border-gray-100 pb-2 font-semibold md:col-span-2">Underlag och bekräftelse</h4>
            <div role="group" aria-labelledby={fileLabelId} className="min-w-0 md:col-span-2">
              <label id={fileLabelId} htmlFor={fileId} className="block">Fakturabilaga</label>
              <input ref={fileInput} id={fileId} type="file" accept=".pdf,.jpg,.jpeg,.png,.webp" required tabIndex={-1} className="sr-only" aria-invalid={fileError} aria-describedby={fileError ? fileErrorId : undefined}
                onInvalid={e=>{e.preventDefault();setFileError(true);fileButton.current?.focus()}}
                onChange={e=>{setFile(e.target.files?.[0]??null);setFileError(false)}}/>
              <div className="mt-1 flex min-w-0 flex-wrap items-center gap-3 rounded-xl border border-gray-300 p-3">
                <button ref={fileButton} type="button" aria-describedby={fileNameId} onClick={()=>fileInput.current?.click()} className={buttonClass+' shrink-0 border-gray-300 bg-white'}>Välj fil</button>
                <span id={fileNameId} role="status" className="min-w-0 break-all text-sm">{file?.name ?? 'Ingen fil vald'}</span>
              </div>
              {fileError && <p id={fileErrorId} role="alert" className="mt-2 text-sm text-red-700">Välj en fakturabilaga innan du registrerar.</p>}
            </div>
            <label className="flex max-w-prose items-start gap-4 rounded-xl bg-gray-50 p-3 text-base leading-7 md:col-span-2"><input type="checkbox" required className="mt-1 size-5 shrink-0"/> <span>Jag har kontrollerat att detta är en svensk vanlig kostnad i SEK för leverans under {selectedYear}, helt obetald 31 december, inte tidigare bokförd och utan kredit eller delbetalning. Moms och avdragsrätt är klara.</span></label>
            <p className="max-w-prose text-sm leading-relaxed md:col-span-2">Granska när årets underlag är klart. Först när du bekräftar granskningen bokförs skulden den 31 december. Fakturan betalas inte och året låses inte.</p>
            <div className="md:col-span-2"><button type="submit" disabled={registrationState.disabled} aria-busy={registrationState.busy} aria-describedby={registrationState.disabled ? fileId+'-book-reason' : undefined} className={'sl-action '+buttonClass+' w-full justify-self-start border-emerald-700 bg-emerald-700 text-white sm:w-auto'}>{busy ? 'Bokför…' : 'Granska bokslutsskuld'}</button>
            <ActionReason id={fileId+'-book-reason'} state={registrationState} /></div>
          </fieldset>
        </form>
      </details>}
  </section>{review.review&&<SupplierYearEndReview draft={review.review} busy={busy} onBack={review.close} onConfirm={confirmReview}/>}</>
}
