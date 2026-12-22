import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
const root = pathToFileURL(process.cwd()+'/research/phase1/across/')
const {evaluate,save} = await import(new URL('study.mjs',root))
const {route}=await import(new URL('starts.mjs',root))
const {reserve,ready}=await import(new URL('policy.mjs',root))
const {parallel}=JSON.parse(readFileSync(process.env.A+'/draws.json'))
for (const speed of [2.2,3.2,4.2]){
 const inputs=Object.fromEntries(Object.entries(parallel).map(([key,start])=>[key,route({...start,speed})]))
 save(process.env.A+'/slow'+speed,evaluate(inputs,{ready,reserve}),process.argv.includes('--verify'))
}
