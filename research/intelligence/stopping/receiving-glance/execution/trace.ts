import assert from 'node:assert/strict'
import { TICK_HZ } from '../../../../../src/types.ts'
import type { Belief, Intent, Sight, Team } from '../../../../../src/small-match/model.ts'
import { players, file, type Fixture, type Sample, type Squad } from '../../release-time/fixtures.ts'
import { intentions } from '../../release-time/timing.ts'
import { chosen, type Choose, type Picked, type selection } from '../choice/rank.ts'
import { follow, limit, response, type Step } from '../outcome.ts'
import type { Decision } from '../pair.ts'
import { followKick, type Command } from './link.ts'

type Hooks = { squadBrain: Squad, chooseKick: Choose, selection: typeof selection }
type Target = { tick: number, player: string }
export type Reading = { view: Belief, entry?: Picked, choose: Choose }
const { copyIntent }: { copyIntent(plan: Intent): Intent } = await import(file('small-match/model'))

// Each observer uses the same controller, native player memory and
// selection map as its own archive. Neither observer controls the match.
async function hooks(root: URL): Promise<Hooks> {
  const { squadBrain } = await import(new URL('src/eleven/choice-probe.ts', root).href)
  const { chooseKick } = await import(new URL('src/small-match/option-probe.ts', root).href)
  const { selection } = await import(new URL('research/intelligence/stopping/receiving-glance/choice/rank.ts', root).href)
  return { squadBrain, chooseKick, selection }
}

const root = new URL('../../../../../', import.meta.url)
const policies = { parent: await hooks(root), glance: await hooks(new URL('../glance/', root)) }
export const span = (limit + follow) * TICK_HZ + 1

export function trace(config: Fixture, team: Team, { tick: start, player }: Target,
  policy: keyof typeof policies, observer?: Squad) {
  const { squadBrain, chooseKick, selection } = policies[policy]
  const decisions: Decision[] = []
  const decide = players(structuredClone(config), team, (view, plan) => decisions.push({ view, plan }), observer ?? squadBrain)()
  const identity = intentions<number>()
  const steps: Step[] = [], commands: Command[] = []
  const picks: { view: Belief, entry: Picked }[] = []
  let next = 0, closed = false

  function watch({ sample, inputs, actual }: { sample: Sample, inputs: Sight[], actual: Decision[] }): Reading | undefined {
    const { frame: { tick }, events } = sample
    if (tick > start + span) return
    assert.equal(tick, next++)
    const i = actual.findIndex(d => d.view.self.id === player)
    const { plan } = actual[i]
    if (tick > start) {
      const step = { tick, events, request: plan.action === 'pass' && plan.swing > 0 }
      steps.push(step)
      if (tick > start + limit * TICK_HZ || events.length && response(player, start, [step]).stop !== 'timeout')
        closed = true
    }
    if (closed) return
    const raw = decide(structuredClone(inputs[i]))
    assert.equal(decisions.length, 1)
    assert.deepEqual(decisions.pop(), actual[i])
    assert.deepEqual(copyIntent(raw), plan)
    // Aim identity belongs to the unmodified command. The frame and
    // observer copies lose it, even when the intended teammate is unchanged.
    const origin = identity(raw, tick) ?? null
    if (tick < start) return
    const { bootSwing: boot, recovering } = inputs[i]
    assert(typeof boot === 'number' && typeof recovering === 'boolean')
    commands.push({ tick, origin, action: raw.action, swing: raw.swing, boot, recovering })
    const entry = selection(raw)
    assert.equal(!!entry, origin === tick)
    if (entry) {
      assert.deepEqual(entry.kick.aim, raw.aim)
      picks.push({ entry, view: structuredClone(actual[i].view) })
    }
    return { view: actual[i].view, entry, choose: chooseKick }
  }

  function finish() {
    assert.equal(steps.length, span)
    const evidence = steps.filter(s => s.request || s.events.length)
    const outcome = response(player, start, steps)
    const selected = picks.map(({ entry, view }) => ({ tick: view.tick, ...chosen(chooseKick, entry, view) }))
    const arm = followKick(player, start, steps, commands, selected)
    const pass = arm.requests.find(c => c.action === 'pass')
    assert.equal(pass ? (pass.tick - start) / TICK_HZ : null, outcome.request)
    return { arm, observed: { ...outcome, evidence } }
  }

  function read(saved: unknown) {
    const { arm, observed } = finish()
    assert.equal(JSON.stringify(observed), JSON.stringify(saved))
    return arm
  }
  return { watch, read, finish }
}
