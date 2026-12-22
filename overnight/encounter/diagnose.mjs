import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isDeepStrictEqual } from 'node:util'
const get = path=>import(pathToFileURL(resolve(path)))
const api = name=>get('research/phase1/encounter/'+name+'.mjs')
const { starts } = await api('starts')
const { conditions } = await api('study')
const { duel } = await api('duel')
const { firstBootCrossing } = await get('src/body/controller.ts')
const { advance } = await get('src/physics/motion.ts')
const { impact } = await get('src/physics/strike.ts')
const { turf } = await get('research/phase1/feet/feet.mjs')
for (const {key,side,spec} of starts('dev')) for (const [arm,lanes] of Object.entries(conditions(spec))) {
 const r=duel(spec.start,lanes)
 for(let i=0;i<r.balls.length-1;i++) {
  if (r.hits.some(h=>h.k===i)) continue
  const ball=structuredClone(r.balls[i])
  advance(ball,turf)
  if (isDeepStrictEqual(ball,r.balls[i+1]))continue
  console.log(key,side,arm,i,r.invalid)
  for (const [id,actor] of Object.entries(r.people)) {
    const b=structuredClone(r.balls[i])
    const h=firstBootCrossing(b.position,ball.position,actor.poses[i].boots,actor.poses[i+1].boots)
    if (!h) continue
    advance(b,turf,h.fraction*(1/120))
    const expected=impact(b,h.velocity,h.normal)
    advance(b,turf,(1-h.fraction)*(1/120))
    console.log(id,h.fraction,h.side,h.part,'impulse',expected,'exact',isDeepStrictEqual(b,r.balls[i+1]))
  }
 }
}
