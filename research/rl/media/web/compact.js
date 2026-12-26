export function compact(n, digits = 1) {
  if (n === undefined || n === null || Number.isNaN(n)) return 'n/a'
  const a = Math.abs(n)
  const trim = s => s.replace(/\.0+$/, '')
  if (a >= 1e9) return trim((n / 1e9).toFixed(digits)) + 'B'
  if (a >= 1e6) return trim((n / 1e6).toFixed(digits)) + 'M'
  if (a >= 1e4) return trim((n / 1e3).toFixed(a >= 1e5 ? 0 : digits)) + 'K'
  if (a >= 100 || Number.isInteger(n)) return Math.round(n).toLocaleString('en-US')
  return trim(n.toFixed(a >= 10 ? 1 : 2))
}
