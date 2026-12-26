import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

export const revision = 'bfdffc11820ced27283b9441e97b5d12d69c3774'

// Restore the pre-calibration experiment without depending on the working tree.
// Never patch the live controller. The imports below are static within the engine.
export async function loadEngine() {
  const cwd = mkdtempSync(join(tmpdir(), 'football-decisions-'))
  try {
    const input = execFileSync('git', ['archive', revision, 'src', 'package.json'],
      { cwd: new URL('../../../', import.meta.url), maxBuffer: 8 * 1024 * 1024 })
    execFileSync('tar', ['-xf', '-'], { cwd, input })
    execFileSync('git', ['apply', '--unidiff-zero', '-'], {
      cwd, input: readFileSync(new URL('motor.patch', import.meta.url))
    })
    const file = join(cwd, 'src/small-match/player.ts')
    writeFileSync(file, instrument(readFileSync(file, 'utf8')))
    // A mixed observation can be older on one side of the race. Project
    // both sides to the same release time. Ordinary calls keep one delay.
    const race = join(cwd, 'src/small-match/perception/pass-path.ts')
    const path = readFileSync(race, 'utf8')
    const anchor = 'delay = 0) {\n  const runner = atRelease(receiver, delay)'
    assert.equal(path.split(anchor).length, 2)
    writeFileSync(race, path.replace('function atRelease(', 'export function atRelease(').replace(anchor,
      'delay = 0, receiverDelay = delay) {\n  const runner = atRelease(receiver, receiverDelay)'))
    const engine = join(cwd, 'src/small-match/engine.ts')
    const source = readFileSync(engine, 'utf8')
    const marker = 'const intents = players.map'
    assert.equal(source.split(marker).length, 2)
    writeFileSync(engine, source.replace(marker, 'globalThis.passProbe?.before(tick, events)\n    ' + marker))
    const { match, reference } = await import(pathToFileURL(join(cwd, 'src/eleven/match.ts')))
    const { TICK_HZ } = await import(pathToFileURL(join(cwd, 'src/types.ts')))
    const { passPath, atRelease } = await import(pathToFileURL(race))
    return { match, reference, hz: TICK_HZ, passPath, atRelease }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}

// Fail closed if an insertion point in the pinned version changes. Only the
// winner of a full ranking can be substituted. Let the normal controller
// decide whether to preserve the existing deadline or start a new one.
function instrument(source) {
  function replace(anchor, text) {
    assert.equal(source.split(anchor).length, 2, anchor)
    source = source.replace(anchor, text)
  }
  replace('held?: Kick }): Kick {', 'held?: Kick }, context?: unknown): Kick {')
  replace('const runs = readRuns?.(belief)', `
      const prior = commitment && { ...commitment }
      const runs = readRuns?.(belief)`)
  // Observe the same motor rollout and the exact branch that discarded the plan.
  replace('estimate?: PhysicalBall) {', 'estimate?: PhysicalBall, path?: unknown[]) {')
  replace('const command = approach(runner', `path?.push(structuredClone({ runner, seen, state, boot: start[0] }))
    const command = approach(runner`)
  replace('const forecast = timed ? forecastRelease(self, ball, kick, options, boot, estimate) : undefined',
    `const probe = globalThis.passProbe
    const trace = probe?.start(belief, receiver)
    const forecast = timed ? forecastRelease(self, ball, kick, options, boot, estimate, trace) : undefined
    if (probe && receiver) probe.observe({ belief, receiver, rivals, field, boot, ball, estimate,
      kick, forecast, options, recheck, forecastRelease, passPath })`)
  replace('if (tick >= commitment.end || distance(ball, expected) > .7) commitment = undefined',
    `if (tick >= commitment.end || distance(ball, expected) > .7) {
          globalThis.passProbe?.reset(belief, { expired: tick >= commitment.end, error: distance(ball, expected) })
          commitment = undefined
        }`)
  replace('if (pressure) {\n          commitment = undefined',
    'if (pressure) {\n          globalThis.passProbe?.reset(belief, { pressure: true })\n          commitment = undefined')
  const crossing = 'route.risk < .5 && revised.route.risk >= .5'
  replace(crossing, crossing + ' && !globalThis.passProbe?.skip?.(belief, route, revised.route)')
  replace('const best = chooseKick(belief, ball, options, boot, memory.sensor.samples, runs)',
    `globalThis.passProbe?.reset(belief, { offside, shifted, priorRisk: route.risk, risk: revised.route?.risk })
            const best = chooseKick(belief, ball, options, boot, memory.sensor.samples, runs)`)
  const rank = 'chooseKick(belief, ball, options, boot, memory.sensor.samples, runs'
  for (const start of ['const best = ', 'const kick = replacement ?? ']) {
    replace(start + rank + ')', start + rank + ', undefined, { prior, active: commitment })')
  }
  replace('let value = -Infinity', 'const candidates = [], routes = []\n  let value = -Infinity')
  // Additional diagnostics travel separately so the original C1 menu digest
  // and the controller's candidate objects are unaffected.
  for (const [condition, reason] of [
    ["receiver && forecast?.status === 'infeasible'", 'infeasible'],
    ['receiver && release && !path', 'out']
  ]) {
    replace('if (' + condition + ') return', `if (${condition}) {
      routes.push({ id: receiver.id, status: '${reason}' })
      return
    }`)
  }
  replace('const benefit = options.value?.(belief, kick, {', `if (receiver) {
      routes.push({ id: receiver.id, status: forecast?.reason ?? forecast?.status,
        delay: release?.delay, meeting: path?.end, flight: path?.seconds })
    }
    const benefit = options.value?.(belief, kick, {`)
  replace('if (utility > value)', `candidates.push({ kick, utility, status: forecast?.status, reason: forecast?.reason })
    if (utility > value)`)
  const fallback = '// No recent outlet and no angle to shoot.'
  replace(fallback, `if (!restart && !recheck && best) {
    const win = candidates.findIndex(c => c.kick === best)
    const pick = globalThis.recordDecision({ belief, boot, samples, candidates, win, direction,
      field, peripheral: options.peripheral, lead: options.lead, role: options.pilotRole,
      direct: options.pilotPlan.direct, ...context }, { routes, pressure })
    if (pick !== undefined) best = candidates[pick].kick
  }
  ` + fallback)
  replace('memory.commitment = commitment', `memory.commitment = commitment
      globalThis.recordPlan(belief, commitment)`)
  return source
}
