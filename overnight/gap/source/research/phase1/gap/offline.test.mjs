// Small negative probes on saved bytes. No presentation or game changes.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { checkPage, filename, modes } from './build.mjs'
import { sha, files, verify, length, subtract } from './inputs.mjs'
import { closest } from './geometry.mjs'
const read=name=>readFileSync(resolve(process.env.DIAGNOSTIC,name))
const report=JSON.parse(read('evidence.json'))
const page=read(filename).toString()
const images=Object.fromEntries(modes.map(k=>[k,read('checks/'+k+'.png')]))
const inspect=source=>checkPage(source,images,report.projection)

test('one incident with a passive request and complete incoming interval',()=>{
  const {incident:i,reference:r}=report
  assert.equal(i.time,(i.step+i.fraction)/120)
  assert.equal(i.time,6.050787320338174)
  assert.equal(i.receiveSwing,0)
  assert.equal(i.tick,121)
  assert.equal(i.player,'away-6')
  assert.equal(i.markers[0].gapMm,404.208848)
  assert(i.markers.every(m=>m.gapMm>0))
  assert.equal(r.intervals,162)
  assert.equal(r.travelError,0)
  assert.equal(r.originalTrialSha256,files['trial9.json'])
  assert.deepEqual(report.inputs,files)
  assert.throws(()=>verify('witness.json',Buffer.from('changed')),/Changed evidence/)
})
test('the solver disc, marker, rendered shoe and non-shoe can be distinguished',()=>{
  const {original:a,control:b}=report.cases
  assert.equal(a.gait.physical.shoeGapMm,396.421845)
  assert.equal(a.stock.physical.shoeGapMm,-.054336)
  assert.equal(a.stock.visibleShoeMm,-.00135)
  assert.equal(a.noEvents.physical.side,'Left')
  assert.equal(a.noEvents.physical.shoeGapMm,370.042495)
  assert.deepEqual(a.stock.shown,a.noEvents.shown)
  assert.deepEqual(a.stock.position,a.noEvents.position)
  for (const r of Object.values(a)) {
    const s=r.physical
    assert.equal(s.nearest.body.material,'socks')
    assert(s.nonShoeGapMm>s.shoeGapMm)
    assert.equal(s.nearest[s.side].material,'boots')
    assert.equal(s.counts.Left+s.counts.Right+s.counts.body,r.triangles)
    for (const face of Object.values(s.nearest)) {
      const q=closest(report.incident.ball,...face.triangle)
      assert(length(subtract(q.point,face.point))<1e-10)
    }
  }
  assert.equal(b.gait.player,'away-9')
  assert.equal(b.stock.time,8.520131916088214)
  assert.equal(b.gait.physical.side,'Left')
  assert.equal(b.stock.physical.side,'Right')
  assert.equal(b.gait.physical.shoeGapMm,269.009148)
  assert.equal(b.stock.physical.shoeGapMm,-.292988)
})
test('the page carries exactly the three checked frames and their verified dimensions',()=>{
  assert.equal(sha(page),report.html.sha256)
  assert.deepEqual(inspect(page),report.frames)
  const p=report.projection
  assert(p.basis[1][2]>0)
  assert(Math.abs(p.states.gait.projectedMm-p.states.gait.actualGapMm)<1e-6)
  assert.equal(p.pxPer100mm,40)
  assert(Math.abs(p.diameter-88)<1e-8)
  assert(p.worstInverseErrorPx<.1)
  assert(/id="stride" checked/.test(page) && !/id="empty" checked/.test(page))
  assert(page.includes('#stride:checked~* .empty,#empty:checked~* .stride {display:none}'))
  assert(page.includes('#guides:not(:checked)~.pair .scene>svg'))
})
test('added remote resource, swapped frame and an offset proxy each fail closed',()=>{
  assert.throws(()=>inspect(page.replace('</head>','<link rel="stylesheet" href="//example.invalid/x"></head>')))
  assert.throws(()=>inspect(page.replace('</main>','<img src="local.png"></main>')))
  assert.throws(()=>inspect(page.replace('</main>','<span onclick="null"></span></main>')))
  assert.throws(()=>inspect(page.replace(images.stock.toString('base64'),images.gait.toString('base64'))))
  const bad=page.replace(/matrix\(([^)]+)\)/,(_,s)=>{
    const values=s.split(' ').map(Number)
    values[4]+=1
    return 'matrix('+values.join(' ')+')'
  })
  assert.notEqual(bad,page)
  assert.throws(()=>inspect(bad))
})
