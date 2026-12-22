import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { hash } from './archive.mjs'

export function save(label,value) {
  assert(/^[a-z0-9-]+$/.test(label))
  const path=join(process.env.S,'results',label+'.json')
  const data=JSON.stringify(value,null,2)+'\n'
  if (process.argv.includes('--check')) assert.ok(readFileSync(path,'utf8')===data,'Changed '+label)
  else writeFileSync(path,data,{flag:'wx'})
  console.log(label,hash(value))
}

export function measured(x,launch) {
  const j=x.ids.indexOf(launch.player)
  const read=t=>x.decisions[t].views[j].ball
  const tick=launch.tick, b=read(tick)
  assert.equal(b.age,0)
  assert.equal(x.decisions[tick].intents[j].action,'receive')
  let prior=tick-1
  while (prior>=0 && read(prior)?.age!==0) prior--
  assert(prior>=0 && tick-prior<=5,'A launch must have a verifiable prior observation')
  const last=read(prior)
  const dt=(tick-prior)/20
  const derived=[(b.x-last.x)/dt,(b.y-last.y)/dt]
  const residual=Math.hypot(derived[0]-b.vx,derived[1]-b.vy)
  assert(residual<1e-10)
  return {actor:launch.player,prior,tick,previous:[last.x,last.y],current:[b.x,b.y],
    derived,reported:[b.vx,b.vy],residual}
}

export function brief(r) {
  const s=r.firstSurface,m=r.firstMarker
  return {mode:r.mode,actor:r.cut?.player??r.end.player,intervals:r.checked,
    requests:r.attempts.length,launches:r.launches.map(l=>[l.player,l.tick,l.foot]),
    shoeCut:r.cut?.shoe.mm??null,markerCut:r.cut?.marker.mm??null,
    end:r.end?.time,shoeEnd:r.end?.shoe.mm,markerEnd:r.end?.marker.mm,
    surface:s && {player:s.player,side:s.side,region:s.region,time:s.time,reason:s.reason,
      oppositeHeld:s.support?.other.held,closing:s.closing,normal:s.normal},
    marker:m && {player:m.player,side:m.side,part:m.part,time:m.time,reason:m.reason},
    warning:r.warning,roots:r.rootBallHash,private:r.privateHash,motion:r.motionHash}
}
