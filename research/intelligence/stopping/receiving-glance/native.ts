import type { Belief, Team } from '../../../../src/small-match/model.ts'
import { file, type Fixture, type Squad } from '../release-time/fixtures.ts'
import type { Chooser } from './visibility.ts'

// Resolve the two archived source trees independently. Only the newer
// controller runs in the second tree. Both probes are read-only siblings.
const newer = (name: string) => new URL('../../../../../glance/src/eleven/' + name + '.ts', import.meta.url).href
export const { squadBrain: glance }: { squadBrain: Squad } = await import(newer('decisions'))
export const { chooseKick }: { chooseKick: Chooser } = await import(file('small-match/option-probe'))
const { attacks }: { attacks(team: Team, home: number): number } = await import(file('small-match/rules/boundary'))
const { checkShoulder }: {
  checkShoulder(view: Belief, sign: number, pitch: object): number | undefined
} = await import(newer('shoulder-probe'))

export function target(view: Belief, config: Pick<Fixture, 'pitch' | 'homeDirection'>) {
  return checkShoulder(view, attacks(view.self.team, config.homeDirection), config.pitch)
}
