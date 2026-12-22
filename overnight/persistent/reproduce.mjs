// Run from a checkout with full.patch applied. No archives or research dependencies.
// In the isolated harness, ARM=verified supplies the byte-identical applied sources.
import {readFileSync,existsSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
import {hash} from 'node:crypto'
import assert from 'node:assert/strict'
const u=p=>pathToFileURL(p).href
const path='src/small-match/rules/contact.ts'
const prefix=process.env.ARM==='verified'?'artifacts/phase1/persistent/verified/':''
const code=readFileSync(prefix+path,'utf8')
const file=new URL('FREEZE.json',import.meta.url)
if(existsSync(file))assert.equal(hash('sha256',code),JSON.parse(readFileSync(file)).full.files[path])
const {stepBall}=await import(u(path))
const {DT}=await import(u('src/physics/types.ts'))
const {contactDistance:D}=await import(u('src/small-match/model.ts'))
const zero=()=>({x:0,y:0,z:0})
// Only the free integration horizon is partitioned. The event guard,
// prepared-swing state and private recoil span the entire physical step.
async function cuts(n){
 const id=u(path)+'?proof='+n
 let text=code.replace('const remaining = 1 - elapsed',
   'const horizon = (Math.floor(elapsed*'+n+')+1)/'+n+'\n    const remaining = horizon - elapsed')
 text=text.replace('if (!exit) return result',
   'if (!exit) { if (horizon===1) return result; ball=free; elapsed=horizon; continue }')
 text=text.replace('if (obstacle.frame.resting) break','if (obstacle.frame.resting) { if (horizon===1) break; continue }')
 assert.equal(text.match(/\+\+impacts > 24/g)?.length,2)
 assert(text.includes('horizon - elapsed'))
 const hook=registerHooks({load(p,c,next){if(p===id)return {shortCircuit:true,format:'module-typescript',source:text};return next(p,c)}})
 try{return (await import(id)).stepBall}finally{hook.deregister()}
}
function check(fn,reserve){
 const players=[-1,1].map((s,i)=>({id:i?'B':'A',x:s*D,y:0,vx:i?0:.2,vy:0,team:i,facing:i?Math.PI:0,keeper:false,number:5}))
 const commands=players.map(p=>({target:p,facing:p.facing,action:'hold',reason:'Probe',swing:0}))
 const feet=t=>players.map(p=>({x:p.x+t*p.vx,y:p.y,swing:0,phase:0,plant:1}))
 const privateInput={start:feet(0),end:feet(DT),spent:new Set(),ankles:new Map([[0,{x:-.29+reserve,y:0}]])}
 const ball={position:{...zero(),z:.005},velocity:zero(),spin:zero()}
 const groups=[]
 try{
   const result=fn(ball,players,commands,privateInput,0,undefined,undefined,1,
    hits=>{groups.push(hits.map(h=>[players[h.index].id,h.fraction,h.speed]));return false})
   return {groups,ball:result.ball}
 }catch(e){
   if(e.message!=='Boot contact did not converge within the physics step')throw e
   return {groups,guard:e.message}
 }
}
const outputs=[]
for(const n of [1,2,4,8,16,32]){
 const fn=await cuts(n)
 const full=check(fn,0),spare=check(fn,.002)
 if(n===1){
  assert.deepEqual(full,check(stepBall,0));assert.deepEqual(spare,check(stepBall,.002))
  assert(full.ball.velocity.x<.2)
 }
 assert.equal(Boolean(full.guard),n>=16)
 assert.equal(spare.groups.length,1);assert(!spare.guard)
 outputs.push({n,full,spare})
 console.log(n,full.guard?'guard after '+full.groups.length:full.groups.length,full.ball?.velocity.x,'paired',spare.groups.length,spare.ball.velocity.x)
}
console.log('Reproduced an unresolved closing velocity and guard failure. This is a negative diagnostic.')
export {cuts, D, DT, stepBall, zero}
