// Training data: both choices played from the same decision.
//
// A source minute is played with the current policy on the learner's side
// against the familiar hand-written team. At sampled eligible decisions of the
// learner, the match is copied and continued twice: cover for `hold` ticks,
// chase for `hold` ticks. Afterwards the current policy decides again. Each
// row holds the pursuer's private features at that decision and what happened
// in the next five seconds under each choice. Rewards are computed later.
//
//   node states.ts --split train --offset 0 --count 64 [--policy weights.json] [--hold 20] --out rows.jsonl
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { readRows } from '../../core/json-lines.ts'
import { parseArgs } from 'node:util'
import { seeds, type Split } from '../../core/seeds.ts'
import type { Team } from '../../../../src/small-match/model.ts'
import { chooser, type Chooser, type Params } from './choice.ts'
import { forcedOutcome, forceChase, forceCover, rivalNearBall, original, outcome, source, turnovers, TICK_HZ, horizon, type Side, type Decision } from './lab.ts'
import { bits, experiment } from './windows.ts'

const gap = 10 // ticks without an eligible decision that separate two episodes
const every = 10 // sample the first decision of an episode and each one this many ticks later

export function collect(seed: number, choose: Chooser | undefined, holds: number[]) {
  // With no policy both sides are the hand-written team and both are sampled.
  const learners: Team[] = choose ? [seed % 2 as Team] : [0, 1]
  const sides: [Side, Side] = [{ label: 'home', choose: learners.includes(0) ? choose : undefined },
    { label: 'away', choose: learners.includes(1) ? choose : undefined }]
  const last = (60 - horizon) * TICK_HZ
  // Consult only decisions already made. If a player decided recently, a
  // new episode cannot start yet and only a sampling tick needs a copy.
  const episodes = learners.map(team => ({
    team, start: -Infinity, previous: -Infinity, picks: [] as (Decision & { step: number })[],
  }))
  const due = (episode: typeof episodes[number], tick: number) =>
    tick - episode.previous > gap || (tick - episode.start) % every === 0
  let seen = 0
  function read(log: readonly Decision[]) {
    while (seen < log.length) {
      const d = log[seen++]
      const episode = episodes.find(e => e.team === d.team)
      if (!episode || episode.previous === d.tick) continue
      if (d.tick - episode.previous > gap) episode.start = d.tick
      episode.previous = d.tick
      if (d.tick <= last && due(episode, d.tick)) episode.picks.push({ ...d, step: (d.tick - episode.start) / every })
    }
  }
  const game = source(seed, sides, (state, log) => {
    if (state.tick > last) return false
    read(log)
    return episodes.some(e => due(e, state.tick) && rivalNearBall(state, e.team))
  })
  read(game.log)
  const picks = episodes.flatMap(e => e.picks)
  const replayed = game.need(picks.map(p => p.tick))
  const lost = turnovers(game).starts
  const rows = picks.map(p => {
    const loss = { tick: p.tick, team: p.team, position: { x: game.replay.frames[p.tick].ball.x, y: game.replay.frames[p.tick].ball.y } }
    const made = (ticks: number) => game.log.filter(d => d.team === p.team && d.tick >= p.tick && d.tick < p.tick + ticks)
    const same = original(game, p.tick)
    const src = outcome(game, loss, same)
    const arms: Record<string, number[]> = {}
    for (const hold of holds) {
      const here = made(hold)
      // Forcing what the source already chose is the source path itself.
      arms['cover@' + hold] = bits(here.every(d => d.cover) ? src : forcedOutcome(game, loss, forceCover(p.team, p.tick, hold)))
      arms['chase@' + hold] = bits(here.every(d => !d.cover) ? src : forcedOutcome(game, loss, forceChase(p.team, p.tick, hold)))
    }
    const before = lost.filter(l => l.team === p.team && l.tick <= p.tick).at(-1)
    return { tick: p.tick, team: p.team, player: p.player, step: p.step, took: +p.cover, sinceLoss: before ? p.tick - before.tick : -1,
      obs: p.obs.map(x => +x.toFixed(4)), src: bits(src), arms }
  })
  return { seed, learners, replayed, eligible: game.log.filter(d => learners.includes(d.team)).length, rows }
}

if (import.meta.main) {
  const { values: v } = parseArgs({ options: { split: { type: 'string', default: 'train' }, offset: { type: 'string', default: '0' },
    count: { type: 'string', default: '8' }, out: { type: 'string' }, policy: { type: 'string' }, hold: { type: 'string', default: '20' } } })
  let choose: Chooser | undefined
  if (v.policy) {
    const params = JSON.parse(readFileSync(v.policy, 'utf8')) as Params | { modules: { params: Params }[] }
    choose = chooser('modules' in params ? params.modules[0].params : params)
  }
  const list = seeds(experiment, v.split as Split, Number(v.count), Number(v.offset))
  const done = new Set<number>()
  if (v.out && existsSync(v.out)) for await (const row of readRows<{ seed: number }>(v.out)) done.add(row.seed)
  if (v.out && !existsSync(v.out)) writeFileSync(v.out, '')
  const started = performance.now()
  let n = 0, states = 0
  for (const seed of list) {
    if (done.has(seed)) continue
    const row = collect(seed, choose, v.hold!.split(',').map(Number))
    states += row.rows.length
    const text = JSON.stringify(row) + '\n'
    if (v.out) appendFileSync(v.out, text); else process.stdout.write(text)
    if (++n % 50 === 0) console.error(`${n}/${list.length - done.size} seeds, ${states} states, ${((performance.now() - started) / 1000).toFixed(0)} s`)
  }
  const used = process.cpuUsage()
  console.error(`done ${n} seeds, ${states} states in ${((performance.now() - started) / 1000).toFixed(1)} s, cpu ${((used.user + used.system) / 1e6).toFixed(1)} s`)
}
