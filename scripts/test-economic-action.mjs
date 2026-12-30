import assert from 'node:assert/strict'
import { readFile, mkdir, writeFile } from 'node:fs/promises'
import ts from 'typescript'
import { build, transform } from 'esbuild'
import {prepareHandlerFixture,handlerOwner} from './economic-action-compatibility-fixture.mjs'
const correctionYearOnly = process.argv.includes('--correction-year-only')
if (!correctionYearOnly) await import('./test-economic-action-wording.mjs')

const root = process.cwd()
const core = await transform(await readFile('src/lib/economicAction.ts', 'utf8'), { loader: 'ts', format: 'esm' })
const { createEconomicAction, economicActionMessages } = await import('data:text/javascript;base64,' + Buffer.from(core.code).toString('base64'))
const standardCore = await build({ entryPoints:['src/lib/standardBookingAttempt.ts'], bundle:true, write:false, platform:'node', format:'esm', metafile:true })
assert(Object.keys(standardCore.metafile.inputs).every(p=>/^src\/lib\/(standardBookingAttempt|ordinaryBookingReview|periodizedBookingReview|purchaseBookingAttempt)\.ts$/.test(p)), 'Only pure attempt/review modules may enter this handler test')
const standard = await import('data:text/javascript;base64,' + Buffer.from(standardCore.outputFiles[0].text).toString('base64'))
const checks = []
const noop = () => {}
const ref = value => ({ current: value })
class Rejected extends Error {}

// Compile actual handler bodies, with synthetic dependencies only. No application
// transport, SDK, database, subprocess, or real accounting service is imported.
async function handler(file, name, scope) {
  const source = ts.createSourceFile(file, await readFile(file, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  let node
  function visit(n) {
    if ((ts.isFunctionDeclaration(n) || ts.isVariableDeclaration(n)) && n.name?.getText(source) === name) node = n
    ts.forEachChild(n, visit)
  }
  visit(source)
  assert(node, `${file}: ${name}`)
  const declaration = ts.isVariableDeclaration(node)
    ? 'const ' + name + ' = ' + (ts.isCallExpression(node.initializer) ? node.initializer.arguments[0].getText(source) : node.initializer.getText(source))
    : node.getText(source)
  const { code } = await transform(declaration, { loader: 'tsx', target: 'es2022' })
  return new Function(...Object.keys(scope), code + '\nreturn ' + name)(...Object.values(scope))
}

for (const outcome of (correctionYearOnly ? [] : ['success', 'read_throw', 'read_false', 'lost', 'rejected'])) {
  const action = createEconomicAction(noop)
  assert(action.begin('Behandlas'))
  assert(!action.begin('Dubbelklick'))
  action.sent()
  if (outcome === 'lost' || outcome === 'rejected') action.fail(outcome === 'rejected')
  else {
    action.confirm('Bekräftad VER-42.')
    await action.refresh(async () => { if (outcome === 'read_throw') throw Error('private SQL'); return { ok: outcome !== 'read_false' } })
  }
  action.end()
  assert.equal(action.current.kind, ({ success: 'succeeded', read_throw: 'refresh_failed', read_false: 'refresh_failed', lost: 'unknown', rejected: 'rejected' })[outcome])
  assert(!action.current.message.includes('private SQL'))
  if (outcome.startsWith('read')) assert(action.current.message.includes('VER-42'))
  checks.push('controller:' + outcome)
}

const invoice = { id: '00000000-0153-4000-8000-000000000003', invoiceNumber: 'SYN-1', customerName: 'Syntetisk kund', description: 'Syntetisk', bookings: [] }
const supplierSample=JSON.parse(await readFile('tests/fixtures/supplierYearEndReview.json','utf8'))[0]
const reviewedSupplier=JSON.parse(JSON.stringify(supplierSample).replaceAll(supplierSample.u,handlerOwner))
const cases = [
  ['src/components/CustomerInvoicesPanel.tsx', 'handleCreateInvoice', 'createCustomerInvoice', [{ preventDefault: noop }]],
  ['src/components/CustomerInvoicesPanel.tsx', 'handleEditInvoice', 'updateCustomerInvoiceUnbooked', [invoice, { preventDefault: noop,currentTarget:{isConnected:true} }]],
  ['src/components/CustomerInvoicesPanel.tsx', 'handleBookAllYearEndReceivables', 'bookCustomerInvoiceYearEndReceivable', []],
  ['src/components/CustomerInvoicesPanel.tsx', 'handlePayment', 'recordCustomerInvoicePayment', [invoice]],
  ['src/components/CustomerInvoicesPanel.tsx', 'handleBookYearEndReceivable', 'bookCustomerInvoiceYearEndReceivable', [invoice]],
  ['src/components/CustomerInvoicesPanel.tsx', 'confirmUndoPayment', 'undoCustomerInvoicePayment', []],
  ['src/components/FixedAssetsPanel.tsx', 'handleSubmit', 'bookFixedAssetAcquisition', [{ preventDefault: noop }]],
  ['src/components/FixedAssetsPanel.tsx', 'handleDepreciation', 'bookFixedAssetDepreciation', []],
  ['src/components/FixedAssetsPanel.tsx', 'handleRetire', 'retireFixedAsset', [invoice]],
  ['src/components/ProfileSettings.tsx', 'handleUndoSieImport', 'rpc', [{ ...invoice, status: 'completed', filename: 'syntetisk.se' }]],
  ['src/components/SieImportModal.tsx', 'handleImport', 'importSieBatch', []],
  ['src/app/page.tsx', 'handleDelete', 'createCorrectionTransaction', [invoice]],
  ['src/app/page.tsx', 'handleLockYear', 'closeYear', []],
  ['src/app/page.tsx', 'handleVatV2RuntimeBooking', 'bookVatV2EuServiceReverseChargeTransaction', [{ date: '2026-12-22' }, null]],
  ['src/app/page.tsx', 'runStandardBooking', 'bookStandardBookingAttempt', [true]],
  ['src/app/page.tsx', 'handleAddTransaction', 'updateTransaction', [{ preventDefault: noop }]],
  ['src/components/Momsrapport.tsx', 'handleClosePeriod', 'closeVatPeriod', []],
  ['src/components/Momsrapport.tsx', 'handleDeclarePeriod', 'declareVatPeriod', []],
  ['src/components/Momsrapport.tsx', 'handleRecordSettlement', 'recordVatSettlement', []],
  ['src/components/Momsrapport.tsx', 'handleRecordTaxAccountMovement', 'recordTaxAccountMovement', []],
  ['src/components/VatPeriodCreationPanel.tsx', 'confirm', 'createMissingVatPeriods', []],
  ['src/components/SupplierYearEndPanel.tsx', 'perform', 'submitSupplierCommand', [{...reviewedSupplier.p,request_key:crypto.randomUUID(),review_version:1,expected_review:reviewedSupplier.plan}]],
]
for (const [file, name, writeName, args] of cases.filter(([, name]) => !correctionYearOnly || ['handleDelete', 'handleLockYear'].includes(name))) {
  const modes = ['success', 'read_throw', 'lost']
  if (['runStandardBooking', 'perform', 'handleImport'].includes(name)) modes.push('rejected')
  if (name === 'handleBookAllYearEndReceivables') modes.push('partial_read_fail')
  for (const mode of modes) {
    let action = createEconomicAction(noop)
    let writes = 0, reads = 0, release
    const importMessages = []
    const gate = new Promise(resolve => { release = resolve })
    const write = async () => {
      writes++; await gate
      if (mode === 'lost') throw Error('private response lost after synthetic commit')
      if (mode === 'partial_read_fail' && writes === 2) throw Error('private second response lost')
      if (mode === 'rejected') {
        if (name === 'runStandardBooking') throw new standard.StandardBookingSubmissionError(true)
        const error = new Rejected('Syntetiskt bekräftat avslag'); error.code = 'VALIDATION_FAILED'; throw error
      }
      return writeName === 'rpc' ? { data: { success: true, correction_count: 2 }, error: null }
        : writeName === 'createCorrectionTransaction' ? 42
        : writeName === 'createMissingVatPeriods' ? 1
        : { success: true, verNr: 42, ver_nr: 42, depreciationAmount: 100, importedCount: 1 }
    }
    const read = async () => { reads++; if (mode === 'read_throw' || mode === 'partial_read_fail') throw Error('private read error'); return true }
    const storage = new Map()
    // These handler tests start with valid UI preconditions. KAN-153 4D's
    // component tests exercise the real native/model availability guards.
    const scope = {
      formActionReason: () => null, editPolicyReason: () => null, saving: false,
      createAvailability: () => ({ disabled: false }), editAvailability: () => ({ disabled: false }),
      paymentAvailability: () => ({ disabled: false }), yearEndAvailability: () => ({ disabled: false }), undoAvailability: () => ({ disabled: false }),
      purchaseAvailability: () => ({ disabled: false }), depreciationState: { disabled: false },
      economicActionMessages, action, economicAction: action, undoAction: action,
      confirm: () => true, window: { confirm: () => true }, alert: noop, console: { error: noop },
      crypto: globalThis.crypto, navigator: { locks: { request: async (_key, options, callback) => (callback ?? options)({}) } },
      localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
      [writeName]: write, supabase: { rpc: write },
      setNotice: noop, setBusyKey: noop, setPendingUndoInvoice: noop, setPaymentDates: noop,
      setError: noop, setMessage: noop, setSaving: noop, setSieImports: noop, setSieUndoNotice: noop, setUndoingImportId: noop,
      setIsYearLocked: noop, setCorrectionBlocked: noop, setClosing: noop, setPeriodError: noop, setDeclaring: noop,
      setSettlementIdempotency: noop, writeSettlementIdempotencyToStorage: noop, setSettlementSubmitting: noop, setSettlementSubmitError: noop,
      setMovementIdempotency: noop, writeTaxAccountMovementIdempotencyToStorage: noop, setMovementSubmitting: noop, setMovementSubmitError: noop,
      setSettlementAmountText: noop, setMovementAmountText: noop, resetSettlementIntent: noop, resetMovementIntent: noop,
      settlementIdempotency: {}, movementIdempotency: {}, settlementStorage: noop, movementStorage: noop,
      readSettlementIdempotencyFromStorage: () => ({}), readTaxAccountMovementIdempotencyFromStorage: () => ({}),
      prepareSettlementIdempotencyKey: () => ({ key: 'synthetic-key', state: {} }), prepareTaxAccountMovementIdempotencyKey: () => ({ key: 'synthetic-key', state: {} }),
      canStartVatSettlementSubmit: () => true, canStartTaxAccountMovementSubmit: () => true,
      vatSettlementSubmissionFailureKind: () => 'indeterminate', taxAccountMovementSubmissionFailureKind: () => 'indeterminate',
      isVatSettlementSubmitContextCurrent: () => true, isTaxAccountMovementSubmitContextCurrent: () => true,
      settlementValidation: { amount: 100 }, movementValidation: { amount: 100 }, canSubmitSettlement: true, canSubmitTaxAccountMovement: true,
      settlementReadModel: { direction: 'payable' }, settlementEventDate: '2026-12-22', movementDate: '2026-12-22', selectedMovementKind: 'payment',
      settlementActionLabel: () => 'Syntetiskt', taxAccountMovementActionLabel: () => 'Syntetiskt',
      settlementDateField: { checkValidity: () => true }, movementDateField: { checkValidity: () => true }, declarationDateField: { checkValidity: () => true },
      selectedYear: 2026, year: 2026, profileKey: 'synthetic', owner: 'synthetic-owner', key: 'synthetic-storage',
      isYearLocked: false, journalMap: { [invoice.id]: [{ ver_nr: 3 }] }, isSystemManagedTransaction: () => false, yearCloseDateBlockReason: () => null,
      correctionYear: { blocked: false, busy: false },
      getCorrectionAvailability: () => ({ disabled: action.current.busy }),
      // These wrappers now delegate to the dedicated durable controller. Its
      // actual runner, service and browser recovery are tested by test:correction-year.
      runCorrectionYear: async target => {
        if (!action.begin(economicActionMessages[target.kind])) return
        try { action.sent(); await write(); action.confirm('Bekräftat resultat.'); await action.refresh(read) }
        catch { action.fail() } finally { action.end() }
      },
      paymentDates: { [invoice.id]: '2026-12-22' }, parseSvDateToIso: value => value, hasAnyCustomerInvoiceYearEndBooking: () => false,
      pendingUndoInvoice: invoice, undoingImportId: null, normalYearConfirmed: true, depreciationPreview: {},
      form: { grossAmount: '125', attachment: {}, vatTreatment: 'taxable' }, editForm: { grossAmount: '125', vatTreatment: 'taxable' },
      editAttachmentUrl: 'synthetic.pdf', vatPolicy: { taxableAllowed: true }, vatStatus: 'registered', domesticSalesVatTreatment: 'taxable',
      initialForm: () => ({}), setForm: noop, cancelEdit: noop, onUploadAttachment: async () => 'synthetic.pdf',
      yearEndCandidates: [invoice, { ...invoice, id: '00000000-0153-4000-8000-000000000004' }],
      selectedPeriod: { id: 'p', period_start: '2026-10-01', period_end: '2026-12-31' }, selectedPeriodContextKey: 'context',
      selectionContextRef: ref({ periodId: 'p', contextKey: 'context' }), reportPeriodId: 'p',
      canCloseSelectedPeriod: true, canDeclareSelectedPeriod: true, declarationSubmittedOnValue: '2026-12-22',
      closeInFlightRef: ref(false), declareInFlightRef: ref(false), settlementInFlightRef: ref(false), movementInFlightRef: ref(false),
      closeSuccessMessage: () => 'Stängd', declareSuccessMessage: () => 'Deklarerad', periodLabel: () => 'Syntetisk period', fmtDate: value => value, fmt: String, formatMoney: String,
      CONFIRM_DECLARATION_BUTTON_LABEL: '', DECLARATION_DOES_NOT_SUBMIT_COPY: '', DECLARATION_ALREADY_SUBMITTED_COPY: '', DECLARATION_SUBMITTED_ON_LABEL: '',
      setReportContextKey: noop, active: ref(true), alive: ref(true), generation: ref(1), importPending: ref(false),
      taxRules: {}, supplierCountry: 'SE', paymentAccountRolesLoaded: true, paymentAccountRolesLoading: false, paymentAccountRolesError: null,
      configuredPaymentRole: {}, connectionAssessment: 'standalone', groupAssessment: { value: { priorAssets: [] } }, decision: { status: 'ready' },
      vatDeductionEntitlementAllowed: true, acquisitionDate: '2026-12-22', description: 'Syntetiskt', paymentRole: 'business_payment_account',
      effectiveVatDeductionEntitlement: 'full', grossAmount: '100', parseAmount: Number, vatRate: 25, previewThresholdBasisAmount: 100,
      usefulLifeAnswer: '', acquisitionSubmissionRef: ref(null), verifyProfile: async () => 'synthetic', decisionLabel: () => 'Syntetiskt',
      setDescription: noop, setGrossAmount: noop, setConnectionAssessment: noop, setPlannedGroupBasisAmount: noop, setAcquisitionGroupName: noop, setConnectedAssetIds: noop, setUsefulLifeAnswer: noop,
      submitInFlightRef: ref(false), setUploading: noop, refreshFreeUsageCount: async () => 0, isYearClosed: async () => false,
      buildVatV2RuntimeBookingIntentDraft: () => ({}), buildVatV2RuntimeBookingFileSignature: noop, vatV2RuntimeBookingStorage: noop,
      readVatV2RuntimeBookingIdempotencyFromStorage: () => ({}), reusableVatV2RuntimeBookingUploadedFileUrl: () => null,
      buildVatV2RuntimeBookingIntent: () => ({}), vatV2RuntimeBookingIdempotencyRef: ref({}),
      prepareVatV2RuntimeBookingIdempotencyKey: () => ({ key: 'synthetic-key', state: {} }), writeVatV2RuntimeBookingIdempotencyToStorage: noop,
      setLastSubmitted: noop, setFormData: noop, setPeriodisera: noop, formatLocalDateOnly: () => '2026-12-22', resetVatV2RuntimeBookingIdempotency: noop,
      VatV2RuntimeBookingSubmissionError: Rejected, vatV2RuntimeBookingSubmissionFailureKind: () => 'indeterminate',
      purchaseBooking: {isCurrent:()=>true, run:async(kind,recover,create,onDispatch)=>{await create();onDispatch();const result=await write();return{receipt:{kind,verNr:result.verNr,idempotentReplay:false,decisionType:'immediate_expense_small_value',reclassificationAmount:0},cleanupError:false}}},
      makePurchaseBookingAttempt:(owner,kind,payload)=>({userId:owner,kind,payload}),
      buildFixedAssetAcquisitionPayload:input=>input,buildForeignPurchasePayload:input=>input,PurchaseBookingUncertainError:Rejected,
      PurchaseBookingRejectedError:class extends Error {},
      user: { id: 'synthetic-owner' }, setPendingBooking: noop, setRetainedBookingAttachment: noop, uploadedOrdinaryFile: ref(null),
      editingId: invoice.id, editingBooked: true, transactions: [invoice], formData: { date: '2026-12-22', description: 'Syntetiskt', file: null },
      setEditingId: noop, setEditingBooked: noop,
      StandardBookingSubmissionError: standard.StandardBookingSubmissionError,
      readStandardBookingAttempt: standard.readStandardBookingAttempt, clearStandardBookingAttempt: standard.clearStandardBookingAttempt,
      parseResult: { errors: [], verificationCount: 1 }, originalFile: {}, userId: 'synthetic', profile: {},
      setStep: noop, setImportErrorMessage: message => importMessages.push(message), setImportErrorIsInfo: noop, setImportResult: noop,
      getFreeTransactionUsage: async () => 0, canCreateTransactions: () => true, SieImportError: Rejected,
      reset: noop, onLimitReached: noop, setNotice: noop,
      inFlight: ref(false), setBusy: noop, storageReady: true, setPending: noop, SupplierRejectedError: Rejected,
      preview: {}, busy: false, submission: ref(1), setSaving: noop,
      load: read, loadPanel: read, refreshData: read, onUsageChanged: read, onBookkeepingChanged: read, onCreated: read,
      refreshDataWithStatus: async () => ({ ok: await read() }), onBookkeepingRefresh: read, loadVatPeriods: async () => { await read(); return [{ id: 'p' }] },
      reloadDeclaredPeriodMetadata: async () => { await read(); return { refreshedPeriod: { id: 'p' } } },
      loadSettlementEventsForPeriod: read, loadTaxAccountMovementsForPeriod: read, fetchMomsForPeriod: read,
      refreshAfterAction: async message => { action.confirm(message); await action.refresh(read) },
    }
    scope.window.localStorage = scope.localStorage
    const compatibility=prepareHandlerFixture(scope,{name,file,write,read,invoice,getWrites:()=>writes})
    if(compatibility.projected)action=compatibility.projected
    if (name === 'runStandardBooking') {
      standard.saveStandardBookingAttempt(scope.localStorage, { version: 1, userId: handlerOwner, kind: 'ordinary', payload: {
        idempotency_key: '00000000-0153-4000-8000-000000000003', date: '2026-12-22', description: 'synthetic', amount: 100,
        type: 'expense', vat_rate: 25, input_vat_deduction_entitlement: 'full', file_url: null,
      } })
      scope.finishStandardBooking = await handler(file, 'finishStandardBooking', scope)
    }
    if (file.endsWith('CustomerInvoicesPanel.tsx')) {
      Object.assign(scope, { invoiceReceipt: ref(''), InvoiceAttemptRejectedError: Rejected, InvoiceAttemptUncertainError: class extends Error {},
        buildCustomerInvoicePayload: input => input, makeInvoiceBookingAttempt: (owner, name, args) => ({ userId: owner, request: { action: name, args } }),
        verifyProfile: async () => scope.owner,
        invoiceAttempt: { isCurrent: () => true, run: async (_recover, create, onDispatch) => { const a=await create(); onDispatch(); const r=await write();const receipt={...r,ver_nr:42,invoice_id:a.request.args?.p_invoice_id??invoice.id,transaction_id:crypto.randomUUID(),review_contract:'customer-invoice-review-v1',attempt_user:a.userId,attempt_key:a.request.args?.p_idempotency_key,attempt_request:{action:a.request.action,...a.request.args}};return { receipt, cleanupError: false } } } })
      scope.invoiceVerificationSuffix=await handler(file,'invoiceVerificationSuffix',scope)
      scope.runInvoiceWrite = await handler(file, 'runInvoiceWrite', scope)
      scope.invoiceFailure = await handler(file, 'invoiceFailure', scope)
      Object.assign(scope, { invoiceLoadSequence: ref(0), setLoading: noop, setLoadError: noop, setInvoices: noop,
        getCustomerInvoices: async () => { await read(); return [] } })
      scope.loadInvoices = await handler(file, 'loadInvoices', scope)
      scope.refreshAfterAction = await handler(file, 'refreshAfterAction', scope)
    }
    if(name==='handleVatV2RuntimeBooking')scope.runForeignPurchase=await handler(file,'runForeignPurchase',scope)
    if(name==='handleSubmit'&&file.endsWith('FixedAssetsPanel.tsx'))scope.runAssetPurchase=await handler(file,'runAssetPurchase',scope)
    const fn = await compatibility.bind(handler) ?? await handler(file, name, scope)
    let thrown
    const first = fn(...args).catch(error => { thrown = error })
    // Let preflight reads reach the synthetic write, still without releasing it.
    for (let i = 0; i < 100 && writes === 0 && !thrown; i++) await Promise.resolve()
    assert.equal(writes, 1, `${name}/${mode}: reached write${thrown?' ('+thrown.message+')':''}`)
    assert.equal(action.current.busy, true, `${name}/${mode}: waiting`)
    await fn(...args).catch(error => { assert.match(error.message, /behandlas redan/) })
    assert.equal(writes, 1, `${name}/${mode}: duplicate excluded`)
    release(); await first
    if (thrown) assert.equal(mode, 'lost', `${name}: unexpected throw: ${thrown.message}`)
    assert.equal(action.current.busy, false, `${name}/${mode}: released`)
    assert.equal(action.current.kind, mode === 'success' ? 'succeeded' : mode === 'read_throw' ? 'refresh_failed' : mode === 'rejected' ? 'rejected' : 'unknown', `${name}/${mode}`)
    if (mode === 'partial_read_fail') assert(action.current.message.startsWith('1 kundfordringar är bekräftade.'), 'partial receipt survives failed reload')
    assert(!action.current.message.includes('private'), name)
    if (name === 'handleImport' && mode === 'rejected') assert(importMessages.includes('Syntetiskt bekräftat avslag'), 'confirmed import rejection retains its reason')
    if (mode === 'success' || mode === 'read_throw') assert(reads > 0, `${name}: refresh attempted`)
    checks.push(name + ':' + mode)
  }
}
const dir = 'coverage/kan153-3B/handlers-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
await writeFile(dir + '/result.json', JSON.stringify({ checks, count: checks.length, syntheticOnly: true }, null, 2))
console.log(`PASS ${checks.length} synthetic controller/actual-handler checks; ${dir}`)
