// Additional check for all deliveries in the interactive plant view.
import { pathToFileURL } from 'node:url'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const from=(folder,name)=>import(pathToFileURL(process.cwd()+'/research/phase1/'+folder+'/'+name+'.mjs').href)
const {turf}=await from('feet','feet')
const {recording}=await from('skinned','recording')
const {subjects}=await from('release','plan')
const {lens,guide}=await from('release','lens')
const {edges,box}=await from('release','bounds')
const [file,output]=process.argv.slice(2),{data,digest}=recording(file)
const scenes=subjects(data,turf)
const receipt={digest,checks:0,intersections:0,fields:[],closest:[],issues:[]}
for (const [side,list] of Object.entries(scenes)) for (const [delivery,scene] of Object.entries(list)) {
  const bars=guide(scene.anchor,side)
  const positions=bars.slice(1).map(t=>scene.path(0).position.set(t.x,.0005,t.z))
  const corners=edges(bars)
  for (const [w,h] of [[512,464],[575,480],[390,221],[372,526],[320,167],[920,500],[300,740],[1440,280]]) {
    const c=lens('plant',side,w/h,null,null,scene.anchor,scene.run)
    const margin=box(corners,c,w,h).margin
    assert.ok(margin>0)
    const row={side,delivery,w,h,margin,nearestCentreMm:1e4,nearestCornerMm:1e4}
    const rays=[...positions,...corners].map(p=>({unit:p.clone().sub(c.position).normalize(),limit:p.distanceTo(c.position)}))
    for(let i=72*8;i<=109*8;i++) {
      const step=i/8, ball=scene.path(step).position
      const offset=ball.clone().sub(c.position)
      for (const [j,{unit,limit}] of rays.entries()) {
        const depth=Math.min(limit,Math.max(0,unit.dot(offset)))
        const distance=(Math.sqrt(Math.max(0,offset.lengthSq()-2*depth*unit.dot(offset)+depth*depth))-data.ballRadius)*1000
        const stat=j<9?'nearestCentreMm':'nearestCornerMm'
        row[stat]=Math.min(row[stat],distance)
        receipt.checks++
        if (distance<=0) {
          receipt.intersections++
          if (receipt.issues.length<5) receipt.issues.push({side,delivery,w,h,step,j,distance})
        }
      }
    }
    receipt.fields.push(row)
  }
}
receipt.closest=receipt.fields.reduce((a,b)=>a.nearestCentreMm<b.nearestCentreMm?a:b)
writeFileSync(output,JSON.stringify(receipt,null,2)+'\n',{flag:'wx'})
console.log(receipt.checks,'rays',receipt.intersections,'obstructed',receipt.closest,receipt.issues)
assert.equal(receipt.intersections,0)
