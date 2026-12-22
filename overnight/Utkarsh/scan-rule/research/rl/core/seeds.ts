// One table of seed ownership for every RL experiment. Seeds are unsigned
// 32-bit match openings. See PROTOCOL.md before using a range.
export const experiments = [
  '00-smoke', '01-coach-plan-es', '02-pass-choice-value', '03-release-timing-ppo', '04-press-or-cover',
  '05-offball-mappo', '06-learned-gaze', '07-finishing-vs-keeper', '08-selfplay-league',
] as const
export type Experiment = typeof experiments[number] | 'showcase'
export type Split = 'train' | 'selection' | 'validation' | 'final' | 'demo'

const block = 100_000_000
const offsets: Record<Split, [number, number]> = {
  train: [0, 49_999_999],
  selection: [50_000_000, 59_999_999],
  validation: [60_000_000, 69_999_999],
  final: [70_000_000, 79_999_999], // score once, after the policy is frozen
  demo: [80_000_000, 89_999_999], // clips may be inspected freely
}

function base(experiment: Experiment) {
  if (experiment === 'showcase') return 1_000_000_000
  const k = experiments.indexOf(experiment)
  if (k < 0) throw new RangeError('Unknown experiment ' + experiment)
  return k === 0 ? 900_000_000 : k * block
}

export function range(experiment: Experiment, split: Split): [number, number] {
  const [lo, hi] = offsets[split]
  return [base(experiment) + lo, base(experiment) + hi]
}

// `count` consecutive seeds starting `offset` into the split.
export function seeds(experiment: Experiment, split: Split, count: number, offset = 0): number[] {
  const [lo, hi] = range(experiment, split)
  if (!Number.isSafeInteger(count) || !Number.isSafeInteger(offset) || count < 1 || offset < 0 || lo + offset + count - 1 > hi)
    throw new RangeError(`${count} seeds at offset ${offset} do not fit ${experiment} ${split}`)
  return Array.from({ length: count }, (_, i) => lo + offset + i)
}

export function owner(seed: number): { experiment: Experiment, split: Split } | undefined {
  for (const experiment of [...experiments, 'showcase'] as Experiment[]) {
    for (const split of Object.keys(offsets) as Split[]) {
      const [lo, hi] = range(experiment, split)
      if (seed >= lo && seed <= hi) return { experiment, split }
    }
  }
}

export function assertOwned(list: readonly number[], experiment: Experiment, split: Split) {
  const [lo, hi] = range(experiment, split)
  const bad = list.find(s => !Number.isSafeInteger(s) || s < lo || s > hi)
  if (bad !== undefined) throw new RangeError(`Seed ${bad} is outside ${experiment} ${split} (${lo}..${hi})`)
}
