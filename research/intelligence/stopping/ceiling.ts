type Trial = { x: number[][], y: number[] }

// Hindsight bounds for equally weighted runs from one identical opening.
// Each recursive group shares its entire sighting history. Either everyone
// starts now, or everyone waits and may split on the next exact observation.
export function ceiling(rows: Trial[]) {
  const slots = rows[0].y.length
  const go = (group: Trial[], i: number) => group.reduce((n, row) => n + row.y[i], 0)

  function best(group: Trial[], i: number): number {
    const now = go(group, i)
    if (i === slots - 1) return now
    const branches = new Map<string, Trial[]>()
    for (const row of group) {
      const key = JSON.stringify(row.x[i + 1])
      const branch = branches.get(key)
      if (branch) branch.push(row)
      else branches.set(key, [row])
    }
    let wait = 0
    for (const branch of branches.values()) wait += best(branch, i + 1)
    return Math.max(now, wait)
  }

  return {
    opening: Math.max(...rows[0].y.map((_, i) => go(rows, i))),
    observable: best(rows, 0),
    omniscient: rows.filter(row => row.y.includes(1)).length,
  }
}
