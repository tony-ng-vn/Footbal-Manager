import { writeFileSync } from 'node:fs'
import { deliveries, fork, play, screen, named, hz } from './passage.mjs'
import { score, summary } from './score.mjs'

export function reason(reads) {
  for (const why of ['pass', 'waiting', 'drift', 'reach', 'late', 'unsafe', 'contested', 'return', 'noOutlet', 'unsighted', 'early', 'ordinary'])
    if (reads.some(r => r.why === why)) return why
  return 'noReceive'
}
export function classify(row, last) {
  if (row.redirected) return 'redirect'
  if (!row.received) return 'miss'
  if (last?.why !== 'pass') return 'withdrawn'
  if (!row.prepared) return 'unloaded'
  if (row.first.kind !== 'strike') return 'glance'
  if (!row.firstTime) return 'weakOrLate'
  if (row.returned) return 'return'
  if (row.directed) return 'otherAngle'
  return 'offTarget'
}

export function compare(base, feed, settings = {}, filter, generator, witness = false) {
  const control = score(base, feed)
  const screened = screen(base, feed, settings, filter)
  const { reads, tick: change, ask } = screened
  const row = { ...feed, base: control, why: reason(reads), change,
    returnSeen: reads.some(r => r.returns), onwardSeen: reads.some(r => r.visible),
    safe: reads.some(r => r.safe), samples: reads.length }
  if (!ask) return { row }
  const { alt, reads: applied, hash } = fork(base, feed, screened, settings, filter, generator, witness)
  const result = score(alt, feed)
  const last = applied.at(-1)
  return { row: { ...row, id: named(ask), first: applied[0], hash, last, alt: result,
    outcome: classify(result, applied.find(r => r.tick === result.tick) ?? last) }, alt, applied }
}

export function study(games, settings = {}) {
  const pairs = [], totals = []
  for (const game of games) {
    const until = game.seconds - 7
    const base = play(game)
    const feeds = deliveries(base, until)
    let commands = 0, without = 0
    for (const f of base.frames.slice(0, until * hz)) {
      for (const [i, intent] of f.intents.entries()) {
        const prior = base.frames[f.tick - 1]?.intents[i]
        if (intent.action !== 'pass' || !intent.swing || (prior?.action === 'pass' && prior.swing &&
            named(intent) === named(prior) && prior.chosenAt === intent.chosenAt)) continue
        commands++
        const id = f.players[i].id
        const e = base.events.find(e => e.c?.tick >= f.tick && e.player === id)
        if (!e?.commanded || e.action !== 'pass' || named(e.c.request) !== named(intent) ||
            base.frames.slice(f.tick, e.c.tick + 1).some(q => q.intents[i].action !== 'pass' || !q.intents[i].swing)) without++
      }
    }
    totals.push({ ...game, until, commands, without, deliveries: feeds.length })
    for (const feed of feeds) {
      const { row } = compare(base, feed, settings)
      pairs.push({ game: totals.length - 1, ...row })
    }
  }
  return { settings, games: totals, summary: summary(pairs), pairs }
}

if (import.meta.main) {
  const [path, size, length, seeds, opponent = 'stock', mode] = process.argv.slice(2)
  const games = seeds.split(',').map(seed => ({ seed: +seed, seconds: +length + 7, size: +size, low: opponent === 'low' }))
  const data = study(games, mode ? { mode } : {})
  writeFileSync(path, JSON.stringify(data) + '\n', { flag: 'wx' })
  console.log(JSON.stringify(data.summary))
  for (const p of data.pairs.filter(p => p.alt).slice(0, 12)) {
    const x = p.alt
    console.log(games[p.game].seed, p.from, p.mate, p.id, p.change, p.outcome, x.tick,
      x.incident?.toFixed(1), x.swing?.toFixed(1), x.cone?.toFixed(1), x.angle?.toFixed(1), x.second?.id,
      x.next?.id, p.last?.why)
  }
}
