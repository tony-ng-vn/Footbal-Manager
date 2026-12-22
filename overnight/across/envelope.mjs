import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
const root = pathToFileURL(process.cwd()+'/research/phase1/across/')
const {evaluate,save} = await import(new URL('study.mjs',root))
const {route}=await import(new URL('starts.mjs',root))
const {axes}=JSON.parse(readFileSync(process.env.A+'/draws.json'))
const inputs = Object.fromEntries(['angle90speed3.2','angle90speed6','cross','angle90speed12','inside','wide'].map(k=>[k,axes[k]]))
for(let j=-12;j<=4;j++) inputs['offset'+j]=route({offset:j/20})
const policies={}
for(const start of [2,3,5,6,7])policies['tick'+start]=()=>{
 let tick=0
 return ()=>({choice:tick++===start?'go':'wait',reason:'time-only probe'})
}
save(process.env.A+'/round2',evaluate(inputs,policies),process.argv.includes('--verify'))
