import assert from 'node:assert/strict'
import {emptyWithdrawal,addWithdrawalTx as tx,addWithdrawalFact as fact,sealWithdrawal,checkWithdrawalTax} from '../tests/fixtures/withdrawalFixtures.ts'
import {buildWithdrawalAssessment} from '../src/lib/withdrawalAssessment.ts'
import {calculateVatReportFromLoadedRows} from '../src/lib/vatReportService.ts'
import {dashboardVatBreakdownFromReportResult} from '../src/lib/dashboardVat.ts'
import {calculateDashboard} from '../src/lib/calculations.ts'

for(const [output,input,closing,rounding] of [[25,4.90,21,.90],[25.90,4,21,-.90],[4.90,25,-21,-.90],[4,25.90,-21,.90]]) {
  const s=emptyWithdrawal('2026-12-31')
  tx(s,'sale','2026-12-29','manual',[['1930',output*5],['3010',-output*4],['2611',-output]])
  tx(s,'buy','2026-12-29','manual',[['6110',input*4],['2641',input],['1930',-input*5]])
  s.periods.push({id:'annual',user_id:s.user_id,period_start:'2026-01-01',period_end:'2026-12-31',source:'sololedger',status:'open'})
  fact(s,'coverage',{from:'2026-01-01',noEarlierObligations:true})
  const calculate=()=>calculateVatReportFromLoadedRows({userId:s.user_id,startDate:'2026-01-01',endDate:'2026-12-31',rows:{transactions:s.transactions,journalRows:s.journal,vatV2Snapshots:[],vatPeriods:s.periods}})
  const pre=calculate()
  assert.equal(pre.status,'ready')
  assert.equal(dashboardVatBreakdownFromReportResult(pre).momsNetto,Math.round((output-input)*100)/100)
  tx(s,'close','2026-12-31','vat_closing',[['2611',output],['2641',-input],['3740',rounding],['2650',-closing]])
  Object.assign(s.periods[0],{status:'closed',closing_amount:closing,closing_transaction_id:'close'})
  const result=calculate(),breakdown=dashboardVatBreakdownFromReportResult(result)
  assert.equal(result.status,'ready')
  assert.equal(result.report.closingReconciliationRequired,false)
  assert.equal(breakdown.momsNetto,closing)
  assert.equal(breakdown.momsAvrundning,rounding)
  assert.equal(calculateDashboard({},30,breakdown).momsAvrundning,rounding)
  const legacy=structuredClone(s)
  legacy.journal=legacy.journal.filter(row=>row.transaction_id!=='close'||row.account_number!=='3740')
  const legacyAmount=Math.round((output-input)*100)/100
  legacy.periods[0].closing_amount=legacyAmount
  const debt=legacy.journal.find(row=>row.transaction_id==='close'&&row.account_number==='2650')
  debt.debit=Math.max(-legacyAmount,0);debt.credit=Math.max(legacyAmount,0)
  const oldReport=calculateVatReportFromLoadedRows({userId:legacy.user_id,startDate:'2026-01-01',endDate:'2026-12-31',rows:{transactions:legacy.transactions,journalRows:legacy.journal,vatV2Snapshots:[],vatPeriods:legacy.periods}})
  assert.equal(oldReport.status,'ready')
  assert.equal(oldReport.report.closingReconciliationRequired,true,'Old fractional closing requires explicit historical review; never rewrite it')
  // Actual established RPC omits this field: the signed full journal must bind it.
  delete s.periods[0].closing_transaction_id
  const assessment=buildWithdrawalAssessment(sealWithdrawal(s)).result
  assert.equal(assessment.vatOre,Math.max(0,closing)*100)
  assert(!assessment.issues.some(message=>/Momsunderlaget|265x/.test(message)))
  s.as_of='2027-01-01'
  Object.assign(s.periods[0],{status:'declared'})
  tx(s,'settle','2027-01-01','vat_settlement',[['2650',closing],['2012',-closing]])
  s.events.push({id:'settled',user_id:s.user_id,transaction_id:'settle',vat_period_id:'annual',event_date:'2027-01-01',event_kind:closing>0?'vat_debit':'vat_credit',amount:Math.abs(closing)})
  checkWithdrawalTax(s,0)
  const settled=buildWithdrawalAssessment(sealWithdrawal(s)).result
  assert.equal(settled.vatOre,0)
  assert(!settled.issues.some(message=>/överstiger|265x|Momsunderlaget/.test(message)))
  // Balanced but incorrect closing: its stated amount cannot authorize rounding.
  Object.assign(s.periods[0],{closing_amount:closing+.01,closing_transaction_id:'close'})
  const row=s.journal.find(row=>row.transaction_id==='close'&&row.account_number==='3740')
  row.debit=rounding+.01>0?Math.round((rounding+.01)*100)/100:0
  row.credit=rounding+.01<0?-Math.round((rounding+.01)*100)/100:0
  assert.equal(calculate().report.closingReconciliationRequired,true)
}
console.log('PASS KAN159 dashboard/withdrawal: 4 signed rounded closings, reserve/settlement without double count, RPC compatibility and invalid rounding stop')
