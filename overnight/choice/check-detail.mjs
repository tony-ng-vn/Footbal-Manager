// Isolate changes in the boot triangles at exactly the 43 named impulse rows.
import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
const load=rel=>import(pathToFileURL(resolve(rel)))
const html=readFileSync(new URL('See the decision.html',import.meta.url),'utf8')
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
assert.equal(sha(html),'35eb659dacf78a056ec6a8345bde7b01f0bf08ba25f7c25b41b24da5f520acad')
const code=html.split('<script type="module">')[1].split('</script>')[0]
const api=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'))
const p=api.open(await api.decode(html.split('id="recording">')[1].split('</script>')[0]))
const {unpainted}=await load('research/phase1/candidate/rig.mjs')
const {displayRadius}=await load('src/match-view/stage.ts')
const {gaps}=await load('research/contact/surface.ts')
const {inspections}=JSON.parse(readFileSync(new URL('checks/metal.json',import.meta.url)))
const cameras=[]
for (const q of [inspections[0],inspections.at(-1)]) {
  const [w,h]=q.pitch.map(Math.round)
  for (const angle of ['close','high','wide']) cameras.push({w,h,angle,at:api.lens(p,w,h,angle)})
}
const {cast,restore}=await unpainted()
const contacts=[]
try {
  for(const [j,arm] of p.arms.entries()) {
    cast.prepare(arm.frames,false,{events:arm.allEvents,radius:displayRadius})
    for(const [i,e] of arm.events.entries()){
      if(!arm.contacts.includes(e)) continue
      const f=api.sample(p,j,e.time,i)
      assert.deepEqual([f.pose.ball.x,f.pose.ball.y],[e.position.x,e.position.y])
      let bones
      const values=[]
      for(const c of cameras){
        cast.update(f.pose,c.at(e.time),c.h)
        cast.group.updateMatrixWorld(true)
        const m=cast.group.children[p.index(e.player)]
        const hash=sha(Buffer.from(new Float64Array(m.skeleton.bones.flatMap(b=>b.matrixWorld.elements)).buffer))
        bones??=hash
        assert.equal(hash,bones)
        values.push(Math.min(...gaps(m,f.pose.ball).map(q=>q.visible)))
      }
      contacts.push({j,i,time:e.time,player:e.player,kind:e.kind,featured:arm.pair.includes(e),values})
    }
  }
} finally {restore()}
assert.equal(contacts.length,43)
const summaries=cameras.map(({w,h,angle},n)=>{
  const values=contacts.map(row=>row.values[n])
  const bad=contacts.filter(row=>Math.abs(row.values[n])>.005)
  return {w,h,angle,min:Math.min(...values),max:Math.max(...values),over5mm:bad.length,
    over5mmNamed:bad.filter(row=>row.featured).length,affected:bad.map(row=>[row.j,row.i,row.time,row.player])}
})
console.log(JSON.stringify({unit:'metres, indexed by camera order, negative for overlap',
  equalActorBonesPerContact:true,contacts:contacts.length,summaries,
  selected:contacts.filter(row=>row.featured||row.values.some(x=>Math.abs(x)>.005))},null,2))
