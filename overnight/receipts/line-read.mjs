// Forecast horizon measurement. No change to the checkout or to production decisions.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
import {execFileSync} from 'node:child_process'
const root=process.cwd(),d=fileURLToPath(new URL('.',import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('hex')
const [set,mode,...nums]=process.argv.slice(2)
const head='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert.equal(set,'line')
assert.ok(['base','flip','swap'].includes(mode)&&nums.length>0&&nums.length<=6)
const git=(...args)=>execFileSync('git',args,{encoding:'utf8'}).trim()
assert.equal(git('rev-parse','HEAD'),head)
assert.equal(git('diff','--name-only','HEAD','--','src'),'src/eleven/decisions.ts')
assert.equal(git('ls-files','--others','--exclude-standard','src'),'')
const p=d+'../line/decision.patch'
assert.equal(sha(readFileSync(p)),'ac517a55298f2e349cb491c49bf0329b46951c9bda506cb8288c413906913c87')
assert.equal(sha(readFileSync(root+'/src/eleven/decisions.ts')),'21a0d8be39919d7a858f3195fb6b52a7e27b178a694a3ae919dccfc98b94d4c3')
git('apply','--reverse','--check',p)
const modulePath=pathToFileURL(root+'/src/eleven/match.ts').href
let hooks=0
registerHooks({load(url,ctx,next){
 const a=next(url,ctx)
 if(url!==modulePath)return a
 const marker='before(state) {'
 const raw=readFileSync(fileURLToPath(url),'utf8')
 assert.equal(raw.split(marker).length,2);hooks++
 return {...a,source:raw.replace(marker,marker+'globalThis.__onceForSensitivity(state);')}
}})
import {gzipSync} from 'node:zlib'
let logNow=[]
globalThis.__edge=(r)=>{logNow.push(r)}
const decisionFile=pathToFileURL(root+'/src/eleven/decisions.ts').href
registerHooks({load(url,ctx,next){
 const a=next(url,ctx)
 if(url!==decisionFile)return a
 const s=readFileSync(fileURLToPath(url),'utf8')
 const tag='x = beyond ? line - 1 : Math.min(x, line - 1)'
 const pre='let front = depth'
 assert.equal(s.split(tag).length,2);assert.equal(s.split(pre).length,2)
 const revised=s.replace(pre,'const rawX=x; '+pre).replace(tag,'globalThis.__edge({tick:view.tick,id:self.id,x,line,rawX,weight,room:Math.max(0,line-1-slide*forward-plan.line),depth,front,slide,forward,planLine:plan.line,half,role:role.duty,sign,beyond,adjustment,restart:!!restart}); '+tag)
 return {...a,source:revised}
}})
const {match,reference}=await import(modulePath)
assert.equal(hooks,1)
const norm=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const getId=e=>[e.kind,e.player,e.action].join('/')
const rounded=x=>Math.round(x*1e7)/1e7
function trial(seed,epsilon,copy=false) {
  let nudge=null
  const f=reference(seed)
  if(mode==='flip')f.homeDirection=-1
  if(mode==='swap')[f.teams[0].plan,f.teams[1].plan]=[f.teams[1].plan,f.teams[0].plan]
  globalThis.__onceForSensitivity=s=>{
    if(nudge||s.pending||s.restart||s.last?.action!=='pass'||s.last.kind!=='strike') return
    const {position:p,velocity:v}=s.ball
    const gap=Math.min(...s.boots.map(b=>norm(p,b))),speed=Math.hypot(v.x,v.y)
    if(gap<=1||speed<2)return
    const offset={x:-v.y/speed*epsilon,y:v.x/speed*epsilon}
    nudge={tick:s.tick,at:s.tick/20,pos:{...p},v:{...v},spin:{...s.ball.spin},gap,offset,last:s.last}
    if(!copy&&epsilon!==0){p.x+=offset.x;p.y+=offset.y}
    nudge.applied=norm(p,nudge.pos)
    assert.ok(Math.abs(nudge.applied-(copy?0:Math.abs(epsilon)))<1e-13)
  }
  const frames=[],events=[],digests=[]
  const stream=createHash('sha256')
  for(const obj of match(f,{seconds:24})){
    const frame=obj.frame,t=frame.tick
    const h=sha(JSON.stringify(obj))
    stream.update(h)
    digests.push(h)
    events.push(...obj.events)
    if(copy&&nudge&&nudge.tick===t){
      frame.ball.x+=nudge.offset.x
      frame.ball.y+=nudge.offset.y
      assert.ok(norm(frame.ball,nudge.pos)>.00099)
      frame.ball={...nudge.pos}
    }
    frames.push(frame)
    if(nudge&&t>=nudge.tick+240)break
  }
  const complete=!!nudge && frames.at(-1).tick===nudge.tick+240
  return {seed,epsilon,nudge,complete,frames,digests,events,stream:stream.digest('hex')}
}
function eventDiff(a,b,t0,final){
  function relevant(e){return (e.kind==='touch'||e.kind==='strike')&&e.time>=t0&&e.time<=final}
  const p=a.filter(relevant),q=b.filter(relevant)
  for(let j=0;j<Math.max(p.length,q.length);j++){
    const d=p[j],e=q[j]
    if(d&&e&&getId(d)===getId(e))continue
    if(!d||!e){
      const r=d||e
      return {code:r.time>=final-.05?'censored':'count',t:r.time-t0,original:d?getId(d):null,other:e?getId(e):null}
    }
    return {code:'identity',t:Math.max(d.time,e.time)-t0,original:getId(d),other:getId(e)}
  }
  return {code:'same'}
}
function compare(a,b){
  assert.equal(a.complete,b.complete)
  const start=a.nudge.tick
  for(const k of ['tick','pos','v','spin','gap','last'])assert.deepEqual(a.nudge[k],b.nudge[k])
  assert.deepEqual(a.digests.slice(0,start),b.digests.slice(0,start))
  assert.equal(a.frames.length,b.frames.length)
  assert.notEqual(a.digests[start],b.digests[start])
  const result={dt:b.epsilon,applied:b.nudge.applied,digest:b.stream}
  const record=(label,delta,id,t,x)=>{if(result[label]===undefined)result[label]={s:t,who:id,delta:rounded(delta),...x}}
  let last=0
  const chart=[]
  for(let i=start;i<a.frames.length;i++){
    const f=a.frames[i],g=b.frames[i],t=(i-start)/20
    if(a.digests[i]!==b.digests[i])last=t
    const gap=norm(f.ball,g.ball)
    if(gap>.01)record('ballCm',gap,null,t)
    if(gap>1)record('ballM',gap,null,t)
    let max=0
    for(let j=0;j<22;j++){
      const x=f.players[j],y=g.players[j],u=f.intents[j],v=g.intents[j]
      assert.equal(x.id,y.id)
      const sep=norm(x,y),tar=norm(u.target,v.target)
      if(i===start)assert.equal(sep,0)
      max=Math.max(max,sep)
      if(sep>.01)record('bodyCm',sep,x.id,t)
      if(sep>1)record('bodyM',sep,x.id,t)
      if(tar>.01)record('targetCm',tar,x.id,t,{a:u.action,b:v.action,body:sep,ball:gap})
      if(u.action!==v.action)record('action',tar,x.id,t,{a:u.action,b:v.action,body:sep,ball:gap})
    }
    if((i-start)%10===0)chart.push([t,gap,max])
  }
  result.lastDifferent=last
  result.endSameAtSamples=last<12
  result.event=eventDiff(a.events,b.events,start/20,start/20+12)
  result.checkpoints=chart
  return result
}
for(const seed of nums.map(Number)){
 const entry=JSON.parse(readFileSync(d+'sensitivity-'+set+'-'+mode+'-'+seed+'.json'))
 const dest=d+'edge-'+set+'-'+mode+'-'+seed+'.json'
 assert.ok(!existsSync(dest))
 const bundle=[], evidence=[]
 function read(e,digest){
   logNow=[]
   const a=trial(seed,e)
   assert.equal(a.stream,digest)
   if(e===0||e===41e-9)evidence.push({dt:e,digest,calls:logNow})
   const logs=new Map(logNow.map(v=>[v.tick+'-'+v.id,v]))
   return {a,logs}
 }
 const A=read(0,entry.digest)
 for(const plan of entry.rows){
  const B=read(plan.dt,plan.digest)
  if(!plan.targetCm){bundle.push({dt:plan.dt,none:true});continue}
  const tick=entry.nudge.tick+Math.round(plan.targetCm.s*20)
  const id=plan.targetCm.who
  const take=({a,logs})=>{
    const f=a.frames[tick]
    const j=f.players.findIndex(q=>q.id===id)
    const r=logs.get(tick+'-'+id)
    if(r&&r.line!==undefined){r.excess=r.x-(r.line-1);r.withoutFix=r.excess>0}
    return {p:f.players[j],aim:f.intents[j],calculation:r}
  }
  const original=take(A),other=take(B)
  const gap=norm(original.aim.target,other.aim.target)
  bundle.push({seed,tick,id,dt:plan.dt,gap,original,other})

 }
 const log=gzipSync(JSON.stringify(evidence))
 writeFileSync(dest+'.audit.gz',log,{flag:'wx'})
 console.log(set,seed,mode,evidence.map(a=>a.calls.length),log.length)
 writeFileSync(dest,JSON.stringify({audit:sha(log),source:sha(readFileSync(fileURLToPath(import.meta.url))),bundle},null,1)+'\n',{flag:'wx'})
}
