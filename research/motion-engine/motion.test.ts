import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { actor, capture, apply, between, foot } from './pose.ts'

test('a one metre translation and quarter turn keep left and up distinct', () => {
  const a = actor()
  const start = capture(a)
  const end = { ...start, root: [1,0,0], yaw: Math.PI/2 }
  apply(a, between(start,end,1))
  const left = foot(a,'Left')
  assert.ok(Math.abs(left.ankle.x-1)<1e-9)
  assert.ok(Math.abs(left.ankle.y+.11)<1e-9)
  assert.ok(Math.abs(left.ankle.z-.09)<1e-9)
  assert.ok(left.toe.x > left.heel.x)
  assert.ok(left.ankle.y < foot(a,'Right').ankle.y)
  apply(a, between(start,end,.5))
  assert.equal(a.root.position.x,.5)
  assert.ok(a.joints.Hips.position.distanceTo(new Vector3(0,.92,0))<1e-9)
})
