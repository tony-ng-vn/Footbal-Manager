// Number formatting shared with the drawing page's own copy in web/theme.js.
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

// Decimals a measured value is read with: none from 100, one from 10, else two.
const digits = v => Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2
// Numbers read side by side share their decimals, so a reader can take one
// from the other, and two that differ are never printed as the same number.
export function paired(a, b, { sign = false, mark = '' } = {}) {
  const base = Math.max(digits(a), digits(b))
  for (let d = base; ; d++) {
    let texts = d === base && Math.min(Math.abs(a), Math.abs(b)) >= 1000 ? [compact(a), compact(b)] : [a.toFixed(d), b.toFixed(d)]
    if (texts[0] !== texts[1] || a === b || d === base + 2) {
      // A zero that both end on says nothing.
      while (texts.every(t => /\.\d*0$/.test(t))) texts = texts.map(t => t.slice(0, -1).replace(/\.$/, ''))
      return texts.map((t, i) => (sign && [a, b][i] > 0 ? '+' : '') + t.replace('-', '−') + mark)
    }
  }
}

// A spec label or metric code such as "release-final" is an identifier.
// Shown to a viewer it reads as words: "Release final". Text that already
// has capitals or spaces is left as written.
export const tidy = label => {
  const text = String(label ?? '').trim()
  if (!text || /[A-Z ]/.test(text)) return text
  const words = text.replace(/[-_]+/g, ' ')
  return words[0].toUpperCase() + words.slice(1)
}
