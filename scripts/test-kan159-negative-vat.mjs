import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {stripTypeScriptTypes} from 'node:module'
import {runInNewContext} from 'node:vm'

const component=readFileSync('src/components/Momsrapport.tsx','utf8')
const snippet=component.match(/function fmt\(n: number\) \{[^\n]*\n[^\n]*\n\}/)?.[0]
assert(snippet)
const fmt=runInNewContext('('+stripTypeScriptTypes(snippet)+')')
for(const amount of [-250,-1000,250,0]) {
  assert.equal(fmt(amount).replace(/\s/g,''),amount.toLocaleString('sv-SE',{minimumFractionDigits:2,maximumFractionDigits:2}).replace(/\s/g,''))
}
assert(component.includes('− ({fmt(currentVatReport.deductibleInputVat)}) = {fmt(currentVatReport.netVat)}'))
assert(component.includes("currentVatReport.deductibleInputVat < 0 ? 'Minskat avdrag' : 'Avdrag'"))
assert(component.includes('vatReportNeedsReview(vatReport, hasCurrentReport, selectedPeriod?.closing_amount)'))
assert(component.includes('hasCurrentReport && !reportNeedsReview &&'))
console.log('PASS 157-10: signed formatting, negative deduction label, subtraction with parentheses')
