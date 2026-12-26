export const splits = {
  train: { start: 1100010000, count: 64 },
  familiar: { start: 1160010000, count: 16 },
  changed: { start: 1160020000, count: 16 }
}
export type Split = keyof typeof splits
export function seeds(group: Split, part: 'initial' | 'extra' | 'all' = 'initial') {
  const { start, count } = splits[group]
  const extra = group === 'train' ? 128 : 48
  const first = part === 'extra' ? count : 0
  const end = part === 'initial' ? count : count + extra
  return Array.from({ length: end - first }, (_, i) => start + first + i)
}
