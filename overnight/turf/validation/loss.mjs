// Replay the lone timing-panel change and predetermined nearby controls.
import { pathToFileURL } from 'node:url'
import { hash } from 'node:crypto'
import assert from 'node:assert/strict'
const src=pathToFileURL(process.cwd()+'/src/').href
const { passOptions,passStart }=await import(src+'pass-scenarios.ts')
const { recordPossession,finishPossession }=await import(src+'possession.ts')
const { outcome }=await import(src+'timing-traces.ts')
const { TICK_HZ }=await import(src+'types.ts')
const { DT }=await import(src+'physics/types.ts')
const digest=o=>hash('sha256',JSON.stringify(o))
for (const mirror of [false,true]) for (const [wait,shift] of [[0,0],[2,0],[0,-.1],[0,.1]]) {
  const seed=9860124
  const start=passStart(seed,mirror)
  start.players.find(p=>p.id==='away-3').y+=(mirror?-1:1)*shift
  const plan=passOptions(wait,0)
  const log=recordPossession(start,plan)
  const end=log.at(-1)
  assert.deepEqual(end,finishPossession(start,plan))
  const touches=end.touches.map(t=>{
    const step=t.time/DT, tick=Math.floor(t.time*TICK_HZ)
    return {player:t.player,time:t.time,tick,substep:Math.floor(step)-tick*6,fraction:step%1,action:t.action,before:t.before,after:t.after}
  })
  const summary={seed,mirror,wait,shift,input:digest(start),endTick:end.frame.tick,control:end.control??'loose',...outcome(end),
    first:digest(end.touches[0]),touches}
  if (!mirror&&!wait&&!shift) {
    summary.history=log.map(s=>({tick:s.frame.tick,ball:digest(s.ball),players:digest(s.frame.players),intents:digest(s.decisions.map(d=>d.intent))}))
    summary.last=end.ball
  }
  console.log(JSON.stringify(summary))
}
