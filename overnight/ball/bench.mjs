// Run from the isolated repo root. Reuse identical physical solver inputs.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { pathToFileURL } from 'node:url'
import { hash } from 'node:crypto'
import assert from 'node:assert/strict'
const pin = 'fa0d8af952a83b95c6d4e3617247448be6d6aa90'
const path = 'src/small-match/rules/contact.ts'
const base = execFileSync('git',['show',pin+':'+path],{encoding:'utf8'})
const file = p=>pathToFileURL(p).href
const ankle = execFileSync('git',['show',pin+':src/small-match/ankle.ts'],{encoding:'utf8'})
const source = readFileSync(process.env.BALL_SOLVER || path,'utf8')
const rows = []
let seed
globalThis.record = (tick,s,...args)=>rows.push([seed,tick,s,structuredClone(args)])
const hook = registerHooks({load(url,ctx,next) {
  const mod = source=>({source,format:'module-typescript',shortCircuit:true})
  if(url===file('src/small-match/ankle.ts'))return mod(ankle)
  if(url===file(path)) return mod(base)
  if(url===file(path)+'?candidate')return mod(source)
  if(url.endsWith('/small-match/engine.ts')) {
    const code=readFileSync(new URL(url),'utf8')
    assert.equal(code.split('const result = stepBall(').length,2)
    return mod(code.replace('const result = stepBall(',
      'globalThis.record(tick,s,ball,players,intents,{start:before,end:boots,spent,ankles},last?.team ?? restart.team,restart,pitch,home); const result = stepBall('))
  }
  return next(url,ctx)
}})
const {reference,match}=await import(file('src/eleven/match.ts'))
const original=(await import(file(path))).stepBall
const proposed=(await import(file(path)+'?candidate')).stepBall
hook.deregister()
for(seed of [83167,2201]) for(const _ of match(reference(seed),{seconds:12})) {}
function play(solve,[ball,ps,cmd,feet,...rest],stop) {
  return solve(ball,ps,cmd,{...feet,spent:new Set(feet.spent)},...rest,stop)
}
const changed=[],totals={both:0,lost:0,gained:0,neither:0,moved:0}
for(const [id,tick,s,args] of rows) {
  const group=solve=>play(solve,args,()=>true).contacts.map(c=>[args[1][c.index].id,c.kind,c.fraction])
  const a=group(original), b=group(proposed)
  totals[a.length ? b.length?'both':'lost':b.length?'gained':'neither']++
  if(JSON.stringify(a.map(c=>c.slice(0,2)))!==JSON.stringify(b.map(c=>c.slice(0,2)))) changed.push([id,tick,s,a,b])
  if(a.length&&b.length&&a[0][2]!==b[0][2])totals.moved++
}
function cpu(solve) {
  const start=process.cpuUsage()
  for(const [, , ,args] of rows)play(solve,args)
  const {user,system}=process.cpuUsage(start)
  return (user+system)/1000
}
const ms=[[],[]]
for(let i=0;i<14;i++) {
  for(const j of i%2===0?[0,1]:[1,0]){
     const time=cpu(j?proposed:original)
     if(i>=4)ms[j].push(time)
  }
}
const median=a=>a.sort((a,b)=>a-b).slice(4,6).reduce((x,y)=>(x+y)/2)
console.log(JSON.stringify({solver:hash('sha256',source),prefixSeconds:12,rows:rows.length,totals,changed,
   medianCpuMs:ms.map(median),sortedCpuMs:ms},null,2))
