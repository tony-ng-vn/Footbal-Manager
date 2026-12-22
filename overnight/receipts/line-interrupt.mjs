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
const brain=pathToFileURL(root+'/src/small-match/player.ts').href
let count=0,list=[],goal=null
globalThis.__compare=(b,me,p,time)=>{
 if(b.tick!==goal.tick||b.self.id!==goal.id)return
 list.push({me,p,time,earlier:time<me.time,equal:me.time===time,precedence:p.id<b.self.id})
}
registerHooks({load(u,c,next){
 const raw=next(u,c)
 if(u!==brain)return raw
 const token="if (time < me.time || (time === me.time && p.id < self.id)) return support(belief)"
 const s=readFileSync(fileURLToPath(brain),'utf8')
 assert.equal(s.split(token).length,2)
 count++
 return {...raw,source:s.replace(token,'globalThis.__compare(belief,me,p,time); '+token)}
}})
const {match,reference}=await import(modulePath)
assert.equal(hooks,1); assert.equal(count,1)
const norm=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const getId=e=>[e.kind,e.player,e.action].join('/')
const rounded=x=>Math.round(x*1e7)/1e7
function trial(seed,epsilon,copy=false) {
  let nudge=null,current=null; list=[]
  const observe=(b,i)=>{if(b.self.id===goal.id&&b.tick===goal.tick)current=structuredClone({b,i})}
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
  for(const obj of match(f,{seconds:24,observe})){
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
  return {seed,epsilon,current,list,stream:stream.digest('hex')}
}
const filename=d+'line-interrupt.json'
assert.ok(!existsSync(filename))
const seed=9877005
assert.equal(mode,'swap')
const story=JSON.parse(readFileSync(d+'edge-line-swap-9877005.json'))
const audit=JSON.parse(readFileSync(d+'sensitivity-line-swap-9877005.json'))
const t=story.bundle[0]
assert.equal(t.id,'home-10')
goal={tick:t.tick,id:t.id}
const cases=[0,41e-9,-41e-9,1e-5,.001].map((dt,j)=>{
 const r=trial(seed,dt)
 assert.equal(r.stream,j===0?audit.digest:audit.rows[j-1].digest)
 const i=r.current.i
 if(j<2)assert.deepEqual(JSON.parse(JSON.stringify(i)),(j?t.other:t.original).aim)
 console.log(j,dt,goal.tick,i.reason,r.list.map(m=>[m.p.id,m.time-m.me.time]).sort((a,b)=>a[1]-b[1]).slice(0,2))
 return r
})
writeFileSync(filename,JSON.stringify({seed,goal,hash:sha(readFileSync(fileURLToPath(import.meta.url))),cases})+'\n',{flag:'wx'})
