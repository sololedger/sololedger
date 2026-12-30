import ts from 'typescript'
export function confirmationWriteContracts(text, name) {
  const file = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const found = []
  function visit(n) {
    if (ts.isCallExpression(n) && /\.delete$|^(runInvoiceWrite|buildCustomerInvoicePayload|onClearPaymentAccountRole|declareVatPeriod|runCorrectionYear|bookStandardBookingAttempt|saveStandardBookingAttempt|clearStandardBookingAttempt)$/.test(n.expression.getText(file))) found.push(n.getText(file).replace(/\s+/g, ' '))
    if (ts.isReturnStatement(n) && n.expression && ts.isObjectLiteralExpression(n.expression) && n.expression.getText(file).includes('ne_sales_basis_confirmed')) found.push(n.expression.getText(file).replace(/\s+/g, ' '))
    ts.forEachChild(n, visit)
  }
  visit(file); return found
}
