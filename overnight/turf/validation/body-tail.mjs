import { pathToFileURL } from 'node:url'
import { readFileSync } from 'node:fs'
import { createHash,hash } from 'node:crypto'
const src=pathToFileURL(process.cwd()+'/src/').href
const {parseMovements}=await import(src+'body/movement.ts')
const {initialWorld,placeBall,step}=await import(src+'body/controller.ts')
const m=parseMovements(Uint8Array.from(readFileSync('public/motion/actions.bin')).buffer)
for(const x of [-.35,-.15,.30]) {
  const w=initialWorld(m)
  w.ball=placeBall(w.player,.46,x)
  const body=createHash('sha256'), samples=[], transitions=[]
  let onGround=true
  for(let i=1;i<=600;i++){
    step(w,{kick:i===1},m)
    body.update(JSON.stringify(w.player))
    const ground=w.ball.position.z===0 && w.ball.velocity.z===0
    if(ground!==onGround) transitions.push({step:i,ground})
    onGround=ground
    samples.push(hash('sha256',JSON.stringify(w.ball)))
  }
  console.log(JSON.stringify({x,touch:w.touch,body:body.digest('hex'),transitions,samples,final:w.ball.position}))
}
