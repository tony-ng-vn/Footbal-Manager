// Count observable prefixes only. Response identities come from the
// practice design. A deployed reader receives one measured bin at a time.
export type Counts = Record<string,number[]>

export function fitHistory(data:{rows:{evidence:number[]}[]}[]) {
  const counts:Counts = {}
  for (const {rows} of data) {
    rows.forEach(({evidence},r) => {
      for (let i=1; i<=evidence.length; i++) {
        const key = evidence.slice(0,i).join(',')
        const weights = counts[key] ??= rows.map(() => 1)
        weights[r]++
      }
    })
  }
  return counts
}

export function rememberBins(counts:Counts) {
  const prefix:number[] = []
  let belief:number[] | undefined
  return (bin:number) => {
    prefix.push(bin)
    return belief = counts[prefix.join(',')] ?? belief
  }
}
