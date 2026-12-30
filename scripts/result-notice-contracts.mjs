import ts from 'typescript'
import { createHash } from 'node:crypto'

export function resultNoticeExpressions(source, name) {
  const file = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const calls = [], guards = []
  function visit(n) {
    if (ts.isCallExpression(n)) {
      const callee = n.expression.getText(file)
      if (/^(window\.)?confirm$|^supabase\.|\.(rpc|from|insert|update|delete|eq|createSignedUrl|request|setItem|removeItem|getItem|assertCurrent|assertCurrentBatch)$|^(bookStandardBookingAttempt|saveStandardBookingAttempt|clearStandardBookingAttempt|updateTransaction|retireFixedAsset|declareVatPeriod|createMissingVatPeriods|buildCustomerInvoicePayload|makePurchaseBookingAttempt|reviewedCustomerInvoiceArgs|requireProfileContext|verifyProfile)$/.test(callee)) calls.push(callee + '(' + n.arguments.map(a => ts.isArrowFunction(a) || ts.isFunctionExpression(a) ? '<callback>' : a.getText(file).replace(/\s+/g, ' ')).join(',') + ')')
    }
    if (ts.isIfStatement(n)) {
      const condition = n.expression.getText(file).replace(/\s+/g, ' ')
      // These only presented a browser alert; others (including early-return
      // guards that also display an alert) must remain exactly the same.
      const presentationOnly = ts.isExpressionStatement(n.thenStatement) && ts.isCallExpression(n.thenStatement.expression) && /^(alert|showResult)$/.test(n.thenStatement.expression.expression.getText(file))
      if (!presentationOnly && condition !== 'onResolved') guards.push(condition)
    }
    ts.forEachChild(n, visit)
  }
  visit(file)
  return { calls, guards }
}
export function resultNoticeContracts(source, name) {
  const { calls, guards } = resultNoticeExpressions(source, name)
  const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
  return { calls: digest(calls), guards: digest(guards), callCount: calls.length, guardCount: guards.length }
}
