import { capture, reference, type Passage } from './passage.ts'
import { development, gap, inBand, measure } from './motion.ts'
import { score } from './danger.ts'
import type { MatchEvent } from '../../../src/small-match/model.ts'

function contact(e: MatchEvent) {
  const tick = e.decisionTick!
  const offset = (e.time * 20 - tick) * 6
  const step = Math.max(0, Math.min(5, Math.floor(offset + 1e-8)))
  return { player: e.player, time: e.time, tick, step, fraction: Math.min(1, Math.max(0, offset - step)),
    kind: e.kind, request: e.action, ball: e.position, speed: e.speed }
}

function describe(play: Passage, player: string, tick: number) {
  const f = play.frames[tick], j = f.players.findIndex(p => p.id === player), p = f.players[j]
  return { tick, player, ballAge: play.ages[tick]?.get(player) ?? null, request: f.intents[j].action,
    target: f.intents[j].target, x: p.x, y: p.y, speed: p.speed, ballDistance: gap(p, f.ball) }
}

// The selection ends at first contact. Losing the ball afterwards is allowed.
function receptions(play: Passage) {
  const { events, frames, ages } = play
  let last: MatchEvent | undefined, passed = 0, received = 0, closing = 0
  const traces = []
  for (const [index, e] of events.entries()) {
    if (e.kind === 'control') continue
    const pass = last
    last = e
    if (e.kind === 'strike' && e.action === 'pass') passed++
    if (pass?.kind !== 'strike' || pass.action !== 'pass' || e.team !== pass.team || e.player === pass.player ||
        e.kind !== 'touch' || e.action !== 'receive' || e.time - pass.time > 3) continue
    received++
    const tick = e.decisionTick!, actor = e.player!, f = frames[tick]
    const j = f.players.findIndex(p => p.id === actor)
    const before = frames[tick - 10]
    if (!before) continue
    const rivals = f.players.flatMap((p, i) => p.keeper || p.team === e.team ? [] :
      [{ id: p.id, now: gap(p, f.players[j]), earlier: gap(before.players[i], before.players[j]) }])
    const opponent = rivals.filter(p => p.now <= 5 && p.now < p.earlier).sort((a, b) => a.now - b.now)[0]
    if (!opponent) continue
    closing++
    const support = frames.slice(Math.max(0, tick - 40), tick).find(s =>
      !s.restart && s.intents[j].action === 'support' && ages[s.tick]?.get(actor) === 0)
    if (!support) continue
    const settled = events.slice(index + 1).find(x => x.time <= e.time + 3 && x.kind !== 'touch' && x.kind !== 'strike')
    traces.push({ support: describe(play, actor, support.tick), pass: contact(pass), opponent,
      receive: describe(play, actor, tick), touch: contact(e), nextTick: describe(play, actor, tick + 1),
      nextControlOrStop: settled ? { kind: settled.kind, player: settled.player, time: settled.time } : null })
  }
  return { passed, received, closing, qualifying: traces.length, first: traces[0] ?? null }
}

function flank(play: Passage) {
  const { tracks, outfield } = play
  for (let i = 20; i + 20 < tracks.length; i += 20) {
    for (const [j, p] of outfield.entries()) {
      const y = tracks[i].players[j]!.y, by = tracks[i].ball!.y
      if (y * by >= 0 || Math.min(Math.abs(y), Math.abs(by)) < 5) continue
      const m = measure(tracks[i - 20], tracks[i], tracks[i + 20], j, 1)
      if (m?.isolated) return { ...describe(play, p.id, i), ballY: by, ...m }
    }
  }
  return null
}

if (import.meta.main) {
  const runs = development.map(seed => {
    const play = capture(reference(seed)), result = score(play)
    const q = result.examples.find(x => x.returns && inBand(x.second))
    const quiet = q ? { ...q, trace: [-20, 0, 20].map(dt => describe(play, q.player, q.tick + dt)) } : null
    const response = result.responses.find(x => x.status !== 'already' && x.status !== 'far')
    return { seed, receptions: receptions(play), quiet, oppositeFlank: flank(play),
      firstResponse: response ? { ...response, observed: describe(play, response.runner, response.tick) } : null }
  })
  console.log(JSON.stringify(runs, null, 2))
}
