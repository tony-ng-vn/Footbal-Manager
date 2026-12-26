// Keep the endpoints and both extremes of each horizontal bucket in time order.
// Only the drawing is reduced. A selection can still land on any original row.
export function trainingCurve(length: number, width: number, value: (index: number) => number) {
  const stride = length <= 2 * width ? 1 : Math.ceil(length / width)
  const indices: number[] = []
  let min = Infinity, max = -Infinity
  for (let start = 0; start < length; start += stride) {
    const end = Math.min(length, start + stride)
    let low = start, high = start
    let lo = value(start), hi = lo
    for (let i = start + 1; i < end; i++) {
      const v = value(i)
      if (v < lo) { lo = v; low = i }
      if (v > hi) { hi = v; high = i }
    }
    min = Math.min(min, lo)
    max = Math.max(max, hi)
    indices.push(Math.min(low, high))
    if (low !== high) indices.push(Math.max(low, high))
  }
  if (length && indices[0] !== 0) indices.unshift(0)
  if (length && indices.at(-1) !== length - 1) indices.push(length - 1)
  function points(selected: number) {
    if (stride === 1) return indices
    const pos = indices.findIndex(i => i >= selected)
    return indices[pos] === selected ? indices : indices.toSpliced(pos, 0, selected)
  }
  return { min, max, points }
}

export function bestEpoch(rows: readonly { reception: number, bce: number }[], first: number) {
  let best = first, tied = false
  for (let i = first + 1; i < rows.length; i++) {
    if (rows[i].reception > rows[best].reception) {
      best = i
      tied = false
    } else if (rows[i].reception === rows[best].reception) {
      tied = true
      if (rows[i].bce < rows[best].bce) best = i
    }
  }
  return { best, tied }
}
