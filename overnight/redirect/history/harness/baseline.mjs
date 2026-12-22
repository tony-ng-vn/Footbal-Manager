import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { deliveries, digest, play, playerIntent } from './passage.mjs'
import { score, summary } from './score.mjs'
const [native, archive] = process.argv.slice(2)
const json = path => JSON.parse(readFileSync(path, 'utf8'))
const equality = []
for (const { game, hash } of json(native)) {
  for (const zero of [undefined, () => undefined]) {
    const run = play(game, zero)
    const events = run.events.map(({ c, commanded, ...original }) => original)
    assert.equal(digest([run.frames, events, run.posts, run.changes]), hash)
    equality.push({ ...game, arm: zero ? 'zero' : 'observe', hash })
  }
}
const pairs = [], checked = []
for (const seed of [2201, 2202, 2203, 2204, 2205, 83167]) {
  const seconds = seed === 2203 ? 65 : 32
  const base = play({ size: 11, seed, seconds })
  if (archive) for (const row of json(archive + '/tempo-trace-' + seed + '.json').rows) {
    const e = row.incoming
    if (e.time > seconds) continue
    const original = base.events.find(q => q.time === e.time && q.player === e.player && q.kind === e.kind)
    const { c, commanded, ...event } = original
    assert.deepEqual(event, e)
    const i = playerIntent(base.frames[c.tick], e.player)
    assert.equal(i.swing, row.sight[12][7])
    checked.push({ seed, time: e.time, player: e.player, tick: c.tick, sub: c.substep, action: i.action, swing: i.swing })
  }
  for (const feed of deliveries(base, seconds - 7)) pairs.push({ base: score(base, feed), ...feed })
}
console.log(JSON.stringify({ equality, checked, summary: summary(pairs) }))
