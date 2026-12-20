import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { compare } from '../../stopping/paired.ts'
import { collect, odd, offGrid, panels, policies, series, type Plays, type Role, type Study, type Trial } from './replay.ts'

type Metric = 'received' | 'denied' | 'clean' | 'intercepted' | 'retained' | 'loose'
const byName = <T>(names: string[], value: (name: string) => T): Record<string, T> =>
  Object.fromEntries(names.map(name => [name, value(name)]))
const count = (rows: Trial[], key: Metric) => rows.filter(t => t[key]).length
const column = (plays: Plays, role: Role, name: string, rival: string) =>
  role === 'attacker' ? plays[name][rival] : plays[rival][name]

export function contrast(plays: Plays, role: Role, name: string, base: string, rivals: string[], key: Metric) {
  function values(policy: string) {
    const columns = rivals.map(r => column(plays, role, policy, r))
    const size = columns[0].length
    assert.ok(size > 1 && columns.every(c => c.length === size))
    const hits: boolean[] = []
    // Adjacent entries must be copies of the same opening for paired.ts.
    for (let i = 0; i < size; i++) for (const c of columns) hits.push(c[i][key])
    return hits
  }
  const a = values(name), b = values(base)
  assert.equal(a.length, b.length)
  const { wins, losses, delta, ci95 } = compare(a, b, rivals.length)
  return { wins, losses, delta, ci95 }
}

type Difference = ReturnType<typeof contrast>
export const practical = (d: Difference) => d.delta > .01 && d.ci95 !== null && d.ci95[0] > 0

function outcomes(plays: Plays, role: Role, name: string, base: string, rivals: string[]) {
  const change = (key: Metric) => contrast(plays, role, name, base, rivals, key)
  return { received: change('received'), clean: change('clean'), intercepted: change('intercepted'),
    retained: change('retained'), loose: change('loose') }
}

function frequencies(ticks: number[]) {
  const counts: Record<number, number> = {}
  for (const t of ticks) counts[t] = (counts[t] ?? 0) + 1
  return counts
}

function rounds(plays: Plays, method: string, role: Role) {
  const attack = role === 'attacker'
  const metric = attack ? 'received' : 'denied'
  const trainer = attack ? 'D12' : 'A0'
  const stages = ['fixed', ...[1, 2, 3, 4].map(i => method + i)]
  const actions = stages.map(name => column(plays, role, name, trainer).map(t => attack ? t.wait : t.run))
  const changes = actions.slice(1).map((ticks, i) => {
    const changed = (earlier: number) => ticks.filter((tick, j) => tick !== actions[earlier][j]).length
    return { previous: changed(i), twoBack: i ? changed(i - 1) : null }
  })

  // Only an ability already practised at the earlier stage can be forgotten.
  // A updates before D. History D also practised against fixed A in round one.
  const practiced = [trainer]
  let worst: { from: string, to: string, against: string, change: Difference } | null = null
  for (let i = 0; i < 4; i++) {
    if (i === 1 && !attack && method === 'history') practiced.push('fixed')
    if (i) practiced.push(stages[attack ? i - 1 : i])
    for (let j = i + 1; j <= 4; j++) {
      for (const rival of practiced) {
        const change = contrast(plays, role, stages[j], stages[i], [rival], metric)
        if (change.delta < (worst?.change.delta ?? 0)) {
          worst = { from: stages[i], to: stages[j], against: rival, change }
        }
      }
    }
  }
  return { changes, finalVsFixed: contrast(plays, role, stages[4], 'fixed', [trainer], metric), worst }
}

function primary(plays: Plays) {
  const profiles = byName(policies, name => ({
    waits: frequencies(plays[name].D0.map(t => t.wait)), runs: frequencies(plays.A0[name].map(t => t.run)),
    vsD12: contrast(plays, 'attacker', name, 'A0', ['D12'], 'received'),
    vsD0: contrast(plays, 'attacker', name, 'A0', ['D0'], 'received'),
    denialVsA0: contrast(plays, 'defender', name, 'D0', ['A0'], 'denied'),
    controlVsA0: contrast(plays, 'defender', name, 'D0', ['A0'], 'intercepted'),
  }))
  const fixed = profiles.fixed
  return {
    practical: { attackD12: practical(fixed.vsD12), attackD0: practical(fixed.vsD0), defenseA0: practical(fixed.denialVsA0) },
    fixedVsImmediate: {
      D12: outcomes(plays, 'attacker', 'fixed', 'A0', ['D12']),
      D0: outcomes(plays, 'attacker', 'fixed', 'A0', ['D0']),
      A0: outcomes(plays, 'defender', 'fixed', 'D0', ['A0']),
    },
    profiles, rounds: byName(Object.keys(series), method => ({
      attacker: rounds(plays, method, 'attacker'), defender: rounds(plays, method, 'defender'),
    })),
  }
}

function transfer(plays: Plays) {
  function panel(name: string, role: Role, key: Metric) {
    const attack = role === 'attacker'
    const rivals = attack ? offGrid : odd
    const diff = (group: string[]) => contrast(plays, role, name, attack ? 'A0' : 'D0', group, key)
    const individual = byName(rivals, r => diff([r]))
    const weakest = rivals.filter(r => individual[r].delta === Math.min(...rivals.map(t => individual[t].delta)))
    return { panel: diff(rivals), weakest, individual, live002: attack ? undefined : diff(['live002']) }
  }
  const profiles = byName(policies, name => ({
    reception: panel(name, 'attacker', 'received'),
    denial: panel(name, 'defender', 'denied'),
    control: panel(name, 'defender', 'intercepted'),
  }))
  return { profiles }
}

function reward(plays: Plays) {
  const { signed, denial } = plays.A0
  const changed = signed.filter((t, i) => t.run !== denial[i].run)
  function controls(winner: Trial[], other: Trial[]) {
    const indexes = winner.flatMap((t, i) => t.intercepted && !other[i].intercepted ? [i] : [])
    return { total: indexes.length, direct: indexes.filter(i => winner[i].direct).length,
      otherReceived: indexes.filter(i => other[i].received).length,
      otherRetainedWithoutReception: indexes.filter(i => other[i].retained && !other[i].received).length,
      otherLoose: indexes.filter(i => other[i].loose).length }
  }
  const effects = (base: string, rivals: string[]) => outcomes(plays, 'defender', 'signed', base, rivals)
  const signedVsDenial = byName(Object.keys(plays), a => effects('denial', [a]))
  return {
    practicalControlVsA0: practical(signedVsDenial.A0.intercepted),
    runs: { signed: frequencies(signed.map(t => t.run)), denial: frequencies(denial.map(t => t.run)),
      changed: changed.length, changedTo: frequencies(changed.map(t => t.run)) },
    againstA0: { gained: controls(signed, denial), lost: controls(denial, signed) },
    signedVsDenial, oddPanel: effects('denial', odd),
    signedVsD0: byName(Object.keys(plays), a => effects('D0', [a])),
  }
}

export function report(study: Study, data: ReturnType<typeof collect>) {
  const { first, openings, plays, replays } = data
  const scores = byName(Object.keys(plays), a => byName(Object.keys(plays[a]), d => {
    const rows = plays[a][d]
    assert.equal(rows.length, openings)
    const received = count(rows, 'received'), clean = count(rows, 'clean'), intercepted = count(rows, 'intercepted')
    const retained = count(rows, 'retained'), loose = count(rows, 'loose')
    assert.equal(retained + intercepted + loose, openings)
    assert.ok(clean <= received && received <= retained)
    return { received, clean, intercepted, retained, loose, failed: rows.filter(t => t.kickTime === null).length }
  }))
  const analysis = { primary, transfer, reward }[study](plays)
  return { first, openings, pairs: panels[study].pairs.length, replays, analysis, scores }
}

if (import.meta.main) {
  const save = process.argv.includes('--save')
  for (const study of ['primary', 'transfer', 'reward'] as const) {
    const start = performance.now()
    const { first, openings } = panels[study]
    const result = report(study, collect(study, first, openings))
    const path = new URL(study + '.json', import.meta.url)
    const bytes = JSON.stringify(result) + '\n'
    if (save) writeFileSync(path, bytes)
    else assert.ok(bytes === readFileSync(path, 'utf8'), study + ' differs from the saved report')
    console.log(save ? 'Saved' : 'Verified', study, { openings, pairs: result.pairs, replays: result.replays,
      seconds: (performance.now() - start) / 1000, maxRSSKiB: process.resourceUsage().maxRSS })
  }
}
