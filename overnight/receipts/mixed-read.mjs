// Record the real velocities of the ball on the two sides of the same kick.
// This hook copies three numbers at an impulse. No extra input to the player.
import {registerHooks} from 'node:module'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const base=fileURLToPath(new URL('.',import.meta.url))
const src=pathToFileURL(process.cwd()+'/src/').href
const head='fa0d8af952a83b95c6d4e3617247448be6d6aa90'
assert.equal(execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim(),head)
assert.equal(execFileSync('git',['diff','--name-only','HEAD','--','src'],{encoding:'utf8'}),'')
const sha=b=>createHash('sha256').update(b).digest('hex')
const hook=src+'small-match/rules/contact.ts'
let n=0,bag=[]
globalThis.__mixHit=(id,x,y,before,after,fraction)=>{
  const triple=q=>[q.x,q.y,q.z]
  bag.push({id,x,y,before:triple(before),after:triple(after),fraction})
}
registerHooks({load(url,ctx,next){
 const a=next(url,ctx)
 if(url!==hook)return a
 const mark='contacts.push({ index, incident, prepared: loaded'
 const s=readFileSync(fileURLToPath(url),'utf8')
 assert.equal(s.split(mark).length,2);n++
 return {...a,source:s.replace(mark,'if(strike)globalThis.__mixHit(players[index].id,x,y,incident.velocity,ball.velocity,elapsed); '+mark)}
}})
const {match,reference}=await import(src+'eleven/match.ts')
const [arm,...args]=process.argv.slice(2)
assert.ok(['base','flip','swap'].includes(arm)&&args.length&&args.length<=6)
const number=q=>Number.isFinite(q)
for(const seed of args.map(Number)){
 assert.ok([83167,2201,2202,2203,2204,2205].includes(seed))
 const code=seed+(arm==='base'?'':'-'+arm)
 const dest=base+'mixed-'+code+'.json.gz'
 assert.ok(!existsSync(dest),'previous result '+code)
 const packed=readFileSync(base+'run-cues'+code+'.json.gz')
 const {digest,reads}=JSON.parse(gunzipSync(packed))
 assert.equal(sha(packed),JSON.parse(readFileSync(base+'run-sim'+code+'.json')).sha256)
 const config=reference(seed)
 const [a,b]=config.teams
 if(arm==='flip')config.homeDirection=-1
 else if(arm==='swap')[a.plan,b.plan]=[b.plan,a.plan]
 const wanted=new Map(), key=(t,id)=>t+'-'+id,events=[]
 for(const r of reads){
   r.glimpses=[]
   for(let i=0;i<=3;i++){
     const k=key(r.k+i,r.actor)
     assert.ok(!wanted.has(k))
     wanted.set(k,{r,index:i})
   }
 }
 function observe(b,i){
   const q=wanted.get(key(b.tick,b.self.id))
   if(!q)return
   const {r,index}=q,p=b.ball
   const row=r.route[index+8]
   assert.equal(b.tick,r.k+index)
   assert.equal(index,r.glimpses.length)
   if(row)assert.deepEqual([b.tick,i.action,p?.age??null,p?.x??null,p?.y??null],[row[0],row[1],...row.slice(10,13)])
   const target=i.target
   r.glimpses.push({tick:b.tick,action:i.action,x:b.self.x,y:b.self.y,vx:b.self.vx,vy:b.self.vy,
     target:[target.x,target.y],room:i.reason.startsWith('Let the ball'),sight:p?[p.x,p.y,p.vx,p.vy,p.age]:null})
 }
 bag=[]
 for(const s of match(config,{seconds:300,observe}))events.push(...s.events)
 assert.equal(n,1)
 assert.equal(sha(JSON.stringify(events)),digest)
 const rows=reads.map(r=>{
    const {actor,passer,time,release,k,e,start,glimpses}=r
    assert.equal(glimpses.length,4)
    const hits=bag.filter(h=>h.id===passer&&h.x===start[0]&&h.y===start[1])
    // Stationary restarts can repeat exactly. Link by occurrence, not geometry alone.
    const same=events.filter(t=>t.kind==='strike'&&t.player===passer&&t.position.x===start[0]&&t.position.y===start[1])
    assert.equal(hits.length,same.length)
    const ix=same.findIndex(t=>t.time===release)
    assert.ok(ix>=0)
    const h=hits[ix],evt=same[ix]
    assert.equal(evt.action,'pass')
    assert.equal(evt.decisionTick,k)
    assert.equal(evt.speed,Math.fround(Math.hypot(...h.after)))
    assert.ok([...h.before,...h.after].every(number))
    const sub=120*(release-k/20)-h.fraction
    assert.ok(Math.abs(sub-Math.round(sub))<1e-8)
    const other=events.filter(t=>(t.kind==='touch'||t.kind==='strike')&&t.decisionTick===k&&t.time<=release&&t!==evt)
    return {actor,passer,time,release,k,e,start,glimpses,named:r.launch.named,prior:other.length,impact:h}
 })
 writeFileSync(dest,gzipSync(JSON.stringify({seed,arm,digest,rows})),{flag:'wx'})
 console.log(code,rows.length,digest.slice(0,12))
}
