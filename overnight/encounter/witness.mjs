import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { Ray, Vector3, Box3 } from 'three'
const use = file=>import(pathToFileURL(resolve(process.env.R,file.endsWith('.ts')?file:file+'.mjs')))
const {actor}=await use('actor')
const {arm}=await use('../../../src/body/kit.ts')
const {Surface}=await use('../../../src/body/surface.ts')
const {duel}=await use('duel')
const {turn,design,A,B}=await use('design')
function setup(side) {
 const m=actor(), s=new Surface()
 arm(s, side, side==='Left'?1:-1)
 m.mesh.geometry=s.geometry()
 return m
}
function triangles(m){
 const mesh=m.mesh, points=[]
 for(let i=0;i<mesh.geometry.attributes.position.count;i++) points.push(mesh.getVertexPosition(i,new Vector3()).applyMatrix4(mesh.matrixWorld))
 const inds=mesh.geometry.index.array
 const tris=[]
 for(let i=0;i<inds.length;i+=3){
  const vs=[0,1,2].map(j=>points[inds[i+j]])
  tris.push({vs,box:new Box3().setFromPoints(vs)})
 }
 return tris
}
const ray=new Ray(), d=new Vector3(), v=new Vector3()
function cut(a,b){
 for(let i=0;i<3;i++){
   d.subVectors(a[(i+1)%3],a[i])
   const length=d.length()
   ray.set(a[i],d.normalize())
   if (ray.intersectTriangle(...b,false,v) && a[i].distanceTo(v)<length) return v.toArray()
 }
}
function intersect(a,b){
 for(const p of a)for(const q of b)if(p.box.intersectsBox(q.box)){
   const x=cut(p.vs,q.vs) || cut(q.vs,p.vs)
   if(x)return x
 }
}
for(const side of ['Right','Left']){
 const spec=turn(design(side,{lane:.33},{x:.04,y:.68}),.015)
 const r=duel(spec.start,[spec.a,spec.b])
 const models=[setup(spec.a.side),setup(spec.b.side)]
 for(let k=61;k<=78;k++){
  const shapes=[A,B].map((id,i)=>{
   const f=r.people[id].poses[k], model=models[i]
   model.pose(f,r.people[id].config.side)
   return triangles(model)
  })
  const hit=intersect(...shapes)
  console.log(side,k,hit??'separate')
  if(hit)break
 }
}
