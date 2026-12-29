import type { Direction, Physical, Team } from '../small-match/model.ts'
import { possession, intensity, type Plan } from './coaching.ts'
import type { Ability } from './decisions.ts'
import { regulation, type Ground } from './formation.ts'

export type Side = {
  name: string, short: string, starter: number, plan: Plan
  roster: (Ability & { number: number, name: string, physical?: Partial<Physical> })[]
}
export type Fixture = {
  seed: number, pitch: Ground, halfSeconds: number, offside: boolean, opening: Team, homeDirection: Direction, teams: [Side, Side]
}

// Peripheral offsets the view cosine. Lead scales the projected run time.
function side(seed: number, name: string, short: string, template: Plan, profiles: [number, number][]): Side {
  const plan = structuredClone(template)
  // Rotate the three synthetic shooting profiles across reference fixtures.
  // Custom squads supply the player's own limit directly on the roster.
  const shots = [16, 19, 21]
  const roster = plan.roles.map(({ number, name, duty }, i) => {
    const player = { number, name, peripheral: profiles[i][0], lead: profiles[i][1] }
    if (duty === 'keeper') return player
    const shotSpeed = shots[((seed + number) % shots.length + shots.length) % shots.length]
    return { ...player, physical: { shotSpeed } }
  })
  return { name, short, plan, roster, starter: 9 }
}

export function reference(seed = 20261220): Fixture {
  return { seed, pitch: regulation, offside: true, halfSeconds: 45 * 60, opening: seed & 1 ? 1 : 0, homeDirection: 1, teams: [
    side(seed, 'Manchester City', 'MCI', possession, [
      [-.08,1], [.02,.95], [-.02,1], [-.1,1.04], [.04,.94], [-.12,1.11],
      [.04,1.14], [-.06,1.15], [.07,.92], [-.09,1.13], [.01,1.06],
    ]),
    side(seed, 'Liverpool', 'LIV', intensity, [
      [-.07,1], [-.1,1.15], [-.05,1.12], [.02,.95], [-.06,1.04], [-.11,1.01],
      [.05,1.17], [.03,1.1], [-.07,1.04], [-.04,1.07], [.04,1.14],
    ]),
  ] }
}
