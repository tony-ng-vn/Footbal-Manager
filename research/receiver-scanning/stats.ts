import type { Outcome } from './drill.ts'

export function mean(values: number[]) {
  return values.length ? values.reduce((a, b) => a + b, 0) / values.length : null
}

// Unit of resampling is one independent opening. For an ensemble, average
// its matched contrasts within each opening before calling this function.
export function interval(delta: number[]) {
  if (delta.length < 2) throw new Error('Need at least two independent openings')
  const centre = mean(delta)!
  const variance = delta.reduce((s, x) => s + (x - centre) ** 2, 0) / (delta.length - 1)
  const margin = 1.96 * Math.sqrt(variance / delta.length)
  return { n: delta.length, pp: centre * 100, lower: 100 * (centre - margin), upper: 100 * (centre + margin) }
}

export function paired(a: Outcome[], b: Outcome[], event: 'retained' | 'received' | 'clean' | 'intercepted' = 'retained') {
  if (a.length !== b.length) throw new Error('Incomplete pair')
  const delta = a.map((o, i) => Number(o[event]) - Number(b[i][event]))
  return { ...interval(delta), saved: delta.filter(x => x > 0).length, lost: delta.filter(x => x < 0).length }
}

export function summary(outcomes: Outcome[]) {
  const count = (event: (o: Outcome) => boolean) => outcomes.filter(event).length
  const values = (field: 'firstGap' | 'firstSpeed') =>
    outcomes.map(o => o[field]).filter((x): x is number => x !== null)
  const scans = outcomes.flatMap(o => o.scans)
  const complete = scans.filter(s => s.back !== null)
  const seconds = outcomes.reduce((s, o) => s + o.preFrames, 0) / 20
  return {
    n: outcomes.length, kicks: count(o => o.kick !== null), touched: count(o => o.touch !== null),
    received: count(o => o.received), retained: count(o => o.retained), clean: count(o => o.clean),
    intercepted: count(o => o.intercepted), defenderControl: count(o => o.defenderControl !== null),
    firstSpeed: mean(values('firstSpeed')), gapSamples: values('firstGap').length, gapAfter200ms: mean(values('firstGap')),
    settledTouch: count(o => o.touch !== null && o.control !== null && o.control - o.touch <= .35),
    observedDefender: count(o => o.knew), blindSeconds: mean(outcomes.map(o => o.blindFrames / 20)),
    scanned: count(o => o.scans.length > 0), turns: scans.length, returns: complete.length,
    right: scans.filter(s => s.side === 1).length, strictReturns: complete.filter(s => s.blind > 0).length,
    turnsPerSecond: scans.length / seconds, duration: mean(complete.map(s => s.back! - s.at)),
    firstScan: mean(outcomes.filter(o => o.scans.length).map(o => o.scans[0].at)),
    beforeKick: outcomes.reduce((n, o) => n + o.scans.filter(s => o.kick !== null && s.at < o.kick).length, 0),
    beforeTouch: mean(outcomes.filter(o => o.scans.length && o.touch !== null && !o.intercepted)
      .map(o => o.touch! - o.scans.at(-1)!.at)),
  }
}
