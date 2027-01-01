/** Percentage of a whole-öre base, rounded like PostgreSQL round(numeric, 2).
 * Integer arithmetic prevents a binary half-öre from rounding down.
 * Invalid inputs remain invalid for the caller's existing validation.
 */
export function vatFromWholeOre(base: number, rate: number): number {
  const ore = Math.round(base * 100)
  if (!Number.isFinite(base) || !Number.isSafeInteger(ore) ||
      ore / 100 !== base || !Number.isSafeInteger(rate) || rate < 0) return Number.NaN
  const product = BigInt(ore) * BigInt(rate)
  const zero = BigInt(0)
  const absolute = product < zero ? -product : product
  const rounded = (absolute + BigInt(50)) / BigInt(100)
  if (rounded > BigInt(Number.MAX_SAFE_INTEGER)) return Number.NaN
  return Number(product < zero ? -rounded : rounded) / 100
}
