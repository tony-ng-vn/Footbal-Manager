import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const C=process.env.C
export const lab=await import(C+'/lab.mjs')
export const tap=await import(C+'/caller/trace.mjs')
export const control=await import(C+'/caller/controls.mjs')
export const read=p=>JSON.parse(readFileSync(C+'/'+p,'utf8'))
const {sha,DT,v,ball,rng}=lab,{D}=tap,{setup,f}=control
export function decode(row) {
 const args=structuredClone(row.inputs)
 args[3].spent=new Set(args[3].spent);args[3].ankles=new Map(args[3].ankles)
 for(let i=5;i<args.length;i++)if(args[i]===null)args[i]=undefined
 assert.equal(sha(args),row.inputHash??row.hash)
 return args
}
export const orig=Object.fromEntries(read('caller/tapes/burst-starts.json').saved.map(row=>[row.source+row.step,decode(row)]))
orig.exact1176=decode(read('negative-1176.json'))
export function pressure(speed=4,ratio=1.5,gapMM=30,third=false,z=.005,angle=0) {
  const b=ball(v(-ratio*speed));b.position.z=z
  const axial=D+gapMM/1000,c=Math.cos(angle),s=Math.sin(angle)
  const feet=[f(-D,0,0,speed),f(axial*c,axial*s,0,-speed*c,-speed*s,Math.PI+angle,'B')]
  if(!angle)feet[1]=f(axial,0,0,-speed,0,Math.PI,'B')
  if(third)feet.push(f(0,-D-5*DT*.8,0,0,5,Math.PI/2,'C'))
  return setup(b,feet,1,false)
}
export function grid(family) {
 const rows=read('caller/'+family+'-both.json').rows
 return rows.map(r=>{
   const args=pressure(r.speed,r.ratio??(r.style==='moving'?1.5:0),r.gapMM,r.style==='third',family==='ceiling'?0:.005,r.angle)
   assert.equal(sha(args),r.entry)
   return {name:[family,r.style,r.speed,r.ratio??r.angle??'',r.gapMM].join('-'),args,row:r}
 })
}
export function blocked(gap=.001,remaining=.006,speed=3) {
  return setup(ball(),[f(-D-.1*(DT-remaining),0,speed,.1),f(D+gap,0,0,0,0,Math.PI,'B')],1,false)
}
export function post(gap=0,speed=3,vx=0,clearance=0) {
 const b=ball(v(vx));b.position=v(15.84-clearance,2.05)
 return setup(b,[f(b.position.x-D-gap,2.05,0,speed)],1,false)
}
export function anchors() {
 const cases=Object.fromEntries(Object.entries(control.cases).map(([key,values])=>[key,setup(...values,1,false)]))
 return {...cases,short:blocked(.001,.0009),long:blocked(),...orig,collapse:pressure(),third:pressure(2,1.5,12,true),
   tangentPost:post(),postInFlight:post(.005,3,2.5,.0001)}
}
export function turn(args,sign,reverse) {
 const [b,ps,cmd,feet,last,restart,pitch,home]=structuredClone(args)
 assert(!restart)
 if(sign===1&&!reverse)return structuredClone(args)
 const id=ps.map((_,i)=>i)
 if(reverse)id.reverse()
 const xy=p=>({...p,x:p.x*sign,y:p.y*sign})
 const facing=a=>sign===1?a:a+(a>0?-Math.PI:Math.PI)
 for(const k in b)b[k]=xy(b[k])
 const players=id.map(i=>({...xy(ps[i]),vx:sign*ps[i].vx,vy:sign*ps[i].vy,facing:facing(ps[i].facing)}))
 const intents=id.map(i=>({...cmd[i],target:xy(cmd[i].target),facing:facing(cmd[i].facing)}))
 const q={start:id.map(i=>xy(feet.start[i])),end:id.map(i=>xy(feet.end[i])),
    spent:new Set([...feet.spent].map(i=>id.indexOf(i))),ankles:new Map([...(feet.ankles??[])].map(([i,p])=>[id.indexOf(i),xy(p)]))}
 return [b,players,intents,q,last,undefined,pitch,sign*(home??1)]
}
export function challenges() {
 const s=anchors()
 const moving=(closing,vx=4)=>setup(ball(v(vx)),[f(-D,0,0,vx+closing)],1,false)
 // With dry sliding acceleration near 5.6 m/s^2 and e=.31, 2*e*c/a is about 0.9 ms.
 s.dragReturn=moving(.00814)
 s.dragLater=moving(.04)
 s.dragAway=moving(.105)
 s.weak=setup({...ball(),position:v(0,0,.01)},[f(-D,0,0,.06)],1,false)
 s.passiveLoose=setup({...ball(v(3,.5)),position:v(0,0,.01)},[],1,false)
 s.slowPost=post(.1,0,.4,.001)
 s.return900=blocked(.00054,.006)
 s.airHigh=pressure(3,1.5,12,false,.13)
 s.airLow=pressure(3,1.5,12,false,.095)
 for(const [name,y] of [['beforeLine',11.10995],['afterLine',11.11005]]){
    const b=ball(v(0,4));b.position.y=11.09
    s[name]=setup(b,[f(0,y+D,0,0,0,-Math.PI/2)],1,false)
 }
 return s
}
