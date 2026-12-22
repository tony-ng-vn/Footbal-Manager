// Named 11v11 plans and the default opponent panels. The game's two
// reference plans are imported unchanged. The low block is research-only,
// fictional and held out: do not tune against it.
import { intensity, possession, type Plan, type Role } from '../../../src/eleven/coaching.ts'
import { reference } from '../../../src/eleven/match.ts'
import type { TeamSpec } from './spec.ts'

type Anchor = [number, number]
const role = (number: number, name: string, duty: Role['duty'], home: Anchor, attack: Anchor, defend: Anchor): Role =>
  ({ number, name, duty, home, attack, defend })

// Two compact banks of four behind two forwards. A deep line, little
// pressing and direct exits. Kickoff anchors match the reference shapes.
export const lowBlock: Plan = {
  width: .92, line: -4, press: .3, direct: .8, support: 0,
  roles: [
    role(1, 'Bram Oake', 'keeper', [-.91, 0], [-.73, 0], [-.93, 0]),
    role(2, 'Tomas Rhee', 'back', [-.47, .64], [-.25, .55], [-.6, .5]),
    role(3, 'Odin Marsh', 'back', [-.47, -.64], [-.25, -.55], [-.6, -.5]),
    role(4, 'Kato Brandt', 'back', [-.53, .21], [-.3, .2], [-.66, .17]),
    role(5, 'Ilan Voss', 'back', [-.53, -.21], [-.3, -.2], [-.66, -.17]),
    role(6, 'Pau Ferro', 'pivot', [-.35, 0], [-.1, 0], [-.47, 0]),
    role(7, 'Enzo Hale', 'wing', [-.12, .7], [.3, .75], [-.36, .52]),
    role(8, 'Milo Stern', 'eight', [-.24, .3], [.12, .3], [-.42, .24]),
    role(9, 'Dario Finch', 'nine', [-.18, 0], [.55, 0], [-.08, 0]),
    role(10, 'Soren Pike', 'eight', [-.24, -.3], [.12, -.3], [-.42, -.24]),
    role(11, 'Nael Cruz', 'wing', [-.12, -.7], [.3, -.75], [-.36, -.52]),
  ],
}

const sample = reference(0)
const abilities = (i: number): [number, number][] => sample.teams[i].roster.map(p => [p.peripheral, p.lead])
const neutral: [number, number][] = Array.from({ length: 11 }, () => [0, 1])

export const plans: Record<string, { plan: Plan, abilities: [number, number][] }> = {
  possession: { plan: possession, abilities: abilities(0) },
  intensity: { plan: intensity, abilities: abilities(1) },
  lowBlock: { plan: lowBlock, abilities: neutral },
}

// Default panels. `familiar` may be used in training. `heldOut` is for
// validation and final scoring only.
export const panel3 = {
  baseline: { label: 'baseline' } as TeamSpec,
  familiar: [{ label: 'baseline' }] as TeamSpec[],
  heldOut: [
    { label: 'compact', profile: { range: 5.5, depth: .64 } },
    { label: 'stretched', profile: { range: 10, depth: .24 } },
    { label: 'intermediate', profile: { range: 8, depth: .5 } },
    { label: 'unfamiliar', profile: { range: 9, depth: .62 } },
    { label: 'track-ball', attention: 'trackBall' },
  ] as TeamSpec[],
}
export const panel11 = {
  possession: { label: 'possession', plan: 'possession' } as TeamSpec,
  intensity: { label: 'intensity', plan: 'intensity' } as TeamSpec,
  heldOut: [{ label: 'low-block', plan: 'lowBlock' }] as TeamSpec[],
}
