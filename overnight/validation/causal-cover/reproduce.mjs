import { registerHooks } from 'node:module'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
const file = name => pathToFileURL(process.cwd() + '/' + name).href
const read = name => JSON.parse(readFileSync(new URL('../../intent/run-review/'+name+'.json',import.meta.url)))
const witness = read('stock-dev-cover'), {negative} = read('audit')
const {id, cue, end, loss} = witness.info
const hash = value => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const {cover,timeline}=await import(file('research/phase1/validation/danger.ts'))
const {match,reference}=await import(file('src/eleven/match.ts'))
let frozen
const hook=registerHooks({load(url,ctx,next) {
 if(url!==file('src/eleven/match.ts')+'?frozen') return next(url,ctx)
 const src=readFileSync(new URL(url),'utf8')
 const tag='=> squadBrain(team,'
 assert.equal(src.split(tag).length,2)
 return {shortCircuit:true,format:'module-typescript',source:src.replace(tag, '=> wrapper(team,')+
  '\nlet wrapper = squadBrain\nexport function configure(w) { wrapper=w(squadBrain) }\n'}
}})
try { frozen=await import(file('src/eleven/match.ts')+'?frozen') } finally { hook.deregister() }
frozen.configure(brain=>(...args)=>{
 const make=brain(...args)
 return ()=>{
  const decide=make()
  let saved
  return sight=>{
   const next=decide(sight)
   if(sight.self.id!==id) return next
   if(sight.tick<cue) return saved=next
   assert.equal(saved.action,'support')
   return saved
  }
 }
})
const result={}
for(const [arm,play] of [['normal',match],['blind',frozen.match]]) {
 const prefix=createHash('sha256'), frames=[], events=[]
 let view,firstView,requested,delivered
 const observe=(v,i)=>{if(v.self.id===id){view=v;requested=i}}
 const points=[]
 for(const {frame,events:batch} of play(reference(2201),{seconds:end/20,observe})) {
  const t=frame.tick
  frames.push(frame)
  events.push(...batch)
  if(t<cue) prefix.update(JSON.stringify([frame,batch]))
  if(t===cue){
    prefix.update(JSON.stringify([frame.players,frame.boots,frame.ball,frame.restart,batch]))
    firstView=hash(view)
  }
  if(t<loss.tick)continue
  const j=frame.players.findIndex(p=>p.id===id),p=frame.players[j]
  delivered=frame.intents[j]
  const expected=negative[arm].data[t-loss.tick]
  assert.deepEqual([p.x,p.y,p.vx,p.vy,view.ball?.age??null,delivered.target,delivered.action],
   [...expected.position,...expected.velocity,expected.ballAge??null,expected.target,expected.action])
  if(t>=cue&&arm==='blind') assert.deepEqual(delivered,frames[cue-1].intents[j])
  if(t<=cue+6) points.push({t,viewAge:view.ball?.age,computed:requested.action,sent:delivered.action,
   target:delivered.target,position:[p.x,p.y],facing:p.facing,velocity:[p.vx,p.vy],ball:frame.ball})
 }
 const change=timeline(events,end).losses.find(l=>l.gain.time===loss.loss)
 const entry=cover(frames,change)
 const prefixHash=prefix.digest('hex')
 assert.equal(prefixHash,negative[arm].prefix)
 assert.equal(firstView,negative[arm].firstView)
 assert.deepEqual(entry,negative[arm].entry)
 result[arm]={prefixHash,firstView,entry,assisted:entry.gainMetres>0,points}
}
const delay=result.blind.entry.seconds-result.normal.entry.seconds
const falsePass=result.normal.assisted&&result.blind.assisted&&delay<=.2
console.log(JSON.stringify({cue,delay,falsePass,...result},null,2))
assert(falsePass)
if(process.argv.includes('--reject-blind')) assert.equal(falsePass,false,'Existing entry rule credited a runner ignoring the loss')
