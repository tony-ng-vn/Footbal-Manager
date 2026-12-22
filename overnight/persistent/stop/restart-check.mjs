// Isolate the stock restart regression at both distances and both signs.
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {hash} from 'node:crypto'
const {ARM,O,L,A}=process.env
const id=p=>pathToFileURL(p).href
const test='tests/restart-play.test.ts',script=readFileSync(test,'utf8')
const first=script.split("\ntest(")[0].replace('function kick(','export function kick(')
const url=id(test)+'?capture'
let obs
const hook=registerHooks({load(u,c,next){
 if(u===url)return {format:'module-typescript',shortCircuit:true,source:first}
 const raw=next(u,c)
 const found=(a,b)=>{
   const src=String(raw.source)
   assert.equal(src.split(a).length,2,a)
   return {...raw,source:src.replace(a,b)}
 }
 if(u===id('src/small-match/engine.ts'))return found('const result = stepBall(', 'globalThis.capture.step=step; const result = stepBall(')
 if(u===id('src/small-match/rules/contact.ts'))return found('if (stopAfter?.(', 'globalThis.capture.hits.push([globalThis.capture.step,elapsed,contacts.slice(firstContact).map(h=>[h.kind,h.speed,h.index])]); if (stopAfter?.(')
 if(u===id('src/small-match/rules/compression.ts')&&ARM==='candidate'){
  const text="throw new Error('Incompatible prescribed contact velocities')"
  return found(text,"{ globalThis.capture.bound = { initial, constraints, fixed, stage, gapVelocity:minimum(p)+minimum(q) }; "+text+" }")
 }
 return raw
}})
const {kick}=await import(url)
hook.deregister()
const paths=[]
for(const sign of [1,-1])for(const x of [52.325,52.339]){
 obs=globalThis.capture={sign,x,hits:[]}
 try{
   const result=kick(sign,{kind:'indirect',spot:{x:-x,y:3.66},aim:{x:-52.5,y:3.66},swing:10,run:.1,stop:.6})
   obs.frames=result.frameHits;obs.events=result.events
 }catch(e){
   if(!e.message.includes('Incompatible prescribed'))throw e
   obs.fault=e.message
 }
 paths.push(obs)
 console.log(ARM,sign,x,'last step',obs.step,'groups',obs.hits.length,'first',JSON.stringify(obs.hits.slice(0,2)),'conflict',obs.bound?.gapVelocity??'none')
}
writeFileSync(O+'/restart-'+ARM+'.json',JSON.stringify({testSHA:hash('sha256',script),paths},null,2))
