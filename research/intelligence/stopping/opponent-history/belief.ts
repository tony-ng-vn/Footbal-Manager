export type Counts = { positive: number, available: number }

// Practiced runs are ordered 0, 200, 400, 600 and 800 ms. The first two are fast.
function familyMeans(values: number[]): [number, number] {
  if (!Array.isArray(values) || values.length !== 5) throw new RangeError('Expected five practiced responses')
  for (const value of values) {
    if (!Number.isFinite(value)) throw new RangeError('Expected finite response values')
  }
  return [(values[0] + values[1]) / 2, (values[2] + values[3] + values[4]) / 3]
}

export function likelihood(rows: Counts[]): [number, number] {
  return familyMeans(rows.map(({ positive, available }) => {
    if (!Number.isSafeInteger(positive) || !Number.isSafeInteger(available) || positive < 0 || positive > available) {
      throw new RangeError('Expected valid counts for each practiced response')
    }
    return (positive + 1) / (available + 2)
  }))
}

function probability(p: number) {
  return Number.isFinite(p) && p >= 0 && p <= 1
}

export function belief(evidence: (boolean | null)[], likelihood: [number, number]): number {
  const [fast, other] = likelihood
  if (likelihood.length !== 2 || !probability(fast) || !probability(other)) {
    throw new RangeError('Expected a positive signal probability for each family')
  }
  // Start with equal prior weights on the two tendencies. A missing observation
  // occupies its round but contributes no likelihood to either tendency.
  const positiveHigh = .8 * fast + .2 * other
  const positiveLow = .2 * fast + .8 * other
  let high = 1, low = 1
  for (const bit of evidence.slice(-4)) {
    if (bit === null) continue
    if (typeof bit !== 'boolean') throw new TypeError('Expected a boolean signal or null')
    high *= bit ? positiveHigh : 1 - positiveHigh
    low *= bit ? positiveLow : 1 - positiveLow
  }
  if (high + low === 0) throw new RangeError('Neither tendency could have produced these signals')
  return (.8 * high + .2 * low) / (high + low)
}

export function plan(values: number[][], fast: number): number {
  if (values.length !== 11 || !probability(fast)) throw new RangeError('Expected eleven starts and a fast probability')
  let best = -Infinity, slot = 0
  for (const [i, row] of values.entries()) {
    const [early, other] = familyMeans(row)
    const score = fast * early + (1 - fast) * other
    if (score > best) {
      best = score
      slot = i
    }
  }
  return slot
}
