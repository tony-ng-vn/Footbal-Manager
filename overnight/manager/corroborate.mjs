import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const get = file => JSON.parse(readFileSync(process.env.O+'/'+file))
const proof = get('evidence.json'), play = proof.cases[0]
const second = get('checks/alternate.json').result.find(r=>r.seed===9898021)
const crosschecks=[]
for (const job of ['pilot','early']) {
  const bytes=readFileSync(process.env.R+'/touch-branches-'+job+'.json')
  const {patch,script,data:q}=JSON.parse(bytes)
  assert.equal(patch,proof.joint)
  assert.equal(script,'f1b4563333f9e37ab98b503faa739013ef94222abfe322387e6bd12bf1e0d0c4')
  const c = job==='pilot'?play:second.checks[0]
  const rows = Object.fromEntries(q.data.map(d=>[d.label,d]))
  const streams = job==='pilot'?play.branches.map(b=>b.stream):[second.reference,c.stream]
  assert.equal(q.frame,c.first.intent)
  assert.equal(q.motor,c.first.motor)
  assert.equal(q.who,c.actor)
  const pair=[rows.base,rows.all]
  assert.deepEqual(pair.map(r=>r.hash),streams)
  const out={job,source:createHash('sha256').update(bytes).digest('hex'),actor:q.who,first:q.frame,motor:q.motor}
  if(job==='pilot'){
    out.scores=pair.map((row,j)=>{
      const b=play.branches[j]
      assert.deepEqual(row.contacts.slice(0,2),b.contacts)
      const scores=row.scores.filter(s=>s.tick===q.frame)
      const best=scores.reduce((p,q)=>p.total>q.total?p:q)
      assert.equal(best.id,b.choice.receiver)
      assert.deepEqual(best.aim,b.choice.aim)
      assert.equal(best.benefit,b.choice.benefit)
      assert(Math.abs(best.total-(best.benefit-best.cost-5*best.risk))<1e-12)
      return best
    })
    assert.deepEqual(rows.firstOnly.contacts.slice(0,2),play.branches[1].contacts)
    out.matchedContacts=4
    out.supplementalFirstOnlyMatchesEditedPair=true
  }else{
    assert.deepEqual(pair.map(r=>r.contacts[0].time),c.choiceContacts)
    assert.equal(rows.firstOnly.hash,rows.all.hash)
    assert.equal(rows.motionOnly.hash,rows.base.hash)
    out.firstContacts=c.choiceContacts
    out.supplementalFirstOnlyEqualsEdited=true
    out.supplementalMotionOnlyEqualsBaseline=true
  }
  crosschecks.push(out)
}
console.log(JSON.stringify({method:"Read-only cross-check against supplied data. No cue or modified simulation used by the delivered replay.",crosschecks},null,2))
