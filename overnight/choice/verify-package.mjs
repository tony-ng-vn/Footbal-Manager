// Read the delivered bytes with Node built-ins only. Do not execute the page.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
const raw=name=>readFileSync(new URL(name,import.meta.url))
const report=name=>JSON.parse(raw('checks/'+name+'.json'))
const sha=b=>createHash('sha256').update(b).digest('hex')
const digest=v=>sha(JSON.stringify(v))
const listing=readdirSync(new URL('.',import.meta.url))
const name='See the decision.html'
assert.deepEqual(listing.filter(f=>f.endsWith('.html')),[name])
const bytes=raw(name), html=bytes.toString(), hash=sha(bytes)
const build=report('proof-build'), primary=report('proof-primary'), source=report('source0')
const audit=report('metal'), rig=report('integrity'), delivered=report('patch-check')
assert.equal(hash,'35eb659dacf78a056ec6a8345bde7b01f0bf08ba25f7c25b41b24da5f520acad')
assert.equal(bytes.length,build.bytes)
const code=html.split('<script type="module">')[1].split('</script>')[0]
const data=Buffer.from(html.split('id="recording">')[1].split('</script>')[0],'base64')
const strip=JSON.parse(gunzipSync(data))
assert.equal(sha(code),build.moduleSha256)
assert.equal(sha(data),build.payload)
assert.equal(build.payload,source.payload)
assert.deepEqual([strip.seed,strip.team,strip.key,strip.from,strip.to,strip.actor,strip.first.intent,
  strip.hz,strip.rate,strip.start,strip.end,strip.roster.length],[83167,0,'direct',.32,.65,'home-10',215,20,120,191,249,22])
const decision=strip.first.intent-strip.start
const [a,b]=strip.sides
assert.deepEqual(a.strip.slice(0,216),b.strip.slice(0,216))
assert.deepEqual(a.samples.slice(0,decision*6+1),b.samples.slice(0,decision*6+1))
assert.deepEqual(a.views.slice(0,decision),b.views.slice(0,decision))
for(const field of ['self','gaze','tracks','ball']) assert.deepEqual(a.views[decision][field],b.views[decision][field])
assert.deepEqual([a.views[decision].receiver,b.views[decision].receiver],['home-2','home-8'])
assert.deepEqual([a.views[decision].swing,b.views[decision].swing],[11,0])
assert.equal(digest(a),source.repeated)
const moments=[]
for(const [j,arm] of strip.sides.entries()){
  const recorded=source.branches[j]
  assert.equal(strip.streams[j],recorded.stream)
  assert.equal(digest(arm.events),recorded.eventHash)
  assert.equal(digest(arm.views),recorded.privateHash)
  assert.equal(digest(arm.samples),recorded.fullPrecisionHash)
  assert.deepEqual(arm.misses,recorded.misses)
  const pair=arm.events.filter(e=>e.decisionTick>=215&&['strike','touch'].includes(e.kind)).slice(0,2)
  assert.deepEqual(pair,recorded.firstTwo)
  moments.push(...pair.map(e=>[j,e.time,e.kind,e.player]))
  const packed=Buffer.alloc(349*23*6)
  let i=0
  for(const row of arm.samples) {
    function unit(value,scale){i=packed.writeInt16LE(Math.round(value*scale),i)}
    unit(row[0],500);unit(row[1],500);unit(row[2],10000)
    for(let k=3;k<row.length;k+=5) {
      unit(row[k],500);unit(row[k+1],500)
      unit(Math.atan2(Math.sin(row[k+2]),Math.cos(row[k+2])),10000)
    }
  }
  assert.equal(i,packed.length)
  assert.equal(sha(packed),recorded.stepHash)
}
assert.deepEqual(moments,[[0,10.903850262852723,'strike','home-10'],[0,11.525,'touch','away-8'],
  [1,11.072421484800461,'touch','away-8'],[1,11.330859450570715,'touch','home-10']])
assert(b.events.some(e=>e.kind==='control'&&e.player==='away-8'&&e.time===11.033333333333333))
const proofs=[primary,report('proof-control'),report('proof-away')]
for(const [n,proof] of proofs.entries()){
  const input=report('source'+n)
  assert.equal(proof.module,sha(code))
  assert.equal(proof.payload,input.payload)
  assert.equal(proof.events,proof.restoredEvents)
  assert.equal(proof.exactSwitches,2*proof.times)
  assert.equal(proof.rejected.length,6)
  assert.equal(proof.maxEventOffsetM,0)
  assert.deepEqual(proof.stepEventDifferences,[])
  assert.deepEqual(proof.failures,[])
  const plain=rig.checks.filter(q=>q.i===n)
  assert.deepEqual(input.branches.map(q=>q.stream),plain.map(q=>q.direct))
}
assert.deepEqual(proofs[1].labels.map(row=>row.slice(1,3)).slice(0,2),proofs[1].labels.map(row=>row.slice(1,3)).slice(2))
assert.notEqual(proofs[2].labels[1][2],proofs[2].labels[3][2])
for(const proof of [build,...proofs,audit,rig,report('regenerated')]) assert.equal(proof.htmlSha256,hash)
assert(audit.closed && audit.isolated && audit.offline && audit.finalUrlLocal)
assert.match(audit.gpu.renderer,/Apple.*Metal/)
assert.deepEqual([audit.scene.players,audit.scene.bones,audit.scene.balls,audit.scene.canvases],[22,484,1,1])
assert.deepEqual([...audit.issues,...audit.errors,...audit.externals],[])
assert.equal(audit.inspections.length,23)
assert.equal(audit.stills.length,11)
for(const shot of audit.stills){
  const img=raw('stills/'+shot.name+'.jpg')
  assert.equal(img.length,shot.bytes)
  assert.equal(sha(img),shot.sha256)
  assert(audit.inspections.some(q=>q.side===shot.side&&q.time===shot.time))
}
for(const [j,t,kind,who] of moments) {
  const caption=(who==='home-10'?'Sol':'Dale')+(kind==='touch'?' touches':' strikes')
  assert(audit.inspections.some(q=>+q.side===j&&+q.time===t&&q.caption===caption))
  assert(audit.stills.some(q=>+q.side===j&&+q.time===t))
}
const full=raw('choice.patch'), delta=raw('choice-after-candidate.patch')
assert.equal(sha(full.subarray(0,full.length-delta.length)),'2229b05eca02ff3f4fadda3f88d706d28cdd19dec66a41ce63cac52c6974b224')
assert(full.subarray(full.length-delta.length).equals(delta))
for(const [path,meta] of Object.entries(delivered.patches)) {
  assert.equal(sha(raw(path)),meta.sha256)
  assert.equal(meta.toTree,delivered.tree)
  assert.equal(meta.fromTree,meta.reverseToTree)
}
const issue=report('discrepancy')
assert.equal(issue.early[0].before,issue.early[1].before)
assert.equal(issue.runs[0].values.length,8)
assert(issue.runs[0].values.every(q=>q.originalM<-.005&&q.packedM<-.005&&q.markerM>.09))
console.log(JSON.stringify({file:name,sha256:hash,bytes:bytes.length,moments,
  exactMapSteps:primary.steps,exactPrivateReadings:primary.privateViews,orderedEvents:primary.events,
  sharedModuleSituations:proofs.length,inspected:audit.inspections.length,verifiedStills:audit.stills.length,
  knownNonImpactOverlapsAbove5mm:issue.runs[0].values.length,patches:Object.keys(delivered.patches),
  executedPage:false},null,2))
