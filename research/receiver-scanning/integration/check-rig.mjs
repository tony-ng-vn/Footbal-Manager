// Run alone under Node. Exercise the match rig without painting a kit or opening a GPU.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { OrthographicCamera } from 'three'
import { matchPlayers } from '../../../src/body/match.ts'
import { prefix } from '../../../src/body/rig.ts'
import { displayRadius } from '../../../src/match-view/stage.ts'
import { watchTeam } from './match.ts'

globalThis.fetch = async path => {
  assert.equal(path, '/motion/actions.bin')
  return new Response(readFileSync('public' + path))
}
globalThis.document = {
  createElement(kind) {
    assert.equal(kind, 'canvas')
    return { getContext: () => ({ fillRect() {}, fillText() {} }) }
  },
}

const cast = await matchPlayers()
const camera = new OrthographicCamera(-25, 25, 15, -15, .1, 100)
const degrees = 180 / Math.PI
for (const [seed, tick] of [[42, 90], [77, 64]]) {
  const { frames, events } = watchTeam(seed, 1, 'learned')
  const before = JSON.stringify({ frames, events })
  const frame = frames[tick]
  const index = frame.players.findIndex(p => p.id === 'away-8')
  const view = frame.beliefs.find(b => b.self.id === frame.players[index].id)
  assert.ok(Number.isFinite(view.gaze))
  const sample = (sighting, ball = frame.ball) => {
    // Only substitute a spectator record after the whole simulation has ended.
    const copy = frames.slice()
    copy[tick] = { ...frame, beliefs: frame.beliefs.map(b => b === view ? sighting : b) }
    cast.prepare(copy, false, { events, radius: displayRadius })
    cast.update({ ...frame, ball }, camera, 800)
    const rig = cast.group.children[index].skeleton
    return ['Head', 'Spine2', 'LeftFoot', 'RightFoot'].map(name =>
      rig.getBoneByName(prefix + name).quaternion.clone())
  }
  const recorded = sample(view)
  const delta = other => recorded.map((q, i) => q.angleTo(other[i]) * degrees)
  const [head, spine, left, right] = delta(sample({ ...view, gaze: view.self.facing }))
  assert.ok(head > 15 && spine > 3, 'The recorded scan should turn the head and upper spine')
  assert.ok(left < .0001 && right < .0001, 'A spectator gaze override changed foot pose')
  const otherBall = { ...frame.ball, x: 20, y: 19 }
  const moved = delta(sample(view, otherBall))
  const unseen = delta(sample({ ...view, ball: undefined }))
  assert.ok(moved.every(d => d < .0001), 'World ball leaked into the recorded head pose')
  assert.ok(unseen.every(d => d < .0001), 'Ball tracking was added to an achieved bearing')
  assert.ok(JSON.stringify({ frames, events }) === before, 'Rendering changed the recording')
  console.log({ seed, tick, headDegrees: head, spineDegrees: spine })
}
