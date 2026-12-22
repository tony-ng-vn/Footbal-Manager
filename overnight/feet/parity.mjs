// Hash every World so the pre-extraction and post-extraction paths can be compared.
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'
const source = pathToFileURL(process.cwd() + '/')
const { step, initialWorld, placeBall } = await import(new URL('src/body/controller.ts',source))
const { fittedMotion } = await import(new URL('research/contact/reach.mjs',source))
const m = fittedMotion(), digest = createHash('sha256')
let cases=0,contacts=0
for(const side of [-.35,-.25,-.13,.15,.35,1]) for(const speed of [0,1,3]) for(const height of [0,.12,.48]) {
 const w = initialWorld(m)
 w.ball = placeBall(w.player, .46+speed*.5, side)
 w.ball.velocity.y=-speed
 w.ball.position.z=height
 for (let k=0;k<240;k++) {
   const last=w.touch
   step(w,{kick:k===0,direction:{x:1,y:1},speed:2.8},m)
   if(w.touch!==last) contacts++
   digest.update(JSON.stringify(w))
 }
 cases++
}
console.log(JSON.stringify({cases,steps:240*cases,contacts,sha256:digest.digest('hex')}))
