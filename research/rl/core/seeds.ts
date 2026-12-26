import registry from './seeds.json' with { type: 'json' }

const { bases, splits, reservations } = registry
export type Experiment = keyof typeof bases
export type Split = keyof typeof splits
export const experiments = (Object.keys(bases) as Experiment[]).filter(e => e !== 'showcase')

export function range(experiment: Experiment, split: Split): [number, number] {
  if (!Object.hasOwn(bases, experiment)) throw new RangeError('Unknown experiment ' + experiment)
  if (!Object.hasOwn(splits, split)) throw new RangeError('Unknown split ' + split)
  const [lo, hi] = splits[split]
  return [bases[experiment] + lo, bases[experiment] + hi]
}

// `count` consecutive seeds starting `offset` into the split.
export function seeds(experiment: Experiment, split: Split, count: number, offset = 0): number[] {
  const [lo, hi] = range(experiment, split)
  if (!Number.isSafeInteger(count) || !Number.isSafeInteger(offset) || count < 1 || offset < 0 || lo + offset + count - 1 > hi)
    throw new RangeError(`${count} seeds at offset ${offset} do not fit ${experiment} ${split}`)
  return Array.from({ length: count }, (_, i) => lo + offset + i)
}

export function seedRecord(list: readonly number[]) {
  if (!list.length || new Set(list).size !== list.length) throw new RangeError('Supply distinct seeds')
  let first = Infinity, last = -Infinity
  for (const seed of list) {
    if (!Number.isSafeInteger(seed) || seed < 0 || seed > 0xffffffff) throw new RangeError('Supply unsigned 32-bit seeds')
    first = Math.min(first, seed)
    last = Math.max(last, seed)
  }
  const studies = []
  for (const [study, { parent, ...ranges }] of Object.entries(reservations)) {
    if (Object.values(ranges).flat().some(([lo, hi]) => lo <= last && hi >= first &&
      list.some(seed => seed >= lo && seed <= hi))) studies.push(study)
  }
  return { first, last, count: list.length, ordered: list.slice(), reservations: studies }
}

export function owner(seed: number): { experiment: Experiment, split: Split } | undefined {
  for (const experiment of [...experiments, 'showcase'] as Experiment[]) {
    for (const split of Object.keys(splits) as Split[]) {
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
