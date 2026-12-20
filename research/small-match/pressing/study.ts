import type { Belief, Runner, Team } from '../../../src/small-match/model.ts'
import { inLane, ownGoal } from './choice.ts'
import { minute } from './match.ts'
import { score } from './window.ts'

export const panels = {
  diagnostic: [1850, 1861], validation: [1900, 1931], primary: [4000, 4255], transfer: [4400, 4655]
} as const

export type Panel = keyof typeof panels

// Exploratory check on a completed replay only. At a switch the ball was
// visible, but a teammate in the lane need not have been visible.
export function hiddenCover(view: Belief, players: Runner[]) {
  const { self, ball } = view
  if (!ball || ball.age !== 0) throw Error('Expected a sighted ball at the switch')
  return players.some(p => p.team === self.team && p.id !== self.id && inLane(ball, ownGoal(self.team), p))
}

export function measure(seed: number, paired: boolean, side?: Team) {
  const { starts, at, ...game } = minute(seed, side)
  const rows = starts.map(loss => {
    const { current, compare, pending } = at(loss)
    const sightings = { covered: 0, elsewhere: 0, unseen: 0 }
    for (const option of current.choices) sightings[option.cover]++
    const baseline = { tick: loss.tick, team: loss.team, sightings, current: score(loss, current.replay, pending) }
    if (!paired) return baseline
    const visible = compare('visible'), screen = compare('screen')
    const first = current.choices.find(c => c.cover !== 'covered')
    return { ...baseline, visible: score(loss, visible.replay, pending), screen: score(loss, screen.replay, pending),
      changed: visible !== current, screened: screen !== current,
      usedCover: visible.choices.some(c => c.cover === 'covered'),
      hidden: first && hiddenCover(first.view, current.replay.frames[first.view.tick - loss.tick].players) }
  })
  return { ...game, rows }
}

if (import.meta.main) {
  const panel = process.argv[2] as Panel
  if (!Object.hasOwn(panels, panel)) throw Error('Expected ' + Object.keys(panels).join(', '))
  const [first, last] = panels[panel]
  for (let seed = first; seed <= last; seed++) {
    const sides = panel === 'transfer' ? [0, 1] as const : [undefined]
    for (const side of sides) console.log(JSON.stringify(measure(seed, panel !== 'diagnostic', side)))
  }
}
