import { rng } from '../../../src/random.ts'

// Seeded noise for exploration. It never touches the match seed or the
// simulation, so evaluation with exploration off is unchanged by it.
export type Rng = {
  next(): number // uniform in [0, 1)
  normal(): number // standard normal
  fork(...tags: (number | string)[]): Rng
}

function mix(h: number, k: number) {
  h ^= Math.imul(k | 0, 0x9e3779b1)
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

function hash(tags: readonly (number | string)[]) {
  let h = 0x811c9dc5
  for (const tag of tags) {
    if (typeof tag === 'number') {
      if (!Number.isFinite(tag)) throw new RangeError('Expected a finite seed')
      h = mix(mix(h, tag >>> 0), Math.floor(tag / 0x100000000))
    } else {
      for (let i = 0; i < tag.length; i++) h = mix(h, tag.charCodeAt(i))
      h = mix(h, tag.length + 0x51ed)
    }
  }
  return h
}

export function makeRng(...tags: (number | string)[]): Rng {
  const seed = hash(tags)
  const next = rng(seed)
  return {
    next,
    normal() {
      // Two uniforms per draw keep the stream position easy to reason about.
      const u = 1 - next(), v = next()
      return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
    },
    fork: (...more) => makeRng(seed, ...more),
  }
}
