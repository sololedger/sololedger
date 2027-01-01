import assert from 'node:assert/strict'
import {vatFromWholeOre} from '../src/lib/vatOre.ts'
import {buildVatV2TransactionPreflight} from '../src/lib/vatTransactionPreflight.ts'
import {buildVatV2RuntimeBookingRequest} from '../src/lib/vatRuntimeBooking.ts'
import {buildVatJournalPlan} from '../src/lib/vatJournalPlan.ts'
import {buildVatAuditSnapshot} from '../src/lib/vatAuditSnapshot.ts'
import {aggregateVatReport} from '../src/lib/vatReportAggregation.ts'

// Independent rational oracle: 25% of N öre; remainders 2/3 round up.
for(let ore=1;ore<=30000;ore++) {
  const expected=(Math.floor(ore/4)+(ore%4>=2?1:0))/100
  assert.equal(vatFromWholeOre(ore/100,25),expected)
}
for(const date of ['2026-12-31','2027-01-01']) for(const deduction of ['full','none'])
for(const [base,vat] of [[128.14,32.04],[128.15,32.04],[228,57]]) {
  const preflight=buildVatV2TransactionPreflight({
    companyProfile:{domesticSalesVatTreatment:'taxable',vatRegistrationStatus:'registered',foreignPurchaseReporting:'required',vatPeriodType:'year',vatReportingFrom:'2026-01-01',defaultDeductionEntitlement:deduction},
    date,description:'Syntetisk licens',accountingCategoryId:'programvaror',ordinaryAmount:'',
    transaction:{enabled:true,supplierCountry:'IE',supplierVatCharged:'no',purchaseClassification:'software_subscription_service',acquisitionBaseAmount:base.toFixed(2),calculationRate:25,deductionEntitlement:deduction},
  })
  const result=buildVatV2RuntimeBookingRequest({date,description:'Syntetisk licens',assessmentActive:true,transactionEvent:'purchase',preflight,bookingReadiness:{status:'ready_to_book',paymentRole:'business_payment_account',paymentAccountNumber:'1930'}})
  assert.equal(result.status,'ready')
  const treatment=result.request.treatment
  assert.equal(treatment.outputVat.amount,vat)
  assert.equal(treatment.deductibleInputVat.amount,deduction==='full'?vat:0)
  const plan=buildVatJournalPlan({treatment,paymentAccountNumber:'1930'})
  assert.equal(plan.status,'ready')
  const audit=buildVatAuditSnapshot({treatment,journalPlan:plan.plan,businessFacts:result.request.businessFacts})
  assert.equal(audit.status,'ready')
  const report=aggregateVatReport({transactions:[{id:'eu',source:'vat_v2'}],journalRows:[],vatV2Snapshots:[{transactionId:'eu',snapshot:audit.snapshot}]})
  assert.equal(report.status,'ready')
  assert.equal(report.report.fields['21'],base)
  assert.equal(report.report.fields['30'],vat)
  assert.equal(report.report.fields['48'],deduction==='full'?vat:0)
  assert.equal(report.report.fields['49'],deduction==='full'?0:vat)
  const forged=structuredClone(audit.snapshot)
  forged.vat.outputVat.amount=32.03
  assert.equal(aggregateVatReport({transactions:[{id:'eu',source:'vat_v2'}],journalRows:[],vatV2Snapshots:[{transactionId:'eu',snapshot:forged}]}).status,'blocked')
}
assert(Number.isNaN(vatFromWholeOre(128.141,25)))
assert(Number.isNaN(vatFromWholeOre(Infinity,25)))
console.log('PASS KAN-160: 30000 rational oracles; 12 EU year-boundary plans/snapshots/reports, full/none; invalid snapshots blocked')
