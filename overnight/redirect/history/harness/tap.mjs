// Two research-only observation points in the pinned Node modules.
// The policy runs before request recording, gaze and the live motor. Neither
// the solver nor movement is edited. A normal game never imports this file.
import { registerHooks } from 'node:module'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const url = file => new URL('../../../src/small-match/' + file + '.ts', import.meta.url).href
const taps = new Map([
  [url('player'), ['      // An unspent, cancelled swing',
    '      if (tap) intent = tap(belief, intent, sight.bootSwing ?? 0) ?? intent\n']],
  [url('engine'), ['      ball = result.ball',
    '      if (tap && result.contacts.length) tap(step, result, before, boots, players, intents)\n']]
])
const hooks = registerHooks({
  load(path, context, next) {
    if (!taps.has(path)) return next(path, context)
    const [anchor, insert] = taps.get(path)
    const body = readFileSync(new URL(path), 'utf8')
    assert.equal(body.split(anchor).length, 2, 'Check research hook against fa0d8af')
    const source = body.replace(anchor, insert + anchor) +
      '\nlet tap\nexport function setTap(observer) { tap = observer }\n'
    return { shortCircuit: true, format: 'module-typescript', source }
  }
})
let player, engine
try {
  player = await import(url('player'))
  engine = await import(url('engine'))
  assert.ok(player.setTap && engine.setTap, 'Import tap before any player or engine module')
} finally {
  hooks.deregister()
}

export function measure(decide, contact, run) {
  player.setTap(decide)
  engine.setTap(contact)
  try { return run() }
  finally {
    player.setTap(undefined)
    engine.setTap(undefined)
  }
}
export const { makeBrain } = player
export const { stream, substeps } = engine
export const { match, reference } = await import('../../../src/eleven/match.ts')
