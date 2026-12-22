// Find demo openings where the same turnover goes two ways, and write media.json.
//
// A module that covers is identical to the hand-written team until its first
// cover. So the first eligible decision of a match, when it falls inside a
// turnover window, is one instant played both ways by the two recordings.
//
//   node clips.ts --count 80 [--policy specs/final.json] --out candidates.jsonl --media media.json
//   node clips.ts --offset 80 --count 240 --append --kinds loss ...   (keep looking for a lost recovery)
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'
import { parseArgs } from 'node:util'
import { seeds } from '../../core/seeds.ts'
import type { MatchEvent, Team } from '../../../../src/small-match/model.ts'
import { terminal } from '../../../small-match/pressing/window.ts'
import { chooser, type Chooser } from './choice.ts'
import { branch, forcePolicy, original, outcome, source, turnovers, TICK_HZ, type Side } from './lab.ts'
import { bits, experiment } from './windows.ts'

const { values: v } = parseArgs({ options: { count: { type: 'string', default: '12' }, offset: { type: 'string', default: '0' },
  policy: { type: 'string' }, out: { type: 'string', default: 'candidates.jsonl' }, media: { type: 'string' },
  append: { type: 'boolean' }, kinds: { type: 'string', default: 'gain,loss' } } })
const base: Side = { label: 'baseline' }
const policies: [string, Chooser][] = [['cover', () => true]]
if (v.policy) {
  const learned = chooser(JSON.parse(readFileSync(v.policy, 'utf8')).modules[0].params)
  if (learned) policies.push(['learned', learned])
}

// Strikes, controls and stoppages up to the end of the scored window.
function story(events: MatchEvent[], team: Team) {
  const out: (number | string)[][] = []
  for (const e of events) {
    if (e.kind === 'touch') continue
    out.push([+e.time.toFixed(2), e.kind, e.player ?? '', e.action ?? ''])
    if (terminal(e, team)) break
  }
  return out
}

type Candidate = { seed: number, team: Team, policy: string, turnover: number, diverge: number, player: string, kind: string,
  src: number[], arm: number[], chase: (number | string)[][], cover: (number | string)[][] }
const found: Candidate[] = []
// Prefer the earliest turnover: a clip that starts at kickoff shows the two matches split.
const early = 16
const have = (policy: string, kind: string) => found.filter(c => c.policy === policy && c.kind === kind)
  .sort((a, b) => a.turnover - b.turnover)[0]
// --append keeps the candidates of an earlier scan, so a later scan only has to find what is missing.
if (v.append) for (const line of readFileSync(v.out!, 'utf8').split('\n')) { if (line) found.push(JSON.parse(line)) }
else writeFileSync(v.out!, '')
const kinds = v.kinds!.split(',')
for (const seed of seeds(experiment, 'demo', Number(v.count), Number(v.offset))) {
  const game = source(seed, [base, base])
  const lost = turnovers(game).starts
  for (const [name, choose] of policies) for (const team of [0, 1] as Team[]) {
    const first = game.log.find(d => d.team === team && choose(d.obs))
    if (!first) continue
    const loss = lost.find(l => l.team === team && first.tick >= l.tick && first.tick < l.tick + 5 * TICK_HZ)
    if (!loss || loss.tick < 2 * TICK_HZ) continue
    const path = original(game, loss.tick), src = outcome(game, loss, path)
    const alt = branch(game, loss.tick, forcePolicy(team, loss.tick, 60 * TICK_HZ, choose))
    const arm = outcome(game, loss, alt)
    const kind = arm.recovery && !src.recovery ? 'gain' : !arm.recovery && src.recovery ? 'loss' : 'same'
    const c: Candidate = { seed, team, policy: name, turnover: loss.tick / TICK_HZ, diverge: first.tick / TICK_HZ, player: first.player, kind,
      src: bits(src), arm: bits(arm), chase: story(path.events, team), cover: story(alt.events, team) }
    found.push(c)
    appendFileSync(v.out!, JSON.stringify(c) + '\n')
  }
  console.error(`seed ${seed}: ${found.length} candidates`)
  const soon = (policy: string, kind: string) => (have(policy, kind)?.turnover ?? Infinity) <= early
  const both = (policy: string) => kinds.every(kind => soon(policy, kind))
  if (both('cover') && (policies.length < 2 || both('learned'))) break
}

if (v.media) {
  const danger = (b: number[]) => b[4] ? ' and concedes a goal' : b[1] ? ' and concedes a shot' : ''
  const clip = (c: Candidate, id: string) => {
    const spec = c.policy === 'cover' ? 'specs/cover.json' : 'specs/final.json'
    const won = 'the team wins the ball back', not = 'the ball is not won back within five seconds'
    const caption = `Same turnover at ${c.turnover.toFixed(1)} s. Left: ${c.player} keeps chasing, ${c.src[0] ? won : not}${danger(c.src)}. ` +
      `Right: ${c.player} drops into cover, ${c.arm[0] ? won : not}${danger(c.arm)}.`
    // From kickoff when the turnover comes early, so the renderer can show the split. Otherwise four seconds of lead-in.
    const from = c.turnover <= early ? 0 : Math.floor(c.turnover - 4)
    const to = Math.min(60, Math.max(from + 10, Math.ceil(c.turnover + 6)))
    return { id, kind: 'compare', env: '3v3', seed: c.seed, from, to,
      left: { label: 'Chase', home: 'specs/baseline.json', away: 'specs/baseline.json' },
      // The forced cover is a control, not a learned policy.
      right: { label: c.policy === 'cover' ? 'Cover' : 'Learned', home: c.team === 0 ? spec : 'specs/baseline.json',
        away: c.team === 1 ? spec : 'specs/baseline.json', ...(c.policy === 'cover' ? { role: 'neutral' } : {}) },
      caption, focus: [c.player] }
  }
  const picks: [string, string, string][] = [['cover', 'gain', 'cover-wins-it-back'], ['cover', 'loss', 'chase-wins-it-back'],
    ['learned', 'gain', 'learned-cover-wins-it-back'], ['learned', 'loss', 'learned-cover-loses-it']]
  const clips = picks.flatMap(([policy, kind, id]) => { const c = have(policy, kind); return c ? [clip(c, id)] : [] })
  writeFileSync(v.media, JSON.stringify({ experiment, ladder: 'ladder.json', clips }, null, 1) + '\n')
  console.error(`wrote ${v.media} with ${clips.length} clips`)
}
