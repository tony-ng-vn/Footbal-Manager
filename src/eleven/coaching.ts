import { TICK_HZ } from '../types.ts'

// From the centre, facing +x, in fractions of half the pitch length and width.
// Home is a legal starting point even when defending the kickoff. The other
// anchors describe preferred spacing with the ball near halfway.
type Anchor = [number, number]
export type Role = {
  number: number
  name: string
  home: Anchor
  attack: Anchor
  defend: Anchor
  duty: 'keeper' | 'back' | 'invert' | 'overlap' | 'pivot' | 'eight' | 'wing' | 'inside' | 'nine' | 'false-nine'
}

export type Plan = {
  roles: Role[]
  width: number // lateral multiplier, 1 keeps the anchor width
  line: number // metres upfield from the usual defensive line
  press: number // 0 to 1, preference for closing down over holding shape
  direct: number // 0 to 1, preference for forward progress over recycling
  support: number // metres to drop towards our goal to offer a short exit
}

function role(number: number, name: string, duty: Role['duty'], home: Anchor, attack: Anchor, defend: Anchor): Role {
  return { number, name, duty, home, attack, defend }
}

// The inverting defender joins the pivot ahead of three backs. Two eights
// have room inside the wings. Slight extra width and short support favour circulation.
export const possession: Plan = {
  width: 1.04, line: 1, press: .64, direct: .32, support: 1,
  roles: [
    // Number, name, duty, kickoff, in possession, out of possession.
    role(1, 'Ivo Vale', 'keeper', [-.91, 0], [-.73, 0], [-.93, 0]),
    role(2, 'Nico Reed', 'back', [-.47, .64], [-.17, .46], [-.44, .61]),
    role(3, 'Teo Marin', 'back', [-.47, -.64], [-.17, -.46], [-.44, -.61]),
    role(4, 'Eli Ward', 'invert', [-.53, .21], [.05, .18], [-.48, .2]),
    role(5, 'Remy Silva', 'back', [-.53, -.21], [-.21, 0], [-.48, -.2]),
    role(6, 'Rui Lira', 'pivot', [-.35, 0], [.03, -.18], [-.31, 0]),
    role(7, 'Jo Arlen', 'wing', [-.08, .74], [.45, .86], [-.09, .66]),
    role(8, 'Nils Beck', 'eight', [-.21, .34], [.34, .39], [-.12, .22]),
    role(9, 'Lars Holt', 'nine', [-.18, 0], [.6, 0], [.14, 0]),
    role(10, 'Dani Sol', 'eight', [-.21, -.34], [.34, -.39], [-.12, -.22]),
    role(11, 'Felix Lane', 'wing', [-.08, -.74], [.45, -.86], [-.09, -.66]),
  ],
}

// The full-backs provide width outside two inside forwards. The nine drops
// between them and the midfield, which stays closer to the two covering backs.
// A higher line shortens the distance to press after a more direct attack.
export const intensity: Plan = {
  width: 1, line: 3, press: .86, direct: .65, support: 0,
  roles: [
    role(1, 'Ari Melo', 'keeper', [-.91, 0], [-.73, 0], [-.93, 0]),
    role(2, 'Sam Ellis', 'overlap', [-.45, .66], [.35, .85], [-.44, .61]),
    role(3, 'Callum Kerr', 'overlap', [-.45, -.66], [.35, -.85], [-.44, -.61]),
    role(4, 'Jens Maas', 'back', [-.53, .21], [-.21, .24], [-.48, .2]),
    role(5, 'Noel Adi', 'back', [-.53, -.21], [-.21, -.24], [-.48, -.2]),
    role(6, 'Luis Reis', 'pivot', [-.35, 0], [-.06, 0], [-.29, 0]),
    role(7, 'Zaki Noor', 'inside', [-.09, .6], [.57, .35], [.04, .51]),
    role(8, 'Owen Dale', 'eight', [-.24, .36], [.1, .46], [-.19, .38]),
    role(9, 'Ciro Luz', 'false-nine', [-.18, 0], [.29, 0], [.14, 0]),
    role(10, 'Tari Cole', 'eight', [-.24, -.36], [.1, -.46], [-.19, -.38]),
    role(11, 'Malik Sarr', 'inside', [-.09, -.6], [.57, -.35], [.04, -.51]),
  ],
}

export type CoachView = {
  tick: number // integer match tick, continuous across halves
  possession: 'us' | 'them' | 'loose'
  progress: number // ball x in our attack direction, -1 at our goal and +1 at theirs
  pressure: number // opponents within 5 m of the ball, even when they have it
  behind: number // opponents through our line or threatening an onside run beyond it
}

export type Adjustment = {
  tick: number
  key: 'line' | 'support' | 'press' | 'width' | 'direct'
  before: number
  after: number
  evidence: string
  cooldownUntil: number
}

// A few metres change the length of an outlet or the space behind the line
// without moving an entire rank. Each offset applies once to the starting plan.
export const lineDrop = 4
const responses = {
  support: {
    phase: 'build-up',
    offset: 3,
    risk: 'at least two opponents were within 5 m of the ball',
    clear: 'fewer than two opponents were within 5 m of the ball',
  },
  line: {
    phase: 'defensive',
    offset: -lineDrop,
    risk: 'an opponent had broken through or could run beyond our line',
    clear: 'we saw no open run or break beyond our line',
  },
}

type Reading = { tick: number, risk: boolean }

// Keep one coach per team across halves and recording chunks. A fresh coach
// can reconstruct its plan and memory by replaying the same one-second views.
export function makeCoach(initial: Plan) {
  const plan = structuredClone(initial)
  const baseline = { support: plan.support, line: plan.line }
  const recent: Record<keyof typeof responses, Reading[]> = { support: [], line: [] }
  let nextSample = 0, cooldownUntil = 0

  function observe({ tick, possession, progress, pressure, behind }: CoachView): Adjustment | undefined {
    if (!Number.isSafeInteger(tick) || tick < 0) throw new RangeError('Expected a nonnegative match tick')
    if (tick < nextSample) return
    nextSample = tick + TICK_HZ
    // Compare build-ups or opposition attacks in our half. One marker is
    // ordinary, two can close exits. When they have the ball, pressure counts
    // their own players, so use the observed threats to our line instead.
    if (possession === 'loose' || progress >= 0) return
    const key = possession === 'us' ? 'support' : 'line'
    const risk = key === 'support' ? pressure >= 2 : behind > 0
    const readings = recent[key]
    // Require four agreeing samples out of at most six, including this one.
    // A single sighting or a split vote is weak evidence. Forget play after
    // half a minute so isolated sightings across long gaps cannot accumulate.
    while (readings.length && readings[0].tick <= tick - 30 * TICK_HZ) readings.shift()
    readings.push({ tick, risk })
    if (readings.length > 6) readings.shift()
    if (tick < cooldownUntil) return
    const count = readings.filter(r => r.risk === risk).length
    if (count < 4) return
    const response = responses[key]
    const before = plan[key], after = risk ? baseline[key] + response.offset : baseline[key]
    if (before === after) return
    plan[key] = after
    // Give the team a minute to respond before changing either instruction.
    cooldownUntil = tick + 60 * TICK_HZ
    const evidence = `In ${count} of ${readings.length} ${response.phase} samples in our half, ` +
      `${risk ? response.risk : response.clear}.`
    return { tick, key, before, after, evidence, cooldownUntil }
  }

  return { plan, observe }
}
