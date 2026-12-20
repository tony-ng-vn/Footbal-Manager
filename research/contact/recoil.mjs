// Node research only. Preserve the actual private recoil velocity across
// the step boundary. No impulse, rebound or ball correction is made here.
import assert from 'node:assert/strict'
import { registerHooks } from 'node:module'
import { DT } from '../../src/physics/types.ts'

export function retain(ankles,i,start,end,fraction,strike) {
  if (!ankles) return
  const offset = ankles.get(i) ?? { x:0,y:0 }
  if (strike || (1-fraction)*DT<=1e-9) {
    delete offset.motion
    return
  }
  const a = start[i], b = end[i]
  offset.motion = { vx:(b.x-a.x)/DT,vy:(b.y-a.y)/DT }
  ankles.set(i,offset)
}

export function relax(recover,deflect,ankles,feet,ball,before) {
  const states = []
  for (const [i,offset] of ankles) if (offset.motion) {
    states.push([i,offset.motion])
    delete offset.motion
  }
  recover(ankles,feet,ball,before)
  // Restore the existing target and hand back control as soon as it is
  // within one step of the fitted foot's braking scale. Use the same ankle
  // range as before. The post and ball can still deflect the resulting path.
  for (const [i,v] of states) {
    const a = before[i], b = feet[i]
    const dx = (b.x-a.x)/DT-v.vx, dy = (b.y-a.y)/DT-v.vy
    const change = Math.hypot(dx,dy), limit = 130*DT
    if (change<=limit) continue
    const k = (limit/change-1)*DT
    deflect(ankles,feet,i,k*dx,k*dy,false)
    const offset = ankles.get(i)
    offset.motion = { vx:(feet[i].x-a.x)/DT,vy:(feet[i].y-a.y)/DT }
  }
}

// Keep all experimental state in the private clone of the ankle map. A
// checkpoint includes it without adding fields to the shared replay.
export async function withRecoil(install) {
  const ankle = import.meta.resolve('../../src/small-match/ankle.ts')
  const solver = import.meta.resolve('../../src/small-match/rules/contact.ts')
  const path = JSON.stringify(import.meta.url)
  const seen = new Set()
  function replace(s,anchor,code) {
    assert.equal(s.split(anchor).length,2,'Review '+anchor)
    return s.replace(anchor,code)
  }
  const hook = registerHooks({ load(url,context,next) {
    const result = next(url,context)
    if (url!==ankle && url!==solver) return result
    seen.add(url)
    let source = result.source.toString()
    if (url===ankle) {
      source = replace(source,'  ankles.set(i, next)',
        '  if (offset.motion) next.motion = offset.motion\n  ankles.set(i, next)')
      source = replace(source,'export function recover(','function baseRecover(')
      source = 'import { relax } from '+path+'\n'+source+
        '\nexport function recover(...args) { relax(baseRecover,deflect,...args) }\n'
    } else {
      const anchor = '      last = players[index].team'
      source = replace(source,anchor,anchor+'\n      retain(ankles,index,start,end,elapsed,strike)')
      source = 'import { retain } from '+path+'\n'+source
    }
    return { ...result,source }
  } })
  try {
    const run = await install()
    assert.equal(seen.size,2,'Install the recoil experiment before the ankle or solver loads')
    return run
  } finally {
    hook.deregister()
  }
}
