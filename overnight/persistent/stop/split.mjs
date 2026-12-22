// Subdivide the free integration horizon only. No guard reset, motor refresh,
// loss of recoil, or independent post/swing state at the interior cuts.
import {registerHooks} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {tap,lab,challenges,grid,turn} from './cases.mjs'
import {readFileSync} from 'node:fs'
const {DT,v,sha,sub,length}=lab
const url=pathToFileURL('src/small-match/rules/contact.ts').href
const swap=(s,a,b)=>{assert.equal(s.split(a).length,2,'partition injection: '+a);return s.replace(a,()=>b)}
export async function partitioned(n,opts={}) {
 let code=tap.caller
 if(code.includes('function meeting(')&&code.includes('const remaining = 1 - elapsed\n  const a = ball.position')){
   code=swap(code,'bend: number) {\n  const remaining = 1 - elapsed','bend: number, remaining: number) {')
   code=swap(code,'elapsed, bend)','elapsed, bend, remaining)')
   code=swap(code,'b.x - boot.x - dx, b.y - boot.y - dy','b.x - boot.x - (elapsed + remaining)*dx, b.y - boot.y - (elapsed + remaining)*dy')
 }
 if(code.includes('    const horizon = 1\n'))
   code=swap(code,'    const horizon = 1\n','    const horizon = (Math.floor(elapsed * '+n+') + 1) / '+n+'\n')
 else code=swap(code,'    const remaining = 1 - elapsed','    const horizon = (Math.floor(elapsed * '+n+') + 1) / '+n+'\n    const remaining = horizon - elapsed')
 code=swap(code,'if (obstacle.frame.resting) break','if (obstacle.frame.resting) { if (horizon === 1) break; continue }')
 code=swap(code,'      if (!exit) return result',`      if (!exit) {
        if (horizon === 1) return result
        ball = free
        elapsed = horizon
        continue
      }`)
 if(opts.ideal)code=swap(code,code.split('\n').find(l=>l.startsWith('  advance(next, turf, duration')),`  for(const axis of ['x','y','z'])next.position[axis]+=duration*next.velocity[axis]`)
 if(opts.meter) {
   const before=(s,t)=>code=swap(code,s,'globalThis.ledger.'+t+'; '+s)
   before('if (load) {','flight({ball,free,elapsed,remaining,move,start,end,hit,obstacle,exit,first,load})')
   before('if (pressure) {','pressure({pressure,elapsed,duration,ball,free:travel(ball,duration),start,end})')
   before('ball = obstacle.ball','frame({elapsed,remaining,incident:move(ball,remaining*DT*obstacle.frame.fraction),obstacle,start,end})')
   before('if (!restart) supports(', 'candidates(hit.constraints)')
   before('const impulses = joint.changes.map','joint(joint,fixed)')
   before('ball = resolved.ball','group({elapsed,incident,resolved,start,end,hit})')
   before('if (stopAfter?.(', 'after({elapsed,ball,start,end})')
 }
 if(opts.probe) {
   const before=(s,t)=>code=swap(code,s,'globalThis.probe?.'+t+'; '+s)
   before('if (load) {','flight({ball,free,elapsed,remaining,move,start,end,hit,obstacle,exit,first,load})')
   before('if (pressure) {','pressure({pressure,elapsed,duration,ball,free:travel(ball,duration),start,end'+(code.includes('drive.press(')?',drive,load,travel':'')+'})')
   before('ball = resolved.ball','group({elapsed,incident,resolved,start,end,hit})')
   before('if (stopAfter?.(', 'after({elapsed,ball,start,end})')
   before('result.ball = free', 'end({elapsed:elapsed+remaining,free,start,end})')
   if(code.includes('if (onset < first)'))before('if (onset < first)','onset({elapsed,remaining,onset,first})')
   if(code.includes('ball = ground.ball')){
     if(code.includes('for (const c of ground.changes) drive.press'))
       before('for (const c of ground.changes) drive.press','groundStart({start,end})')
     before('ball = ground.ball','ground({elapsed,ball,grounded,ground,start,end})')
   }
   if(code.includes('drive.engage(start, end, bound)'))code=swap(code,'drive.engage(start, end, bound)','drive.engage(start, end, bound); globalThis.probe?.stop(stopImpulse)')
   if(code.includes('ball = stopImpulse.ball')){
     before('const stopImpulse = drive.engage', 'beforeStop({elapsed,bound,free,start,end})')
     before('ball = stopImpulse.ball', 'onStop({elapsed,bound,stopImpulse,start,end})')
   }
 }
 if(opts.record){
   code=swap(code,'    ball = resolved.ball',`    globalThis.observe?.(elapsed,incident,resolved,start,end,players)
    ball = resolved.ball`)
 }
 const key=url+'?split='+n+encodeURIComponent(JSON.stringify(opts))
 const hook=registerHooks({load(id,ctx,next){if(id===key)return {format:'module-typescript',source:code,shortCircuit:true};return next(id,ctx)}})
 try{return (await import(key)).stepBall}finally{hook.deregister()}
}
export const parts=[1,2,4,8,16,32]
export const funcs=new Map()
for(const n of parts)funcs.set(n,await partitioned(n))
export function attempt(func,input,sign=1,reverse=false){
 const args=turn(input,sign,reverse),players=args[1]
 const pos=a=>({...a,x:a.x*sign,y:a.y*sign})
 const callbacks=[],prefix=[]
 try{
   args[8]=hits=>{callbacks.push(hits.map(h=>players[h.index].id));prefix.push(hits.map(h=>[players[h.index].id,h.kind,h.fraction*DT,h.speed]));return false}
   const r=func(...args)
   const events=r.contacts.map(h=>[players[h.index].id,h.kind,h.fraction*DT,h.speed])
   const frames=(r.frameHits??[]).map(h=>[h.part,h.fraction*DT])
   const exit=r.exit&&[r.exit.kind,r.exit.fraction*DT]
   const b={position:pos(r.ball.position),velocity:pos(r.ball.velocity),spin:pos(r.ball.spin)}
   assert.deepEqual(callbacks.flat(),events.map(h=>h[0]))
   return {b,events,frames,exit,groups:new Set([...events.map(h=>h[2]),...frames.map(h=>h[1])]).size,hash:sha([b,events,frames,exit,callbacks]),raw:sha(r)}
 }catch(e){
   if(!/did not converge|incompatible|infeasible|unsupported/i.test(e.message))throw e
   return {fault:e.message,groups:callbacks.length,hash:'throw:'+e.message,callbacks,prefix}
 }
}
export function cmp(a,b) {
 if(a.fault||b.fault)return {fault:true}
 const ids=q=>q.events.map(h=>h.slice(0,2))
 const unique=q=>[...new Set(q.events.map(h=>h[0]))]
 const sequence=sha(ids(a))===sha(ids(b))
 return {same:a.hash===b.hash,sequence,actors:sha(unique(a))===sha(unique(b)),
   deltaV:length(sub(a.b.velocity,b.b.velocity)),deltaX:length(sub(a.b.position,b.b.position)),
   deltaSpin:length(sub(a.b.spin,b.b.spin)),deltaT:sequence?Math.max(0,...a.events.map((h,i)=>Math.abs(h[2]-b.events[i][2]))):null,
   sameExit:a.exit?.[0]===b.exit?.[0],frames:a.frames.length===b.frames.length}
}
const ncases=(rows,p)=>rows.filter(p).length
const max=(rows,k)=>Math.max(0,...rows.map(q=>q[k]??0))
export function sweep(rows,partners=false,detail=false) {
 const important=[],comparisons=[],bad=[],symmetries=[],names=[],signed=[]
 let runs=0,worst=0
 for(const {name,args} of rows){
   const ideal=attempt(tap.plain,args)
   const trials=[]
   for(const [n,fn] of funcs){
     const a=attempt(fn,args);runs++
     if(n===1){assert.equal(a.hash,ideal.hash,name);assert.equal(a.raw,ideal.raw,name)}
     const loss=cmp(ideal,a)
     const entry={name,n,groups:a.groups,touches:a.events?.length,framesN:a.frames?.length,...loss}
     if(a.fault||!loss.actors||!loss.sameExit||loss.deltaX>.0001||loss.deltaV>.01)bad.push(entry)
     if(partners)for(const [sign,rev] of [[1,true],[-1,false],[-1,true]]){
       const b=attempt(fn,args,sign,rev);runs++
       if(a.hash!==b.hash)symmetries.push({name,n,sign,rev,...cmp(a,b)})
     }
     worst=Math.max(worst,a.groups)
     comparisons.push(entry);trials.push(a)
   }
   const dx=max(comparisons.slice(-parts.length),'deltaX'),dv=max(comparisons.slice(-parts.length),'deltaV')
   if(detail)important.push({name,dx,dv,trials})
   names.push([name,trials.map(t=>t.events?.length??'X'),trials.map(t=>t.frames?.length??'X'),dx,dv])
 }
 const by=parts.map(n=>{
   const x=comparisons.filter(a=>a.n===n)
   return {n,rows:x.length,guard:ncases(x,y=>y.fault),diff:ncases(x,y=>!y.sequence),actors:ncases(x,y=>!y.actors),exits:ncases(x,y=>!y.sameExit),
   bad:ncases(bad,y=>y.n===n),dx:max(x,'deltaX'),dv:max(x,'deltaV'),spin:max(x,'deltaSpin'),dt:max(x,'deltaT'),max:max(x,'groups')}
 })
 return {arm:process.env.ARM,rows:rows.length,runs,worst,by,symmetries,bad,important,names}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
 const [family='fixed',partner='no']=process.argv.slice(2)
 const rows=family==='fixed'?Object.entries(challenges()).map(([name,args])=>({name,args})):grid(family)
 const report=sweep(rows,partner==='yes',family==='fixed')
 console.error(family,report.runs,'order errors',report.symmetries.length,'bad',report.bad.length,'n=32',report.by.at(-1))
 if(family==='fixed')for(const [name,raw,frame,dx,dv] of report.names)if(new Set(raw).size!==1||new Set(frame).size!==1||dv>.001||dx>.00005)console.error(name,raw.join('/'),frame.join('/'),dx.toPrecision(4),dv.toPrecision(4))
 console.log(JSON.stringify(report))
}
