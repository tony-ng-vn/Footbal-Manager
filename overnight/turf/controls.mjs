// Feed this through node --input-type=module from the repository root.
import { advance } from './src/small-match/turf.ts'
import { DT, RADIUS } from './src/physics/types.ts'
import { createHash } from 'node:crypto'
const digest = createHash('sha256')
const controls = createHash('sha256')
let ground = 0, airborne = 0
for (const surface of ['dry', 'slick', 'slow']) {
  for (const [x,y] of [[0,0], [.001,0], [2,-8], [12,9], [-15,0], [-8,-6], [32,18]]) {
    for (const [wx,wy,wz] of [[0,0,0],[-y/RADIUS,x/RADIUS,3],[y/RADIUS,-x/RADIUS,-.001],[-80,22,30],[6,-48,-40]]) {
      for (const fraction of [0,.001,.37,.5,.63,.999,1]) {
        const env = {surface,wind:{x:4,y:-2,z:.25}}
        for (const [z,vz] of [[0,0],[.2,2],[.01,-6]]) {
          const b = {position:{x:2,y:-3,z},velocity:{x,y,z:vz},spin:{x:wx,y:wy,z:wz}}
          const hit = advance(b,env,DT*fraction)
          const values = [Number(hit), ...Object.values(b.position),...Object.values(b.velocity),...Object.values(b.spin)]
          if (!values.every(Number.isFinite)) throw Error('nonfinite')
          if (!z) ground++
          else airborne++
          ;(z ? controls : digest).update(new Float64Array(values))
        }
      }
    }
  }
}
console.log({ground,digest:digest.digest('hex'),airborne,controls:controls.digest('hex')})
