import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
const root = pathToFileURL(process.cwd()+'/research/phase1/across/')
const {evaluate,save} = await import(new URL('study.mjs',root))
const {route}=await import(new URL('starts.mjs',root))
const {reserve,ready}=await import(new URL('policy.mjs',root))
const start=JSON.parse(readFileSync(process.env.A+'/draws.json')).parallel['9883101']
const centre=route({...start,speed:2.7,phase:(start.phase+22/32)%1})
const inputs={centre}
for(const [axis,steps] of Object.entries({distance:[.005,.01,.02,.04],lane:[.005,.01,.02,.04],speed:[.025,.05,.1],phase:[1/256,1/128,1/64],pace:[.025,.05,.1]})){
 for(const step of steps) for (const sign of [-1,1]){
  inputs[axis+(step*sign)]={...centre,[axis]:centre[axis]+step*sign,steps:null}
 }
}
save(process.env.A+'/nearby',evaluate(inputs,{ready,reserve}),process.argv.includes('--verify'))
