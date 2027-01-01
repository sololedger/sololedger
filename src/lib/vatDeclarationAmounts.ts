import type { VatReportFields } from './vatReportAggregation'

const outputFields = ['10', '11', '12', '30', '31', '32', '60', '61', '62'] as const

/** SFF 22:1: omit öre in each field, then calculate field 49 (Skatteverket). */
export function vatDeclarationAmounts(fields: VatReportFields): VatReportFields {
  const result = Object.fromEntries(Object.entries(fields).map(([field, amount]) =>
    [field, Math.trunc(amount) || 0])) as VatReportFields
  result['49'] = outputFields.reduce((sum, field) => sum + result[field], 0) - result['48']
  return result
}
