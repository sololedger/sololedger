// Presentation of existing import rules only. No I/O, import payload, account
// classification or acceptance rule is changed here. Decimal values match the
// serialized parser numbers and PostgreSQL NUMERIC/round-to-two-place storage.
type Amount = { value: bigint; scale: number }
function decimal(n: number): Amount {
  const [mantissa, exponent = '0'] = String(n).toLowerCase().split('e')
  const parts = mantissa.split('.'), scale = (parts[1]?.length ?? 0) - Number(exponent)
  const value = BigInt(parts.join(''))
  return scale < 0 ? { value: value * BigInt(10) ** BigInt(-scale), scale: 0 } : { value, scale }
}
function sum(values: Amount[]): Amount {
  const scale = values.reduce((n, v) => Math.max(n, v.scale), 0)
  return { scale, value: values.reduce((n, v) => n + v.value * BigInt(10) ** BigInt(scale - v.scale), BigInt(0)) }
}
const abs = (n: bigint) => n < BigInt(0) ? -n : n
const beyondTolerance = (v: Amount) => abs(v.value) * BigInt(1000) > BigInt(5) * BigInt(10) ** BigInt(v.scale)
function cents(v: Amount) {
  const unit = BigInt(10) ** BigInt(v.scale), scaled = abs(v.value) * BigInt(100)
  return (v.value < BigInt(0) ? -BigInt(1) : BigInt(1)) * (scaled / unit + (scaled % unit * BigInt(2) >= unit ? BigInt(1) : BigInt(0)))
}
const moneyValue = (n: bigint) => Number(n) / 100
export const sieStoredAmount = (n: number) => moneyValue(cents(decimal(n)))
export const sieStoredTotal = (values: number[]) => moneyValue(values.reduce((n, v) => n + cents(decimal(v)), BigInt(0)))
export interface SieOpeningReview {
  date: string; sourceSum: number; previousResult: number; bridge: boolean
  rows: { account_number: string; debit: number; credit: number; description: string; bridge: boolean }[]
  debit: number; credit: number
}
export function buildSieOpeningReview(parsed: {
  year: number | null; openingBalances: { accountNumber: string; amount: number }[]
  previousYearResultBalances: { accountNumber: string; amount: number }[]
}): SieOpeningReview | null {
  const ib = parsed.openingBalances, res = parsed.previousYearResultBalances
  if (!parsed.year || ib.length === 0 || [...ib, ...res].some(x => !Number.isFinite(x.amount))) return null
  const s = sum(ib.map(x => decimal(x.amount))), r = sum(res.map(x => decimal(x.amount)))
  const bridge = beyondTolerance(s) && res.length > 0 && !beyondTolerance(sum([s, r]))
  const entries = ib.map(x => ({ account_number: x.accountNumber, amount: decimal(x.amount), description: 'Ingående balans', bridge: false }))
  if (bridge) entries.push({ account_number: '2019', amount: r, description: 'Föregående års resultat', bridge: true })
  const rows = entries.map(x => {
    const n = cents(x.amount)
    return { account_number: x.account_number, debit: moneyValue(n > BigInt(0) ? n : BigInt(0)), credit: moneyValue(n < BigInt(0) ? -n : BigInt(0)), description: x.description, bridge: x.bridge }
  })
  return { date: `${parsed.year}-01-01`, sourceSum: moneyValue(cents(s)), previousResult: moneyValue(cents(r)), bridge, rows,
    debit: moneyValue(rows.reduce((n, r) => n + BigInt(Math.round(r.debit * 100)), BigInt(0))),
    credit: moneyValue(rows.reduce((n, r) => n + BigInt(Math.round(r.credit * 100)), BigInt(0))) }
}
