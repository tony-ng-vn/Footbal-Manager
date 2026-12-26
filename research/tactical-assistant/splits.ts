export const splits = {
  train: { start: 1100010000, count: 64 },
  familiar: { start: 1160010000, count: 16 },
  changed: { start: 1160020000, count: 16 }
}
export type Split = keyof typeof splits
export function seeds(group: Split) {
  const { start, count } = splits[group]
  return Array.from({ length: count }, (_, i) => start + i)
}
