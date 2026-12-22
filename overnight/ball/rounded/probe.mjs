// Run only from the nominated worktree. Read the base and snapshots, never write during import.
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { readFileSync, writeFileSync, existsSync } from 'node:fs'
import { registerHooks } from 'node:module'
import { hash } from 'node:crypto'
import assert from 'node:assert/strict'
export const url = rel => pathToFileURL(rel).href
const here = rel => new URL(rel,import.meta.url)
export const read = rel => readFileSync(here(rel),'utf8')
export const save = (rel,x) => writeFileSync(here(rel),JSON.stringify(x,null,2)+'\n')
export const digest = x => hash('sha256', typeof x === 'string' ? x : JSON.stringify(x,(_,v)=>v instanceof Map || v instanceof Set ? [...v] : v))
export const pin='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
const base = path => execFileSync('git',['show',pin+':'+path],{encoding:'utf8'})
const path='src/small-match/rules/contact.ts'
const ankle='src/small-match/ankle.ts'
const engine='src/small-match/engine.ts'
const match='src/eleven/match.ts'
const orig=base(path), origAnkle=base(ankle)
const nine=read('versions/r9/contact.ts'), nineAnkle=read('versions/r9/ankle.ts')
assert.equal(digest(nine),'2731f431fcc614465b6f6d0ae9cd3357e4d3ffac6599bf23ba5c44cf2f10ade3')
assert.equal(digest(nineAnkle),'5eac18346b57b4a3c11fa2ab8742ec7166b653ca26961a1d5af201f3ece2e63b')
export const sources = { stock: orig, r9: nine }
export const ankles = {stock:origAnkle,r9:nineAnkle}
export const swap = (s,from,to) => {
  assert.equal(s.split(from).length,2,'Probe mismatch at '+from)
  return s.replace(from,to)
}
export const replaceBlock = (source,a,b,block) => {
  const i=source.indexOf(a), j=source.indexOf(b,i+1)
  assert(i>=0&&j>i)
  return source.slice(0,i)+block+source.slice(j)
}
export const block = (source,a,b) => source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)+1))
export function add(name,src,ank=origAnkle) { sources[name]=src; ankles[name]=ank }
export const {DT,MASS,RADIUS}=await import(url('src/physics/types.ts'))
export const {advance}=await import(url('src/small-match/turf.ts'))
export const {contactDistance:D,bootRadius:BR}=await import(url('src/small-match/model.ts'))
export const {give,bootHeight:H}=await import(url(ankle))
export const v=(x=0,y=0,z=0)=>({x,y,z})
export const env={surface:'dry',wind:v()}
export const mag=p=>Math.hypot(p.x,p.y,p.z??0)
export const dot=(a,b)=>a.x*b.x+a.y*b.y+(a.z??0)*(b.z??0)
export const minus=(a,b)=>v(a.x-b.x,a.y-b.y,(a.z??0)-(b.z??0))
export const scale=(a,s)=>v(s*a.x,s*a.y,s*(a.z??0))
export const at=(b,t)=>{const q={position:{...b.position},velocity:{...b.velocity},spin:{...b.spin}};advance(q,env,t);q.spin.z=Math.fround(q.spin.z);return q}
export const spinE=b=>MASS*RADIUS*RADIUS/3*dot(b.spin,b.spin)
export const energy=b=>MASS/2*dot(b.velocity,b.velocity)+spinE(b)
export const vecAt=(a,b,u)=>v(a.x+u*(b.x-a.x),a.y+u*(b.y-a.y))
export const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
const info=Object.create(null)
let run, trace
export function traceTo(x) {trace=x}
const probe = {
  // The controller, motor, ankle offsets, current ball and referee are live until this substep.
  begin(step,ball,players,intents,before,boots,spent,ankles,last,restart,pitch,home) {
    run.step=step
    run.active=typeof run.after==="function"?run.after(step):(step>=run.cut?run.after:run.before)
    trace=run.observer?.(step,[ball,players,intents,{start:before,end:boots,spent,ankles},last,restart,pitch,home])
  },
  solve(...args) {const result=info[run.active].solve(...args);trace?.finish?.(result);return result},
  separated(...args) {return info[run.active].separated(...args)},
  recover(...args) {info[run.active].recover(...args)},
  yield(...args) {info[run.active].yieldToBall(...args);trace?.retained?.(args[2],args[1],args[0])},
  proposals(...args) {trace?.proposals?.(...args)},
  impulse(...args) {trace?.impulse?.(...args)},
  segment(...args) {trace?.segment?.(...args)},
  support(...args) {trace?.support?.(...args)},
}
globalThis.ballSupportResearch=probe
// Query imports isolate definitions. No engine modules or coefficients are edited on disk.
export async function load(names,observed=true) {
  for(const name of names)if(!sources[name])add(name,read("versions/"+name+"/contact.ts"),read("versions/"+name+"/ankle.ts"))
  const format=source=>({shortCircuit:true,format:'module-typescript',source})
  const hook=registerHooks({load(key,ctx,next){
    const [p,q]=key.split('?')
    if (q==='observe'&&p===url(match)) {
      return format(swap(readFileSync(match,'utf8'),"/engine.ts'", "/engine.ts?observe'"))
    }
    if (q==='observe'&&p===url(engine)) {
      let s=readFileSync(engine,'utf8')
      s=swap(s,"restartPlay.separated = separated(", "restartPlay.separated = globalThis.ballSupportResearch.separated(")
      s=swap(s,"if (ankles.size) recover(", "if (ankles.size) globalThis.ballSupportResearch.recover(")
      s=swap(s,'const result = stepBall(', 'globalThis.ballSupportResearch.begin(step,ball,players,intents,before,boots,spent,ankles,last?.team ?? restart.team,restart,pitch,home)\n      const result = globalThis.ballSupportResearch.solve(')
      s=swap(s,'      yieldToBall(ankles, boots, ball, pitch)\n      if (restartPlay','      globalThis.ballSupportResearch.yield(ankles, boots, ball, pitch)\n      if (restartPlay')
      s=swap(s, '        yieldToBall(ankles, boots, ball, pitch)\n        restart.waiting', '        globalThis.ballSupportResearch.yield(ankles, boots, ball, pitch)\n        restart.waiting')
      return format(s)
    }
    if (!q?.startsWith('variant=')) return next(key,ctx)
    const name=q.slice(8).split('&')[0]
    if(p===url(ankle))return format(ankles[name])
    if(p!==url(path))return next(key,ctx)
    let s=swap(sources[name],"/ankle.ts'", "/ankle.ts?"+q+"'")
    if(observed) {
      const tap='globalThis.ballSupportResearch.'
      const joint='const joint = coupled(incident, constraints, fixed)'
      s=swap(s,joint,joint+'\n    '+tap+'proposals(joint.changes,fixed)')
      const impact='    ball = resolved.ball\n    roundImpact(ball)'
      s=swap(s,impact,impact+'\n    '+tap+'impulse(elapsed,incident,ball,resolved.impulses,start,end,players,hit.constraints)')
      const seg=(u,b)=>tap+'segment(ball,elapsed,'+u+','+b+',start,end,'+(s.includes('const path = restart ?')?'path':'undefined')+')'
      s=swap(s,'    elapsed += remaining * first','    '+seg('elapsed + remaining * first','incident')+'\n    elapsed += remaining * first')
      s=swap(s,'      ball = obstacle.ball','      '+seg('elapsed+remaining*obstacle.frame.fraction','obstacle.ball')+'\n      ball = obstacle.ball')
      s=swap(s,'      result.ball = free','      '+seg('1','free')+'\n      result.ball = free')
      if(s.includes('    b.z = bootHeight'))s=swap(s,'    b.z = bootHeight','    '+tap+'support(i,elapsed,ball,free)\n    b.z = bootHeight')
    }
    return format(s)
  }})
  try {
    for(const name of new Set(names)) {
      assert(name in sources,name)
      const q='?variant='+name+'&trace='+Number(observed)
      const {stepBall}=await import(url(path)+q)
      const a=await import(url(ankle)+q)
      info[name]={solve:stepBall,...a}
    }
    const {reference,match:play}=await import(url(match)+'?observe')
    return {info,reference,play}
  } finally {hook.deregister()}
}
export function live({reference,play},before,after=before,cut=0,observer,seconds=12,seed=83167,flip=false) {
  run={before,after,cut,observer,active:before}
  const f=reference(seed)
  if(flip) {f.homeDirection=-1;if(seed%2) f.teams.reverse()}
  const events=[],samples=[]
  for(const sample of play(f,{seconds})) {events.push(...sample.events);samples.push(sample)}
  trace=undefined
  const hits=events.filter(e=>e.kind==='touch'||e.kind==='strike')
  const peak=peakCount(hits)
  return {events,hits,peak,eventHash:digest(events),sampleHash:digest(samples),preHash:digest(samples.filter(s=>s.frame.tick*6<=cut))}
}
export function peakCount(hits) {
  let peak=0,start=null
  for(let i=0;i<hits.length;i++){
    let j=i
    while(j<hits.length&&hits[j].time-hits[i].time<.1-1e-12)j++
    if(j-i>peak){peak=j-i;start=hits[i].time}
  }
  return {peak,start}
}
// Run the game's actual motor, engine, referee and ankle on a controlled continuation.
// load() has already imported this exact URL with the observing wrapper.
export async function playDrill(model,drill,observer) {
  const {stream}=await import(url(engine)+'?observe')
  run={before:model,after:model,cut:0,observer,active:model}
  const samples=[...stream(drill.options,{from:drill.from})]
  trace=undefined
  return {hash:digest(samples),events:samples.flatMap(row=>row.events),ball:samples.at(-1).frame.ball}
}
