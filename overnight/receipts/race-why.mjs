// Counterfactual on the speed output of a stopped private forecast only.
import {registerHooks} from 'node:module'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
const D=fileURLToPath(new URL('.',import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('hex')
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),'fa0d8af952a83b95c6d4e3617247448be6d6aa90')
assert.equal(git('diff','--name-only','HEAD','--','src'),'')
const path=s=>pathToFileURL(process.cwd()+'/src/'+s+'.ts').href
const mark=path('small-match/perception/sight')
let mode='ordinary',calls=0,history=[]
const raw=readFileSync(D+'line-interrupt.json')
const w=JSON.parse(raw)
assert.equal(w.hash,sha(readFileSync(D+'line-interrupt.mjs')))
const initial=w.cases[0].list[0].me.point
globalThis.__forecast=(ball,seconds,old)=>{
 const stop=Math.hypot(ball.vx,ball.vy)/1.5
 const touched=seconds>=stop
 let next=old
 if(touched&&mode==='zero')next={...old,vx:0,vy:0}
 if(touched&&mode==='nonzero')next={...old,vx:initial.vx,vy:initial.vy}
 assert.equal(next.x,old.x);assert.equal(next.y,old.y)
 history.push({seconds,touched,old,next})
 return next
}
registerHooks({load(url,options,next){
 let a=next(url,options)
 if(url!==mark)return a
 const s=readFileSync(fileURLToPath(url),'utf8')
 const tag='export function roll(ball: Motion, seconds: number): Motion {'
 assert.equal(s.split(tag).length,2)
 calls++
 return {...a,source:s.replace(tag,tag+'return globalThis.__forecast(ball,seconds,before(ball,seconds))}\nfunction before(ball: Motion, seconds: number): Motion {')}
}})
const {intercept}=await import(path('small-match/player'))
const {regulation}=await import(path('eleven/formation'))
assert.equal(calls,1)
const rows=[]
for(const data of w.cases){
 const {self,others,ball}=data.current.b
 const other=others.find(p=>p.id==='home-7')
 const expected=data.list.find(r=>r.p.id===other.id)
 assert.ok(other&&!other.age&&self.id==='home-10')
 for(const control of ['ordinary','zero','nonzero']){
   mode=control;history=[]
   const a=intercept(self,ball,regulation,true)
   const b=intercept(other,ball,regulation,true)
   const out=b.time<a.time||(b.time===a.time&&other.id<self.id)
   if(mode==='ordinary'){assert.deepEqual(JSON.parse(JSON.stringify(a)),expected.me);assert.equal(b.time,expected.time);assert.equal(out,expected.earlier)}
   rows.push({epsilon:data.epsilon,control,otherWins:out,a:a.time,b:b.time,point:a.point,
     n:history.length,stop:Math.hypot(ball.vx,ball.vy)/1.5,first:history.find(s=>s.touched),
     changed:history.filter(o=>o.old.vx!==o.next.vx||o.old.vy!==o.next.vy).length})
 }
}
console.log(rows.map(q=>[q.epsilon,q.control,q.otherWins,q.a,q.b]))
const out=JSON.stringify({source:sha(readFileSync(fileURLToPath(import.meta.url))),receipt:sha(raw),rows},null,1)+'\n'
if(process.argv.includes('--save'))writeFileSync(D+'race-why.json',out,{flag:'wx'})
else assert.equal(out,readFileSync(D+'race-why.json','utf8'))
