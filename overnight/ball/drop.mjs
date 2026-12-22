import {pathToFileURL} from 'node:url'
const {stream}=await import(pathToFileURL('src/small-match/engine.ts').href)
const {runner,request,drill,rolling}=await import(pathToFileURL('research/contact/drills.ts').href)
const {bootHeight}=await import(pathToFileURL('src/small-match/ankle.ts').href)
function probe(x,vz) {
 const player=runner(-.4,0)
 const ball=rolling(x,0)
 ball.position.z=.124
 ball.velocity.z=vz
 const {options,from}=drill({players:[player],ball,seconds:.2,command:p=>request(p,p.facing,0,'hold')})
 const samples=[]
 const events=[...stream(options,{from,inspect(step,b,boots){
   samples.push({step,z:b.position.z,vz:b.velocity.z,foot:boots[0].x})
 }})].flatMap(s=>s.events).filter(e=>e.kind==='touch')
 return {x,vz,count:events.length,first:events[0]?.time,afterFirst:samples.find(s=>s.step/120>events[0]?.time),low:samples.filter(s=>s.z<bootHeight).length,end:samples.at(-1)}
}
console.log(JSON.stringify([0,.08,.101,.211].flatMap(x=>[-1,-3].map(vz=>probe(x,vz))),null,2))
