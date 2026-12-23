// This module accepts one actor's current belief and body only.
// The caller issues one decision each six physics steps.
import assert from 'node:assert/strict'
import { lab } from './archive.mjs'

export function gate(self) {
  const {motion} = lab.gait
  const {peak,available} = lab.response
  const check = [-6,0,6].map(delta=>{
    const phase=(self.phase+self.cadence*(peak+delta)*(1/120))%1
    const boots=lab.controller.sampleBoots(motion,{...self,phase,boots:[{},{}]})
    return {ms:1000*(peak+delta)/120,plant:boots.map(b=>!!b.plant),
      clearanceMm:boots.map(b=>b.clearance*1000)}
  })
  const eligible=[0,1].filter(i=>available(self,i))
  assert.deepEqual(eligible,[0,1].filter(i=>check.every(c=>!c.plant[i] && c.plant[1-i])))
  return {eligible,check}
}

export function controller(mode) {
  assert(['zero','once','retry','confirm','envelope'].includes(mode))
  let action = lab.response.response(mode==='envelope')
  let previous
  return (self,ordinary,k,percept) => {
    // Timing's phase difference uses the last complete decision interval.
    // Transfer advances phase on the match clock but its default forecast
    // uses Body Lab cadence. The second forecast can veto, never grant.
    const measured = previous===undefined?null:((self.phase-previous+1)%1)*20
    if (!(k%6)) previous=self.phase
    const receive=mode!=='zero' && percept?.receive
    const sample = action(self,ordinary,k,percept?.ball,receive?'receive':undefined)
    if (mode==='zero') assert.equal(sample.boots,ordinary)
    if (sample.attempt) {
      const approval=gate(self)
      assert.equal(sample.attempt.foot,approval.eligible[0]??null)
      Object.assign(sample.attempt,{tick:k/6,track:percept.ball,phase:self.phase,cadence:self.cadence,
        self:[self.x,self.y,self.vx,self.vy,self.facing],...approval})
      // A refused, unlaunched command has no movement state to discard.
      // Reopen only its request latch. A launched action is never reset.
      if (mode==='confirm' && sample.attempt.foot!==null) {
        const projected=measured===null?null:gate({...self,cadence:measured})
        const proposed=sample.attempt.foot
        Object.assign(sample.attempt,{measured,projected,proposed})
        if (!projected?.eligible.includes(proposed)) {
          assert.equal(sample.boots,ordinary)
          sample.attempt.foot=null
        }
      }
      if ((mode==='retry' || mode==='confirm') && sample.attempt.foot===null)
        action=lab.response.response()
    }
    return sample
  }
}
