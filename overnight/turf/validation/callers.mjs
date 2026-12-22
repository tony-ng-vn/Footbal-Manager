import { pathToFileURL } from 'node:url'
import { hash } from 'node:crypto'
import { readFileSync } from 'node:fs'
const root = pathToFileURL(process.cwd()+'/').href
const { presets,record } = await import(root+'src/physics/shot.ts')
const { initialWorld,placeBall,step }=await import(root+'src/body/controller.ts')
const { parseMovements }=await import(root+'src/body/movement.ts')
const { defenseFor }=await import(root+'src/stopping.ts')
const { play,outcome }=await import(root+'research/intelligence/experiment-003/space/trials.ts')
const { race }=await import(root+'research/intelligence/experiment-003/space/space.ts')
const digest = o=>hash('sha256',JSON.stringify(o))
const print=o=>console.log(JSON.stringify(o))
for(const surface of ['dry','slick','slow']) for(const [preset, swing] of Object.entries(presets)) {
  const {frames,range,peak,bounces,end}=record(swing,{surface,wind:{x:0,y:0,z:0}})
  print({caller:'shot',preset,surface,launch:digest(frames[0]),end,peak,bounces,range,last:frames.length-1,trajectory:digest(frames)})
}
const motion = parseMovements(Uint8Array.from(readFileSync('public/motion/actions.bin')).buffer)
for(const x of [-.35,-.15,.30]) {
  const world=initialWorld(motion)
  world.ball=placeBall(world.player,.46,x)
  const sequence=[],body=[]
  for(let i=0;i<145;i++) {
    step(world,{kick:i===0},motion)
    body.push(digest(world.player))
    sequence.push(digest({ball:world.ball,orientation:world.orientation}))
  }
  print({caller:'body',x,body:digest(body),touch:world.touch??null,sequence,final:world.ball.position})
}
for(let seed=9860064;seed<9860192;seed++) {
  const long=seed>=9860128
  const run=defenseFor(seed,long?[2,6,10,14]:undefined)
  const opening=play(seed,run,long)
  const seen=opening.seen
  print({caller:'space',seed,run,long,seen,tick:opening.frame.frame.tick,query:race(seen),...outcome(opening)})
}
