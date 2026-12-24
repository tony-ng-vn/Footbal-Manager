// Scene specs for everything that is not a match clip. Kept in one place so
// the CLIs, render-all and the grand reel describe a scene the same way.
import { compact, paired, tidy } from './text.mjs'

export function ladderSpec(ladder, { width, height, fps = 30, seconds, hold, learnerLabel, sample }) {
  return { kind: 'ladder', width, height, fps, seconds, hold, sample: sample || ladder.sample || undefined,
    ladder: learnerLabel ? { ...ladder, learnerLabel } : ladder }
}

// results.json names its metric by the measure's code. A viewer reads words.
const measures = {
  gd: 'Goal difference', points: 'Points', goals: 'Goals scored', conceded: 'Goals conceded', shots: 'Shots',
  shotsAgainst: 'Shots faced', passes: 'Passes played', direct: 'Passes straight to a teammate', completed: 'Passes completed',
  turnovers: 'Times the ball was lost', recoveries: 'Times the ball was won back', possession: 'Possession',
  territory: 'Territory', finalThird: 'Time in the final third',
}
export const metricName = metric => measures[metric] ?? (tidy(metric) || 'Result')
// What `simulations.games` counts. A drill plays chances, not matches, and says so.
export const gamesLabel = sims => (typeof sims?.gamesLabel === 'string' && sims.gamesLabel.trim()) || 'matches played'
// headline.n counts independent openings, each played by both sides, unless
// headline.nLabel names what they are.
export function readable(results) {
  const h = results?.headline
  if (!h) return results
  const what = (typeof h.nLabel === 'string' && h.nLabel.trim()) || (h.n === 1 ? 'opening' : 'openings')
  const mark = h.unit === '%' ? '%' : ''
  return { ...results, simulations: results.simulations && { ...results.simulations, gamesLabel: gamesLabel(results.simulations) },
    headline: { ...h, metricName: metricName(h.metric), sampleNote: h.n ? `the same ${compact(h.n)} ${what} for both` : undefined,
      shown: { pair: paired(h.baseline, h.learned, { mark }), interval: h.ci95 && paired(h.ci95[0], h.ci95[1], { sign: true, mark }) } } }
}

// seconds: 0 gives the finished card as a single frame.
export function cardSpec(results, { width, height, fps = 30, seconds = 0, sample }) {
  return { kind: 'card', width, height, fps, seconds, results: readable(results), sample: sample || results.sample || undefined }
}

export function titleSpec({ title, subtitle, kicker, width, height, fps = 30, seconds = 2, sample, settled }) {
  return { kind: 'title', width, height, fps, seconds, title, subtitle, kicker, sample: sample || undefined, settled: settled || undefined }
}

export function endSpec({ title, lines, footer, verdict, width, height, fps = 30, seconds = 2.2, sample, settled }) {
  return { kind: 'end', width, height, fps, seconds, title, lines, footer, verdict, sample: sample || undefined, settled: settled || undefined }
}

// The closing line of a result, in words, from results.json alone.
export function headlineText(results) {
  const h = results?.headline
  if (!h) return undefined
  const unit = h.unit === '%' ? '%' : h.unit ? ' ' + h.unit : ''
  const sign = h.delta > 0 ? '+' : h.delta < 0 ? '−' : ''
  const ci = h.ci95 ? ` (95% interval ${paired(h.ci95[0], h.ci95[1], { sign: true }).join(' to ')})` : ''
  return `${metricName(h.metric)}: ${sign}${fmt(Math.abs(h.delta))}${unit}${ci}`
}
const fmt = v => (Math.abs(v) >= 100 ? v.toFixed(0) : Math.abs(v) >= 10 ? v.toFixed(1) : v.toFixed(2).replace(/(\.\d)0$/, '$1')).replace('-', '−')
// The same units the result card uses, so the two never disagree.
const footballTime = minutes => minutes >= 60 * 24 * 3 ? compact(minutes / 1440) + ' days of football'
  : minutes >= 180 ? compact(minutes / 60) + ' hours of football' : compact(minutes) + ' minutes of football'

export { footballTime }
export function simulationText(sims) {
  if (!sims) return undefined
  const parts = []
  if (sims.games !== undefined) parts.push(compact(sims.games) + ' ' + gamesLabel(sims))
  if (sims.simulatedMinutes !== undefined) parts.push(footballTime(sims.simulatedMinutes))
  if (sims.decisions !== undefined) parts.push(compact(sims.decisions) + ' decisions')
  return parts.join(', ')
}

// A verdict that the interval does not support is reported, not hidden.
export function verdictCheck(results) {
  const h = results?.headline
  if (!h?.ci95) return undefined
  // The protocol's rule: a win or a loss needs the normal and the bootstrap interval on the same side of zero.
  const both = side => side(h.ci95) && (!h.boot95 || side(h.boot95))
  const decisive = both(i => i[0] > 0) || both(i => i[1] < 0)
  const shown = `the 95% interval ${h.ci95[0]}..${h.ci95[1]}${h.boot95 ? ` (bootstrap ${h.boot95[0]}..${h.boot95[1]})` : ''}`
  if ((h.verdict === 'win' || h.verdict === 'loss') && !decisive) return `verdict "${h.verdict}" but ${shown} includes zero`
  if (h.verdict === 'null' && decisive) return `verdict "null" but ${shown} excludes zero`
}
