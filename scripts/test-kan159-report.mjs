import assert from 'node:assert/strict'
import {calculateVatReportFromLoadedRows} from '../src/lib/vatReportService.ts'
import {buildVatReportPresentation} from '../src/lib/vatReportPresentation.ts'
import {vatDeclarationAmounts} from '../src/lib/vatDeclarationAmounts.ts'

// KAN-157 reproductions, with independent journal totals rather than inverse VAT.
function report(vouchers, year=2026) {
  const rows={transactions:[],journalRows:[],vatV2Snapshots:[]}
  vouchers.forEach(({entries,source='manual',date=`${year}-12-29`},i)=>{
    assert.equal(Object.values(entries).reduce((sum,n)=>sum+Math.round(n*100),0),0)
    rows.transactions.push({id:`t${i}`,user_id:'synthetic',source,date})
    for(const [account_number,amount] of Object.entries(entries)) rows.journalRows.push({user_id:'synthetic',transaction_id:`t${i}`,account_number,date,debit:Math.max(amount,0),credit:Math.max(-amount,0)})
  })
  return calculateVatReportFromLoadedRows({userId:'synthetic',startDate:`${year}-01-01`,endDate:`${year}-12-31`,rows})
}
for(const year of [2026,2027]) {
  for(const vat of [{2611:-250},{2641:250},{2614:-250,2645:250}]) {
    const balance=Object.values(vat).reduce((s,n)=>s+n,0)
    const result=report([{source:'sie_opening_balance',date:`${year}-01-01`,entries:{1930:1250,2010:-1250-balance,...vat}},{entries:{1930:500,2018:-500}}],year)
    assert.equal(result.status,'ready')
    assert.equal(result.report.historicalReviewRequired,true)
    assert.deepEqual(['05','10','30','48','49'].map(k=>result.report.fields[k]),[0,0,0,0,0])
  }
  const sales=report(Array.from({length:100},()=>({entries:{1930:125,3010:-117.92,2631:-7.08}})),year)
  assert.equal(sales.status,'ready')
  assert.equal(sales.report.fields['05'],11792)
  assert.equal(sales.report.fields['12'],708)
  assert.equal(sales.report.historicalReviewRequired,false)
  const credit=report([{entries:{6110:-1000,2641:-250,1930:1250}}],year)
  assert.equal(credit.status,'ready')
  assert.deepEqual(['48','49'].map(k=>credit.report.fields[k]),[-250,250])
  const saleReversal=report([{entries:{1930:-1250,3010:1000,2611:250}}],year)
  assert.equal(saleReversal.status,'ready')
  assert.deepEqual(['05','10','49'].map(k=>saleReversal.report.fields[k]),[-1000,-250,-250])
  const ambiguous=report([{entries:{1930:125,3010:-60,3041:-40,2611:-15,2631:-10}}],year)
  assert.equal(ambiguous.status,'blocked')
  assert.equal(ambiguous.errors[0].aggregationErrors[0].code,'legacy_sales_base_ambiguous')
  const noDeduction=report([{entries:{6110:1250,1930:-1250}}],year)
  assert.equal(noDeduction.status,'ready')
  assert.equal(noDeduction.report.fields['48'],0)
  const zero=report([{entries:{6110:1000,2641:250,1930:-1250}},{entries:{6110:-1000,2641:-250,1930:1250}}],year)
  assert.equal(zero.status,'ready')
  assert.deepEqual(Object.values(zero.report.fields),Array(16).fill(0))
  assert.equal(buildVatReportPresentation(sales.report).domesticSalesBase,11792)
}
for (const [output,input,expected] of [[25,4.90,21],[25.90,4,21],[-25,-4.90,-21],[-25.90,-4,-21],[0,0,0]]) {
  const result=report([{entries:{1930:output*5,3010:-output*4,2611:-output}},{entries:{6110:input*4,2641:input,1930:-input*5}}])
  assert.equal(result.status,'ready')
  assert.equal(vatDeclarationAmounts(result.report.fields)['49'],expected)
}
console.log('PASS KAN-159 report: IB excluded/reviewed, 100 rounded 6% sales, signed reversals, ambiguous mixed rates blocked, no deduction, net-zero; annual 2026/27')
