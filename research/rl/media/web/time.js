import { clamp } from './theme.js'

// Each output segment either holds an observation or advances at a constant rate.
// A 3D clip keeps the final speed label while the tactical replay resets it.
export function timeMap(spec, holds, lead, tail, tailRate) {
  const { from, to } = spec
  const slow = (spec.slowmo ?? []).filter(s => s.to > from && s.from < to)
  const marks = [...new Set([from, to, ...holds.map(h => h.at), ...slow.flatMap(s => [clamp(s.from, from, to), clamp(s.to, from, to)])])]
    .sort((a, b) => a - b)
  const pieces = [{ hold: true, at: from, o0: 0, o1: lead, rate: 1 }]
  let out = lead
  for (let i = 0; i < marks.length - 1; i++) {
    const a = marks[i], b = marks[i + 1], mid = (a + b) / 2
    const rate = slow.find(s => mid >= s.from && mid <= s.to)?.rate ?? 1
    pieces.push({ a, b, rate, o0: out, o1: out += (b - a) / rate })
    for (const h of holds) if (h.at === b) pieces.push({ hold: true, at: b, o0: out, o1: out += h.seconds, rate, why: h })
  }
  pieces.push({ hold: true, at: to, o0: out, o1: out += tail, rate: tailRate ?? pieces.at(-1).rate })
  return {
    total: out, holds,
    at(o) {
      const p = pieces.find(p => o < p.o1) ?? pieces.at(-1)
      return p.hold ? { t: p.at, rate: p.rate, hold: p.why, progress: (o - p.o0) / (p.o1 - p.o0), frozen: true }
        : { t: p.a + (o - p.o0) * p.rate, rate: p.rate }
    },
    // Output time at which a match moment is first shown.
    outputAt(t) {
      const p = pieces.find(p => !p.hold && t <= p.b) ?? pieces.at(-1)
      return p.hold ? p.o0 : p.o0 + (clamp(t, p.a, p.b) - p.a) / p.rate
    },
  }
}
