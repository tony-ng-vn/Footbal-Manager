// Reconstruct against already recorded readings rather than replaying the engine.
import {fileURLToPath} from 'node:url'
import fs from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const path=fileURLToPath(new URL('.',import.meta.url))
const data=name=>JSON.parse(fs.readFileSync(path+name))
const compressed=name=>JSON.parse(gunzipSync(fs.readFileSync(path+name)))
const norm=(x,y)=>Math.hypot(x,y)
const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,'mismatch '+a+' '+b)
const records=data('mixed.json')
function median(a) {
  const d=[...a].sort((x,y)=>x-y)
  return (d[Math.floor(d.length/2)]+d[Math.ceil(d.length/2)-1])/2
}
const report={}
for(const [arm,original] of Object.entries(records)) {
  const rows=[]
  for(const [name,n,hash,digest] of original.sources) {
    assert.match(name,/^mixed-\d+(-flip|-swap)?\.json\.gz$/)
    assert.equal(createHash('sha256').update(fs.readFileSync(path+name)).digest('hex'),hash)
    const observations=compressed(name)
    const file=compressed(name.replace('mixed-','run-cues'))
    assert.equal(digest,file.digest)
    assert.equal(observations.rows.length,file.reads.length)
    for(const r of file.reads){
      const seq=observations.rows.filter(s=>s.release===r.release&&s.actor===r.actor)
      assert.equal(seq.length,1)
      const q=seq[0]
      const prev=r.route[8],a=r.route[9],b=r.route[10]
      if(r.e-r.k<3 || q.prior || [prev,a,b].some(s=>s[10]!==0))continue
      const [dx,dy]=q.impact.after, [ux,uy]=q.impact.before, speed=norm(dx,dy)
      const z=r.release*20-r.k
      assert.ok(z>=-1e-7&&z<=1.0000001&&speed>0)
      // Displacements derived from sightings on an earlier independent engine run.
      const x=20*(a[11]-prev[11]), y=20*(a[12]-prev[12])
      const X=20*(b[11]-a[11]), Y=20*(b[12]-a[12])
      const old=norm(dx-x,dy-y),later=norm(dx-X,dy-Y)
      const extra=norm(x-dx-(ux-dx)*z,y-dy-(uy-dy)*z)
      const project=m=>((m[7]-m[2])*dx+(m[8]-m[3])*dy)/speed
      rows.push({old,later,extra,z,first:project(a),second:project(b),want:a[1],name:r.actor===r.launch.named})
    }
  }
  const subset=(list,which)=>{
    const ref=original.stats[which]
    assert.equal(ref.n,list.length)
    assert.equal(ref.closes,list.filter(r=>r.later<r.old).length)
    assert.equal(ref.withinHalf,list.filter(r=>r.extra<.5).length)
    for(const [id,map] of [['firstErr','old'],['secondErr','later'],['mixError','extra'],['target1','first'],['target2','second']]) {
      close(ref.med[id],median(list.map(r=>r[map])),5.1e-7)
    }
  }
  subset(rows,'all')
  subset(rows.filter(r=>r.name),'named')
  subset(rows.filter(r=>!r.name),'rest')
  const last=rows.filter(r=>r.z>=.75)
  subset(last,'last')
  assert.equal(last.filter(r=>r.want==='receive').length,0)
  report[arm]={paired:rows.length,late:last.length}
}
// Two very different reception outcomes, neither proving that phase caused the outcome.
for(const [file,v0,v1,firstWay] of [['83167-home-7',8.524708,14.487811,'receive'],['9886000-27',.09249,6.786,'support']]){
 const r=data('../runline/clips/'+file+'.json')
 const e=r.films.stock.events[0]
 const two=r.films.stock.frames.filter(s=>s[0]===r.tick+1||s[0]===r.tick+2)
 assert.equal(two.length,2)
 const speeds=two.map(a=>norm(a[16],a[17]))
 close(speeds[0],v0,.001)
 close(speeds[1],v1,.002)
 assert.equal(two[0][21],firstWay)
 console.log(file,e.time,50*(e.time*20-r.tick),speeds.map(x=>x.toFixed(4)),two.map(s=>s[21]))
}
console.log(report)
