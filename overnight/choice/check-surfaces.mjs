// Reviewer check after packaging. No browser. Verify all 22 players rather
// than only Sol and Dale, in both timeline directions and two levels of detail.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const load=rel=>import(pathToFileURL(resolve(rel)))
const html=readFileSync(new URL('See the decision.html',import.meta.url),'utf8')
assert.equal(createHash('sha256').update(html).digest('hex'),'35eb659dacf78a056ec6a8345bde7b01f0bf08ba25f7c25b41b24da5f520acad')
const code=html.split('<script type="module">')[1].split('</script>')[0]
const api=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const payload=html.split('id="recording">')[1].split('</script>')[0]
const p=api.open(await api.decode(payload))
const {unpainted}=await load('research/phase1/candidate/rig.mjs')
const {displayRadius}=await load('src/match-view/stage.ts')
const {gaps}=await load('research/contact/surface.ts')
const [w,h]=JSON.parse(readFileSync(new URL('checks/metal.json',import.meta.url))).inspections[0].pitch.map(Math.round)
const {cast,restore}=await unpainted()
const reference=new Map()
const matrices=new Float64Array(484*16)
const results=[]
let matched=0
try {
  for(const angle of ['close','wide']) {
    const camera=api.lens(p,w,h,angle)
    for(const j of angle==='close'?[0,1]:[1,0]) {
      const arm=p.arms[j]
      cast.prepare(arm.frames,false,{events:arm.allEvents,radius:displayRadius})
      const scan={angle,j,poses:0,shoes:0,maxRootError:0,meshSizes:new Set(),
        events:0,closestAtImpulse:Infinity,farthestAtImpulse:-Infinity,
        anyOverlapWithoutImpulse:0,over5mmWithoutImpulse:0,byPlayer:{},worst:null,low:Infinity}
      const times=angle==='close'?p.times:p.times.toReversed()
      for(const time of times) {
        const state=api.sample(p,j,time)
        cast.update(state.pose,camera(time),h)
        cast.group.updateMatrixWorld(true)
        const impulses=arm.contacts.filter(e=>e.time===time)
        let offset=0
        for(const [i,m] of cast.group.children.entries()){
          const q=state.pose.players[i]
          assert(m.isSkinnedMesh && m.skeleton.bones.length===22)
          for(const bone of m.skeleton.bones) {
            matrices.set(bone.matrixWorld.elements,offset)
            offset+=16
          }
          scan.poses++
          scan.maxRootError=Math.max(scan.maxRootError,Math.hypot(q.x-m.position.x,q.y-m.position.z))
          scan.meshSizes.add(m.geometry.attributes.position.count)
          const shoes=gaps(m,state.pose.ball)
          scan.shoes+=shoes.length
          scan.low=Math.min(scan.low,...shoes.map(x=>x.low))
          const gap=Math.min(...shoes.map(x=>x.visible))
          const hits=impulses.filter(e=>e.player===q.id)
          if(hits.length) {
            scan.events+=hits.length
            scan.closestAtImpulse=Math.min(scan.closestAtImpulse,gap)
            scan.farthestAtImpulse=Math.max(scan.farthestAtImpulse,gap)
          } else if(gap<0) {
            scan.anyOverlapWithoutImpulse++
            if(gap<-.005) {
              scan.over5mmWithoutImpulse++
              scan.byPlayer[q.id]=(scan.byPlayer[q.id]??0)+1
              if(!scan.worst||gap<scan.worst.gap) scan.worst={time,id:q.id,gap}
            }
          }
        }
        assert.equal(offset,matrices.length)
        const key=j+'/'+time
        const hash=createHash('sha256').update(Buffer.from(matrices.buffer)).digest('hex')
        if(angle==='close') reference.set(key,hash)
        else {
          assert.equal(hash,reference.get(key),'Changed skeleton after zoom and reverse seek at '+key)
          matched++
        }
      }
      scan.meshSizes=[...scan.meshSizes].sort((a,b)=>a-b)
      assert.equal(scan.events,arm.contacts.length)
      assert.equal(scan.maxRootError,0)
      assert.equal(scan.poses,times.length*22)
      results.push(scan)
    }
  }
} finally {restore()}
console.log(JSON.stringify({w,h,matched,boneMatrices:matched*484,
  units:'Metres. Count each player once per shared instant. Any recorded impulse by that player at the instant exempts it from the overlap count. Camera detail can change triangles without changing bones. The check includes off-camera players.',results},null,2))
