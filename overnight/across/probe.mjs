import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
const root = pathToFileURL(process.cwd()+'/research/phase1/across/')
const {execute,measure}=await import(new URL('trial.mjs',root))
const {axes} = JSON.parse(readFileSync(process.env.A+'/draws.json'))
for(const key of ['reference','cross','speedOnly6','speedOnly12','wide','atMark','angle0speed9']){
 const cases=execute({...axes[key],side:'Right'})
 const data=measure(cases)
 for(const [arm,r] of Object.entries(data))console.log([key,arm,r.exit.tick,r.exit.reason,r.hits.length,
   r.hits[0]?.time.toFixed(5),r.hits[0]?.part,r.first,r.forward,r.next,r.cause,r.check.skinMm.toFixed(2),
   r.check.nearest.gapMm.toFixed(1),r.support.rig?.contactMm?.toFixed(2)].join(' '))
}
