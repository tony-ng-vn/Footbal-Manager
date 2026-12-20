import { passOptions, passStart } from '../../../../src/pass-scenarios.ts'
import { readPass, type Forecast } from '../../../../src/pass-forecast.ts'
import type { Sample } from '../../../../src/possession.ts'
import { timingInput, trainingRuns } from '../../../../src/stopping.ts'
import { outcome } from '../../../../src/timing-traces.ts'
import { TICK_HZ } from '../../../../src/types.ts'
import policy from '../../stopping/results/policy.json' with { type: 'json' }
import { play, type Adjust } from '../arena.ts'
import { inspect } from '../audit/audit.ts'
import { createMotor, type Adjustment } from './motor.ts'
import { steering } from './steering.ts'

const menu: Record<string, Adjustment> = {
  stock: {}, soft: { speed: 8 }, hard: { speed: 10 },
  right: { turn: -.04 }, left: { turn: .04 }, brake: { brake: true },
}
const ms = 1000 / TICK_HZ
const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0)
const round = (x: number) => Math.round(x * 100) / 100

function measure(start: Parameters<typeof play>[0], options: Parameters<typeof play>[1], adjust?: Adjust) {
  const trace: Sample[] = []
  const end = play(start, options, adjust, trace)
  const result = inspect(trace)
  return { ...result, first: end.touches[0], direct: result.gap !== null && result.gap >= .32 }
}

type Trial = ReturnType<typeof measure>
function changed(x: Trial['first'], y: Trial['first']) {
  return !x || !y || x.player !== y.player || x.action !== y.action ||
    Math.abs(x.time - y.time) + Math.abs(x.after - y.after) +
    Math.hypot(x.foot.x - y.foot.x, x.foot.y - y.foot.y) > 1e-9
}

function tally() {
  return { changed: 0, received: 0, clean: 0, direct: 0, won: 0, lost: 0, intercepted: 0, loose: 0, noPass: 0 }
}

function score(stats: ReturnType<typeof tally>, o: Trial, stock: Trial) {
  stats.changed += +changed(o.first, stock.first)
  stats.received += +o.received
  stats.clean += +o.clean
  stats.direct += +o.direct
  stats.won += +(o.received && !stock.received)
  stats.lost += +(!o.received && stock.received)
  stats.intercepted += +o.intercepted
  stats.loose += +o.loose
  stats.noPass += +(o.kickTime === null)
  return o
}

function totals() {
  return {
    received: { common: 0, observed: 0, hindsight: 0, speed: 0, steering: 0, brake: 0 },
    clean: { common: 0, observed: 0, hindsight: 0 },
    direct: { common: 0, observed: 0, hindsight: 0 },
  }
}

function condition(cue: number, lag: number) {
  return {
    cueMs: cue * ms, lagMs: lag * ms, room: [] as number[],
    fixed: Object.fromEntries(Object.keys(menu).map(key => [key, tally()])),
    ...totals(),
    cancel: { withheld: 0, stopped: 0, fastestStopMs: null as number | null, longestFailureMs: null as number | null },
  }
}

// Offline only. Compare the best common action to the best per observed
// history at the same deadline and the best per true hidden run.
type Row = { history: string, hits: Trial[] }
function bounds(c: ReturnType<typeof totals>, rows: Row[]) {
  const histories = new Set(rows.map(row => row.history))
  for (const metric of ['received', 'clean', 'direct'] as const) {
    const best = (group: typeof rows) =>
      Math.max(...Object.keys(menu).map((_, i) => sum(group.map(row => +row.hits[i][metric]))))
    c[metric].common += best(rows)
    for (const h of histories) c[metric].observed += best(rows.filter(row => row.history === h))
    for (const { hits } of rows) c[metric].hindsight += +hits.some(o => o[metric])
  }
  for (const { hits } of rows) {
    const [stock, soft, hard, right, left, brake] = hits.map(o => o.received)
    c.received.speed += +(stock || soft || hard)
    c.received.steering += +(stock || right || left)
    c.received.brake += +(stock || brake)
  }
}

function probe(first: number, count: number, long = false) {
  const forecast = tally()
  const unknownLag = long ? undefined : totals()
  const conditions = long ? [condition(2, 2)] : [
    condition(0, 2), ...[1, 2, 3, 4, 5].map(lag => condition(2, lag)), condition(5, 2),
  ]
  for (let seed = first; seed < first + count; seed++) {
    const start = passStart(seed, false, long)
    const openings = trainingRuns.map(run => {
      const options = passOptions(0, run)
      const history: number[][] = []
      const stock = measure(start, options, (s, i, t) => {
        if (t <= 5) history.push(timingInput(s))
        return i
      })
      score(forecast, measure(start, { ...options, shouldStart: readPass(policy as Forecast).shouldStart }), stock)
      return { options, history, stock }
    })
    const crossed: Row[] = []
    for (const c of conditions) {
      const cue = c.cueMs / ms, lagTicks = c.lagMs / ms
      const rows = openings.map(({ options, history, stock }) => {
        function command(request: Adjustment, sustained = false): Adjust {
          const motor = createMotor({ lagTicks })
          return (s, i, t) => {
            const active = t >= cue && (!request.brake || sustained || t < cue + 2)
            return motor(s, i, active ? request : {})
          }
        }
        const hits = Object.entries(menu).map(([name, request]) =>
          score(c.fixed[name], name === 'stock' ? stock : measure(start, options, command(request)), stock))
        const time = stock.kickTime
        if (time === null) throw new Error('Stock kick missing on ' + seed)
        const room = 1000 * time - c.cueMs
        c.room.push(room)
        const cancel = play(start, options, command(menu.brake, true))
        const left = round(room - c.lagMs)
        const x = c.cancel
        if (outcome(cancel).kickTime === null) x.withheld++
        if (cancel.touches[0]?.player !== options.passerId) {
          x.stopped++
          x.fastestStopMs = Math.min(x.fastestStopMs ?? Infinity, left)
        } else x.longestFailureMs = Math.max(x.longestFailureMs ?? -Infinity, left)
        return { history: JSON.stringify(history.slice(0, cue + 1)), hits }
      })
      bounds(c, rows)
      if (cue === 2 && [2, 3, 4].includes(lagTicks)) crossed.push(...rows)
    }
    // The command must be identical across motor delays that have yet to occur.
    if (unknownLag) bounds(unknownLag, crossed)
  }
  const summary = conditions.map(({ room, ...c }) => {
    const active = room.filter(t => t > c.lagMs)
    const mean = (xs: number[]) => xs.length ? round(sum(xs) / xs.length) : null
    return { ...c, cueBeforeKick: room.filter(t => t > 0).length, commandBeforeKick: active.length,
      meanCueToKickMs: mean(room.filter(t => t > 0)), meanCommandToKickMs: mean(active.map(t => t - c.lagMs)) }
  })
  return { first, count, trials: count * trainingRuns.length, forecast, summary, unknownLag }
}

const start = performance.now()
const small = process.argv.includes('--smoke')
console.log(JSON.stringify({ standard: probe(3000000, small ? 4 : 400),
  longer: probe(3000400, small ? 2 : 100, true), steering: small ? [] : steering() }, null, 2))
console.error(round((performance.now() - start) / 1000), 's', round(process.memoryUsage.rss() / 2**20), 'MiB at exit')
