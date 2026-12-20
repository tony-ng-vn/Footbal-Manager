import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../src/types.ts'
import { minute } from './match.ts'
import { panels } from './study.ts'
import { score, terminal } from './window.ts'

const [seed, tick, team] = process.argv.slice(2, 5).map(Number)
const panel = Object.entries(panels).find(([, [a, b]]) => a <= seed && seed <= b)?.[0]
assert(Number.isSafeInteger(seed) && panel && panel !== 'diagnostic' && (team === 0 || team === 1),
  'Expected a paired seed, turnover tick and losing team (0 or 1)')
const game = minute(seed, panel === 'transfer' ? team : undefined)
const loss = game.starts.find(l => l.tick === tick && l.team === team)
assert(loss, 'No such turnover in this fixture')
const { current, compare, pending } = game.at(loss)
const branches = { current, visible: compare('visible'), screen: compare('screen') }
const first = current.choices.find(c => c.cover !== 'covered')
const decision = first && {
  ...first, replacement: branches.visible.replay.frames[first.view.tick - tick].intents[
    current.replay.frames[0].players.findIndex(p => p.id === first.view.self.id)]
}

const summary = Object.fromEntries(Object.entries(branches).map(([name, { replay }]) => {
  const stop = replay.events.findIndex(e => terminal(e, team))
  const events = replay.events.slice(0, stop < 0 ? undefined : stop + 1)
  return [name, { ...score(loss, replay, pending),
    // Show the first touch after a strike or change of actor. --full keeps
    // every impulse, observation frame, choice and sub-frame goal impact.
    events: events.filter((e, i) => e.kind !== 'touch' || e.player !== events[i-1]?.player || events[i-1]?.kind !== 'touch')
      .map(e => [Number(e.time.toFixed(6)), e.kind, e.player, e.action].filter(x => x !== undefined)) }]
}))
console.log(JSON.stringify({ seed, opponent: game.opponent, loss, seconds: tick / TICK_HZ, pending, decision,
  summary, ...(process.argv.includes('--full') && { branches }) }, null, 2))
