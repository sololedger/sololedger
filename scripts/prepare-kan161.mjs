// Generate small, exact replacements from inspected live pg_get_functiondef bytes.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const live=JSON.parse(fs.readFileSync('docs/reviews/KAN-161/live-originals.json','utf8'))
const changed=new Map()
function edit(name,from,to){
 const f=live.functions.find(f=>f.name===name);assert(f,name)
 let d=changed.get(name)?.definition??f.definition
 assert.equal(d.split(from).length,2,'Unique patch anchor: '+name)
 d=d.replace(from,to);changed.set(name,{...f,definition:d})
}
const undoGuard=`
  -- KAN-161 / 157-01: no automatic reversal into another fiscal year.
  IF extract(year from v_reversal_date) <> extract(year from v_payment.booking_date) THEN
    RAISE EXCEPTION 'Betalningen kan inte ångras automatiskt över ett årsskifte. Intäkt, moms och kundfordran behöver stämmas av och rättas tillsammans. Ingen bokföring har ändrats.' USING ERRCODE='23514';
  END IF;
`
for(const name of ['customer_invoice_action_facts_3_v1','undo_customer_invoice_payment_atomic_core_kan153_3e'])
 edit(name,'v_reversal_date := greatest(current_date, v_payment.booking_date);','v_reversal_date := greatest(current_date, v_payment.booking_date);\n'+undoGuard)
function save(){
 let sql='-- KAN-161: stop unsupported invoice year transitions; protect final VAT close.\n-- No historical data updates, new tables, grants or report arithmetic.\n'
 for(const f of changed.values()){
  const original=live.functions.find(o=>o.signature===f.signature)
  const md5=createHash('md5').update(original.definition).digest('hex')
  sql+=`DO $pre$ BEGIN IF md5(pg_get_functiondef('${f.signature}'::regprocedure)) <> '${md5}' THEN RAISE EXCEPTION 'Stale KAN-161 preimage: ${f.name}'; END IF; END $pre$;\n${f.definition};\n`
 }
 fs.writeFileSync('supabase/migrations/20270101180000_kan161_invoice_year_end_guards.sql',sql.replaceAll('\r\n','\n').replace(/^[\t ]+$/gm,''))
 console.log('Prepared functions:',[...changed.keys()].join(', '))
}
// 157-02: registration/update and closing share a narrow owner-specific mutex.
// Take the existing accounting boundary first, this mutex second, VAT locks later.
const mutex=`PERFORM pg_advisory_xact_lock(hashtextextended('sololedger:invoice_vat_close:'||auth.uid()::text,0));`
for(const name of ['create_customer_invoice_atomic_core_kan153_3e','update_customer_invoice_unbooked_atomic_core_kan153_3e'])
 edit(name,'PERFORM public.lock_accounting_year_boundary(auth.uid(), false);','PERFORM public.lock_accounting_year_boundary(auth.uid(), false);\n  '+mutex)
edit('confirm_vat_action_review',' PERFORM public.vat_review_locks_v1(p_action,p_args,p_key);',` PERFORM public.lock_accounting_year_boundary(u,false);
 IF p_action='close' THEN ${mutex} END IF;
 PERFORM public.vat_review_locks_v1(p_action,p_args,p_key);`)
edit('close_vat_period_atomic','BEGIN RETURN',`BEGIN PERFORM public.lock_accounting_year_boundary(auth.uid(),false); ${mutex} RETURN`)
const closedYearGuard=`
  -- New facts must not appear behind an already closed final VAT period.
  IF EXISTS(SELECT 1 FROM public.vat_periods vp WHERE vp.user_id=v_user_id
    AND vp.source='sololedger' AND vp.status IN ('closed','declared')
    AND vp.period_end=make_date(extract(year from v_invoice_date)::integer,12,31)) THEN
    RAISE EXCEPTION 'Årets sista momsperiod är redan stängd eller deklarerad. Kundfakturan kräver separat avstämning och eventuell historisk rättelse. Ingen bokföring har ändrats.' USING ERRCODE='23514';
  END IF;
`
edit('customer_invoice_registration_plan_v1','  v_gross_amount := round((p_payload->>\'gross_amount\')::numeric, 2);',"  v_gross_amount := round((p_payload->>'gross_amount')::numeric, 2);\n"+closedYearGuard)
// Keep CRLF bytes of the inspected update function except for the exact insertion.
edit('update_customer_invoice_unbooked_atomic_core_kan153_3e','  v_target_year := public.customer_invoice_year_end_fiscal_year(v_invoice_date, v_service_date);',closedYearGuard.replace("vp.period_end=make_date(extract(year from v_invoice_date)::integer,12,31)","vp.period_end IN (make_date(extract(year from v_invoice_date)::integer,12,31),make_date(extract(year from v_invoice.invoice_date)::integer,12,31))")+'\n  v_target_year := public.customer_invoice_year_end_fiscal_year(v_invoice_date, v_service_date);')
const receivableGuard=`
  -- KAN-161: resolve known invoices before final VAT close, even if currently zero.
  IF v_period.period_end=make_date(extract(year from v_period.period_end)::integer,12,31)
    AND EXISTS(SELECT 1 FROM public.customer_invoices i WHERE i.user_id=v_user_id
      AND i.invoice_date<=v_period.period_end AND i.service_date<=v_period.period_end
      AND i.payment_status<>'cancelled'
      AND (i.payment_status='unpaid' OR i.paid_at>v_period.period_end)
      AND NOT EXISTS(SELECT 1 FROM public.customer_invoice_bookings b
        WHERE b.user_id=v_user_id AND b.invoice_id=i.id AND b.booking_kind='year_end_receivable'
          AND b.booking_date<=v_period.period_end)) THEN
    RAISE EXCEPTION 'Obetalda kundfakturor behöver stämmas av och bokföras som kundfordran före årets sista momsavslut. Gå till Kundfakturor och hantera bokslutet först.' USING ERRCODE='23514';
  END IF;
`
edit('vat_closing_facts_v1','  -- KAN-159: opening balances remain ledger balances, never new VAT.',receivableGuard+'\n  -- KAN-159: opening balances remain ledger balances, never new VAT.')
// 157-03: service date alone cannot establish whether work had begun.
// Conservatively reject this unsupported cross-year invoice, including legacy rows.
const advanceMessage='Kundfaktura med fakturadatum och tjänstedatum i olika år stöds inte. Förskott för arbete som inte har påbörjats kan kräva skuld i stället för intäkt. Hantera fakturan med redovisningshjälp; ändra inte datumen för att komma förbi spärren.'
const dateGuard=(invoiceDate,serviceDate)=>`IF extract(year from ${invoiceDate}) <> extract(year from ${serviceDate}) THEN RAISE EXCEPTION '${advanceMessage}' USING ERRCODE='23514'; END IF;`
edit('customer_invoice_registration_plan_v1','  v_gross_amount := round((p_payload->>\'gross_amount\')::numeric, 2);',"  v_gross_amount := round((p_payload->>'gross_amount')::numeric, 2);\n  "+dateGuard('v_invoice_date','v_service_date'))
edit('update_customer_invoice_unbooked_atomic_core_kan153_3e','  v_target_year := public.customer_invoice_year_end_fiscal_year(v_invoice_date, v_service_date);',dateGuard('v_invoice_date','v_service_date')+'\n  v_target_year := public.customer_invoice_year_end_fiscal_year(v_invoice_date, v_service_date);')
edit('customer_invoice_payment_rows_v1'," IF p_action='record_customer_invoice_payment_atomic'",' '+dateGuard('v_invoice.invoice_date','v_invoice.service_date')+"\n IF p_action='record_customer_invoice_payment_atomic'")
edit('customer_invoice_receivable_rows_v1','BEGIN RETURN','BEGIN '+dateGuard('v_invoice.invoice_date','v_invoice.service_date')+' RETURN')
edit('customer_invoice_review_plan_v1'," CASE p_action",` SELECT to_jsonb(i) INTO v_invoice FROM public.customer_invoices i WHERE i.user_id=u AND i.id=(p_args->>'p_invoice_id')::uuid;
 ${dateGuard("(v_invoice->>'invoice_date')::date","(v_invoice->>'service_date')::date")}
 CASE p_action`)
const advanceClose=`
  IF EXISTS(SELECT 1 FROM public.customer_invoices i WHERE i.user_id=v_user_id
    AND i.payment_status<>'cancelled' AND i.invoice_date<=v_period.period_end
    AND extract(year from i.invoice_date)<>extract(year from i.service_date)
    AND v_period.period_end=make_date(extract(year from i.invoice_date)::integer,12,31)) THEN
    RAISE EXCEPTION '${advanceMessage}' USING ERRCODE='23514';
  END IF;
`
edit('vat_closing_facts_v1','  -- KAN-161: resolve known invoices before final VAT close, even if currently zero.',advanceClose+'\n  -- KAN-161: resolve known invoices before final VAT close, even if currently zero.')
const unsafeReversal=`EXISTS(SELECT 1 FROM public.customer_invoice_bookings r
 JOIN public.customer_invoice_bookings o ON o.id=r.reverses_booking_id AND o.user_id=r.user_id
 WHERE r.user_id=v_user_id AND r.booking_kind='payment_same_year_reversal'
 AND extract(year from r.booking_date)<>extract(year from o.booking_date)`
const historicalMessage='En tidigare ångrad fakturabetalning berör olika år. Intäkt, moms, bank och kundfordran måste stämmas av före fortsatt bokslutshantering. Historisk rättelse kräver separat beslut.'
edit('customer_invoice_receivable_facts_v1',"  IF v_invoice.payment_status <> 'unpaid' THEN",`  IF ${unsafeReversal} AND r.invoice_id=v_invoice.id) THEN RAISE EXCEPTION '${historicalMessage}' USING ERRCODE='23514'; END IF;
  IF v_invoice.payment_status <> 'unpaid' THEN`)
edit('vat_closing_facts_v1','  -- KAN-161: resolve known invoices before final VAT close, even if currently zero.',`  IF ${unsafeReversal} AND (r.booking_date BETWEEN v_period.period_start AND v_period.period_end OR o.booking_date BETWEEN v_period.period_start AND v_period.period_end)) THEN RAISE EXCEPTION '${historicalMessage}' USING ERRCODE='23514'; END IF;
  -- KAN-161: resolve known invoices before final VAT close, even if currently zero.`)
edit('close_year_unchecked_inventory','  v_year_end := make_date(p_year, 12, 31);',`  v_year_end := make_date(p_year, 12, 31);
  IF EXISTS(SELECT 1 FROM public.customer_invoices i WHERE i.user_id=v_user_id AND i.payment_status<>'cancelled'
    AND extract(year from i.invoice_date)<>extract(year from i.service_date)
    AND p_year BETWEEN least(extract(year from i.invoice_date),extract(year from i.service_date)) AND greatest(extract(year from i.invoice_date),extract(year from i.service_date))) THEN
    RAISE EXCEPTION '${advanceMessage}' USING ERRCODE='23514';
  END IF;
  IF ${unsafeReversal} AND p_year IN (extract(year from r.booking_date),extract(year from o.booking_date))) THEN RAISE EXCEPTION '${historicalMessage}' USING ERRCODE='23514'; END IF;`)
save()
