import type { probe } from './probe.ts'

export type Contrast = ReturnType<typeof probe> & {
  seed: number, press: number, team: number, player: string, tick: number, ms: number
}

function counts(rows: Contrast[], key: 'gained' | 'lost') {
  const options = rows.flatMap(r => r[key])
  const byUpdate = Object.fromEntries(['teammate', 'defender', 'both', 'either'].map(update => {
    const selected = options.filter(o => o.update === update)
    const at = (position: string) => selected.filter(o => o.position === position).length
    return [update, { count: selected.length, eligible: at('eligible'), close: at('close'), beyond: at('beyond') }]
  }))
  const fresh = (sighting: string) => options.filter(o => o.sighting === sighting).length
  const involvingLine = (r: Contrast) => r[key].filter(o => o.update !== 'teammate')
  return {
    count: options.length, situations: rows.filter(r => r[key].length).length, byUpdate,
    sighting: { exclusive: fresh('exclusive'), both: fresh('both'), memory: fresh('memory') },
    noParentLine: rows.filter(r => r.line.parent === null).flatMap(involvingLine).length,
    noGlanceLine: rows.filter(r => r.line.glance === null).flatMap(involvingLine).length,
  }
}

export function summarize(rows: Contrast[], seeds: number[]) {
  return [.64, .86].flatMap(press => [50, 250].map(ms => {
    const sample = rows.filter(r => r.press === press && r.ms === ms)
    const openings = seeds.map(seed => {
      const group = sample.filter(r => r.seed === seed)
      const gained = group.flatMap(r => r.gained), lost = group.flatMap(r => r.lost)
      return {
        seed, situations: group.length, gained: gained.length, lost: lost.length,
        defenderOnly: gained.filter(o => o.update === 'defender').length,
        bothRequired: gained.filter(o => o.update === 'both').length,
        eligibleGained: gained.filter(o => o.position === 'eligible').length,
        eligibleLost: lost.filter(o => o.position === 'eligible').length,
      }
    })
    return { press, ms, situations: sample.length,
      changed: sample.filter(r => r.gained.length || r.lost.length).length,
      offset: sample.flatMap(r => r.offset).length,
      gained: counts(sample, 'gained'), lost: counts(sample, 'lost'), openings }
  }))
}
