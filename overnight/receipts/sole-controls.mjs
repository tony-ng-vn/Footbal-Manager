import assert from 'node:assert/strict'
import {bound} from './sole-bound.mjs'
const edges=[[0,1],[1,2],[2,0]]
const shift=(v,x,y,z)=>v.map(p=>({x:p.x+x,y:p.y+y,z:p.z+z}))
const m=[{x:0,y:0,z:0},{x:.11,y:0,z:.02},{x:.02,y:.08,z:0}]
const test=(a,b,h,e)=>{const r=bound(a,b,edges,h);assert.ok(Math.abs(r.bound-e)<1e-10,JSON.stringify(r));if(e===0)assert.deepEqual(r.axis,[0,0]);return r}
assert.ok(test(m,m,.003,0).count)
test(m,m.map(p=>({x:p.z,y:p.y,z:-p.x})),.003,0)
test(m,shift(m,.003,0,.004),.003,.005)
test(m,shift(m,-.003,0,-.004),.003,.005)
const air=shift(m,0,.01,0)
assert.equal(test(air,shift(air,1,0,0),.003,0).count,0)
const rock=[{x:0,y:0,z:0},{x:.11,y:.006,z:0},{x:.03,y:.015,z:.05}]
const next=rock.map((p,i)=>({...p,x:p.x+(i===1?-.004:.004)}))
test(rock,next,.003,0)
test(rock,next,.0015,.002)
const end=next.map((p,i)=>({...p,y:i===1?0:.006}))
test(rock,end,.003,0)
const flat=rock.map(p=>({...p,y:0}))
test(flat,flat.map((p,i)=>({x:p.x+[.008,-.003,-.003][i],y:p.y,z:p.z+[0,.002,-.002][i]})),.003,0)
// Arbitrary synthetic translations. Rotate the displacement and shift the base.
for(let i=0;i<128;i++){
  const a=shift(m,.2*i,0,-.8*i),alpha=i*.37
  test(a,shift(a,.005*Math.cos(alpha),0,.005*Math.sin(alpha)),.003,.005)
}
console.log('OK 137 synthetic checks')
