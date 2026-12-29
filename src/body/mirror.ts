export function oppositeBones(bones: string[]) {
  return bones.map(name => bones.indexOf(name.replace(/^Left|^Right/, s => s === 'Left' ? 'Right' : 'Left')))
}

// Reflection across X swaps sides and negates Y and Z in XYZW order.
// It commutes with time differences, so work directly on the packed channels.
export function mirrorChannels(bones: string[], left: number[], right: number[], direction: -1 | 1) {
  const frames = right.length / (4 * bones.length)
  if (!Number.isInteger(frames) || frames <= 0 || left.length !== right.length)
    throw new Error('Incomplete footballer pair')
  for (const [bone, other] of oppositeBones(bones).entries()) {
    if (other < 0) throw new Error('Missing opposite bone')
    for (let c = 0; c < 4; c++) {
      const sign = c === 1 || c === 2 ? -direction : direction
      const start = (4 * bone + c) * frames, source = (4 * other + c) * frames
      for (let i = 0; i < frames; i++) {
        if (!Number.isSafeInteger(left[start + i]) || !Number.isSafeInteger(right[source + i]))
          throw new Error('Invalid footballer rotation')
        left[start + i] += sign * right[source + i]
      }
    }
  }
}
