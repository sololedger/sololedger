import { ESLint } from 'eslint'
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
const files = ['src/lib/accountingService.ts', 'src/app/page.tsx', 'src/components/CustomerInvoicesPanel.tsx', 'src/components/FixedAssetsPanel.tsx', 'src/components/Momsrapport.tsx', 'src/components/ProfileSettings.tsx', 'src/components/SieImportModal.tsx', 'src/components/SieImportUndoAction.tsx', 'src/components/FixedAssetRetirementAction.tsx', 'src/components/SupplierYearEndPanel.tsx', 'src/components/VatPeriodCreationPanel.tsx']
const fresh = ['src/lib/correctionYearAttempt.ts', 'src/lib/correctionYearService.ts', 'src/hooks/useCorrectionYearAttempt.ts', 'src/components/CorrectionYearRecovery.tsx', 'src/lib/invoiceBookingAttempt.ts', 'src/hooks/useInvoiceBookingAttempt.ts', 'src/lib/purchaseBookingAttempt.ts', 'src/hooks/usePurchaseBookingAttempt.ts', 'src/components/PurchaseBookingRecovery.tsx', 'src/lib/economicAction.ts', 'src/hooks/useEconomicAction.ts', 'src/components/EconomicActionNotice.tsx']
const eslint = new ESLint()
function counts(result) {
  const c = {}
  for (const message of result.messages) {
    const key = message.severity + ':' + message.ruleId
    c[key] = (c[key] || 0) + 1
  }
  return c
}
const result = []
for (const file of files) {
  const original = execFileSync('git', ['show', 'HEAD:' + file], { encoding: 'utf8' })
  const [before] = await eslint.lintText(original, { filePath: file })
  const [after] = await eslint.lintFiles([file])
  const a = counts(before), b = counts(after)
  result.push({ file, before: a, after: b, increased: Object.keys(b).filter(key => b[key] > (a[key] || 0)) })
}
const newMessages = (await eslint.lintFiles(fresh)).flatMap(r => r.messages)
const dir = 'coverage/kan153-3B/lint-' + new Date().toISOString().replaceAll(':', '-')
await mkdir(dir, { recursive: true })
await writeFile(dir + '/result.json', JSON.stringify({ result, newMessages }, null, 2))
const increased = result.filter(r => r.increased.length)
console.log(JSON.stringify({ increased, newMessages, evidence: dir }, null, 2))
if (increased.length || newMessages.length) process.exitCode = 1
