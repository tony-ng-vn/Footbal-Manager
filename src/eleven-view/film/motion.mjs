import { HZ } from './archive.mjs'

export const run = { start: 264, end: 345, player: 'home-8' }
// The first difference is between two recorded ticks. Sample the actual
// interpolated pose and its neighbor, including the earlier planted control.
export const probes = [882, 886, 887, 984, 986].map((k) => [(k * HZ) / 60, (k / 60).toFixed(3) + ' s', k])

export function trial(changeFirst) {
  const changed = changeFirst ? 'A' : 'B'
  const seen = new Set()
  let active = null,
    choice = null,
    revealed = false
  const valid = (side) => side === 'A' || side === 'B'
  return {
    get active() {
      return active
    },
    get both() {
      return seen.size === 2
    },
    get revealed() {
      return revealed
    },
    get choice() {
      return choice
    },
    get revealText() {
      if (!revealed) return ''
      return (
        changed +
        ' limited sideways movement on the foot still carrying weight. ' +
        (changed === 'A' ? 'B' : 'A') +
        ' used the original foot clearance. Same recording and camera. Your call was ' +
        (choice === 'tie' ? 'a tie' : choice) +
        '.'
      )
    },
    get updated() {
      return active === changed
    },
    seen: (side) => seen.has(side),
    play(side) {
      if (valid(side)) active = side
    },
    finish(tick) {
      if (active && tick === run.end) seen.add(active)
    },
    vote(value) {
      if (!revealed && seen.size === 2 && (valid(value) || value === 'tie')) choice = value
    },
    reveal() {
      if (choice) revealed = true
    },
    reverse() {
      return trial(!changeFirst)
    },
  }
}
