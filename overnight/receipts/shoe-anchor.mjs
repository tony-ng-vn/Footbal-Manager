// Compare the assumed 55 mm sphere with the actual surface of the same boot.
// This checks a stored candidate face at each instant. It does not certify a CCD event.
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const score=(x,y)=>x.reduce((a,n,j)=>a+n*y[j],0)
const minus=(x,y)=>x.map((n,j)=>n-y[j])
const plus=(x,y,w=1)=>x.map((n,j)=>n+y[j]*w)
const distance=(a,b)=>Math.hypot(...minus(a,b))
const scale=(x,a)=>x.map(n=>n*a)
const clamp=t=>Math.max(0,Math.min(1,t))
const unit=a=>scale(a,1/Math.hypot(...a))
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,score(unit(a),unit(b)))))*180/Math.PI
const zero=[0,0,0]
const digit=x=>Math.round(x*1e6)/1e6
function closest(point,triangle) {
  const [A,B,C]=triangle
  const choices=[...triangle]
  for(const [a,b] of [[A,B],[B,C],[C,A]]) {
    const v=minus(b,a)
    if(score(v,v)>0) choices.push(plus(a,v,clamp(score(minus(point,a),v)/score(v,v))))
  }
  const e=minus(B,A),f=minus(C,A),p=minus(point,A),s=score(e,e),t=score(f,f),h=score(e,f)
  const denom=s*t-h*h
  if(denom>0) {
    const u=(t*score(p,e)-h*score(p,f))/denom
    const v=(s*score(p,f)-h*score(p,e))/denom
    if(u>=0&&v>=0&&u+v<=1)choices.push(plus(plus(A,e,u),f,v))
  }
  return choices.sort((a,b)=>distance(point,a)-distance(point,b))[0]
}
const tri=[[0,0,0],[1,0,0],[0,1,0]]
for(const [point,expected] of [[[.4,.4,1],[.4,.4,0]],[[1,1,1],[.5,.5,0]],[[-2,-2,-1],zero],[[.5,0,-1],[.5,0,0]]]){
  assert.ok(distance(closest(point,tri),expected)<1e-11)
  assert.ok(distance(closest(point,tri.slice().reverse()),expected)<1e-11)
}
assert.ok(distance(closest([.25,2,0],[zero,zero,[1,0,0]]),[.25,0,0])<1e-12)
function skin(bind,key){
  let vertex=zero,weights=0
  for(const j of bind.joints){
    const [x,y,z]=minus(bind.p,j.rest),m=key.joints[j.key]
    assert.equal(m.length,16)
    const xyz=[0,1,2].map(i=>m[i]*x+m[i+4]*y+m[i+8]*z+m[i+12])
    weights+=j.weight;vertex=plus(vertex,xyz,j.weight)
  }
  assert.ok(Math.abs(weights-1)<1e-6)
  return vertex
}
const world=x=>[x.x,x.z,x.y]
const path=new URL('../skinned/stance/contact-witness.json',import.meta.url)
const blob=readFileSync(path),input=JSON.parse(blob)
let n=0,maxVertex=0,maxPoint=0
const rows=[]
for(const r of input.records){
  const {centre:c,event:m}=r
  const type=!m.incident?'miss':m.fraction===0?'overlap':'enter'
  if(type!=='miss'){
     assert.ok(distance(c,plus(world(m.incident.position),[0,input.radius,0]))<1e-10)
     assert.ok(Math.abs((m.k+m.fraction)*input.dt-m.time)<1e-10)
  }
  for(const [pose,b] of Object.entries(r.poses)){
    const triangles=b.keys.map(f=>b.bind.map((a,j)=>{
        const point=skin(a,f)
        n++;maxVertex=Math.max(maxVertex,distance(f.points[j],point))
        return point
    }))
    const k=b.keys[1]
    assert.equal(k.step,r.step)
    const point=closest(c,triangles[1])
    maxPoint=Math.max(maxPoint,distance(point,b.closestPoint))
    const gap=distance(point,c)-input.radius
    assert.ok(Math.abs(1e3*gap-b.gapMm)<1e-6)
    const implied=1000*(distance(c,k.target)-distance(point,c))
    const fromMarker=1000*(distance(c,k.marker)-distance(point,c))
    if(type==='enter'){
      const q=plus(world(m.start),minus(world(m.end),world(m.start)),m.fraction)
      assert.ok(distance(q,k.target)<1e-7)
    }
    rows.push({pose,type,wanted:r.swing,side:r.boot,station:r.part,lane:r.delivery,
      step:digit(r.step),gap:digit(gap*1000),implied:digit(implied),fromMarker:digit(fromMarker),
      centreMismatch:digit(1000*distance(k.marker,k.target)),
      localAngle:digit(angle(minus(c,point),minus(c,k.target)))})
  }
}
assert.ok(maxVertex<1e-10 && maxPoint<1e-8)
const bands={}
for(const key of ['implied','fromMarker']){
  const toes=rows.filter(x=>x.pose==='stride'&&x.type==='enter'&&x.station==='toe')
  assert.equal(toes.length,8)
  const lo=Math.min(...toes.map(t=>t[key])),hi=Math.max(...toes.map(t=>t[key]))
  bands[key]={lo,hi,best:(hi+lo)/2,worstAtBest:(hi-lo)/2,within2mm:hi-lo<=4}
}
const proof={source:createHash('sha256').update(blob).digest('hex'),inputMotion:input.digest,n,maxVertex,maxPoint,bands,rows}
const q=new URL('shoe-anchor.json',import.meta.url)
if(process.argv.includes('--save'))writeFileSync(q,JSON.stringify(proof,null,1)+'\n',{flag:'wx'})
else assert.deepEqual(proof,JSON.parse(readFileSync(q)))
console.log(n,maxVertex,maxPoint,bands)
