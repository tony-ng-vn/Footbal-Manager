// Alternate steering for a bounded swing. No ball, role, future command
// or contact state is available. Use the period engine in runup.md.
import assert from 'node:assert/strict'
import { DT } from '../../src/physics/types.ts'
import { cos,sin } from '../../src/small-match/angles.ts'
import { running,approachTime,windup } from '../../src/small-match/model.ts'
import { fastest } from './feasibility.mjs'

export function approach(mode) {
  assert(['run-ahead','run-ready','run-distance','run-windup','run-line'].includes(mode))
  const limitDistance = mode==='run-distance' || mode==='run-windup' || mode==='run-line'
  const reserveTime = mode==='run-windup' || mode==='run-line'
  function steer(q,p,leg) {
    const speed = q.swing-fastest
    if (speed<=0) return q
    // Invert the two braking terms in movement.ts. The original motor
    // still enforces acceleration, speed, turn, support and collisions.
    let gap = Math.max(speed*approachTime,speed*speed/(2*.8*running.acceleration))
    const x = cos(q.facing), y = sin(q.facing)
    const dx = q.target.x-p.x, dy = q.target.y-p.y
    if (limitDistance) {
      const remaining = dx*x+dy*y
      const forward = Math.max(0,p.vx*x+p.vy*y)
      const wait = reserveTime ? Math.max(0,windup(q.swing)-(leg?.preparationSteps??0)*DT) : 0
      gap = Math.max(0,Math.min(gap,remaining-forward*wait))
      if (!gap) return q
    }
    if (mode==='run-line') {
      // A late change in facing should not bend the run sideways.
      const scale = gap/Math.hypot(dx,dy)
      return { ...q,target:{ x:q.target.x+scale*dx,y:q.target.y+scale*dy } }
    }
    return { ...q,target:{ x:q.target.x+gap*x,y:q.target.y+gap*y } }
  }
  return { steer,waitForDrive:mode!=='run-ahead' }
}
