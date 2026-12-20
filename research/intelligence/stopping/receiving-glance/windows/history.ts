import assert from 'node:assert/strict'
import type { Belief, Sight, Team } from '../../../../../src/small-match/model.ts'
import { makeSensor, type SensorMemory } from '../../../../../src/small-match/perception/sight.ts'

type Tracks = Belief['others']
type Sample = { memory: SensorMemory, bearing: number, others: Tracks }
const fresh = (tracks: Tracks) => tracks.filter(p => p.age === 0).map(p => p.id)

function sensor(peripheral: number, memory: SensorMemory = { runners: new Map() }) {
  const gaze = { direction: 0 }
  const see = makeSensor(memory, peripheral, gaze)
  function read(input: Sight, bearing: number) {
    assert(Number.isFinite(bearing))
    gaze.direction = bearing
    return see(input)
  }
  function check(input: Sight, recorded: Belief) {
    assert(recorded.gaze !== undefined)
    const view = read(input, recorded.gaze)
    // The controller can infer a restart restriction after the sensor returns.
    assert.deepEqual({ ...view, restrictedPlayer: undefined }, { ...recorded, restrictedPlayer: undefined })
    return { memory, bearing: recorded.gaze, others: view.others }
  }
  return { read, check }
}

// Only a changed last sighting or a different velocity inferred at the
// same sighting can leave a different track on the same physical path.
export function changes(a: Tracks, b: Tracks, team: Team) {
  const rivals = (tracks: Tracks) => new Map(tracks.filter(p => p.team !== team).map(p => [p.id, p]))
  const left = rivals(a), right = rivals(b)
  const sight: string[] = [], motion: string[] = []
  for (const id of new Set([...left.keys(), ...right.keys()])) {
    const x = left.get(id), y = right.get(id)
    if (!x || !y || x.age !== y.age) sight.push(id)
    // A forgotten approach can leave a velocity of -0. Keep it in the
    // sensor replay, but count it as the same speed as +0 here.
    else if (x.vx !== y.vx || x.vy !== y.vy) motion.push(id)
    else assert(x.x === y.x && x.y === y.y)
  }
  return { sight, motion }
}

export function history(start: number, peripheral: number) {
  const usual = sensor(peripheral), glance = sensor(peripheral)
  const samples: { input: Sight, sides: Sample[] }[] = []
  let next = 0
  function watch(input: Sight, a: Belief, b: Belief) {
    assert.equal(input.tick, next++)
    const sides = [usual.check(input, a), glance.check(input, b)]
    if (input.tick < start) return
    if (input.tick === start) assert.deepEqual(sides[0].memory, sides[1].memory)
    samples.push(structuredClone({ input, sides }))
  }

  // Keep observations through the cut. Rebuild the rest using the other
  // recorded bearings. A previous sighting can influence a later velocity.
  function join(cut: number, first: 0 | 1) {
    const prefix = samples[cut].sides[first]
    const reader = sensor(peripheral, structuredClone(prefix.memory))
    let tracks = prefix.others
    for (let i = cut + 1; i < samples.length; i++) {
      const { input, sides } = samples[i]
      const suffix = sides[1 - first]
      tracks = reader.read(input, suffix.bearing).others
      assert.deepEqual(fresh(tracks), fresh(suffix.others))
    }
    return tracks
  }
  function at(cut: number) {
    assert(Number.isInteger(cut) && cut >= 0 && cut < samples.length)
    return { early: join(cut, 1), late: join(cut, 0) }
  }
  return { watch, at, get duration() { return samples.length - 1 } }
}
