// Displacement of material on a piecewise linear skin. x/z in the ground plane, y up.
// All coordinates in metres. The provided points are the same vertices in the same order.
const length = a => Math.hypot(a[0],a[1])
const mix = (a,b,k) => [a[0]+k*(b[0]-a[0]),a[1]+k*(b[1]-a[1])]
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]
const turn = (o,a,b) => (a[0]-o[0])*(b[1]-o[1])-(a[1]-o[1])*(b[0]-o[0])
function chain(sorted) {
  const h=[]
  for(const p of sorted) {
    while(h.length>1 && turn(h.at(-2),h.at(-1),p)<=0) h.pop()
    h.push(p)
  }
  h.pop()
  return h
}
// Get a separating direction from the nearest edge. Verify it on *every*
// clipped vertex, including duplicates and any point lost to roundoff.
function minimum(u) {
  if(!u.length)return {bound:0,axis:[0,0],count:0}
  const v=u.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const hull=v.length===1?v:[...chain(v),...chain(v.reverse())]
  let q=hull[0],best=length(q)
  for(let i=0;i<hull.length;i++){
    const a=hull[i],b=hull[(i+1)%hull.length],d=[b[0]-a[0],b[1]-a[1]]
    const dsq=dot(d,d)
    if(dsq===0) continue
    const r=mix(a,b,Math.max(0,Math.min(1,-dot(d,a)/dsq)))
    if(length(r)<best){q=r;best=length(q)}
  }
  const axis=best>1e-14?q.map(x=>x/best):[0,0]
  let bound=Infinity
  for(const p of u)bound=Math.min(bound,dot(axis,p))
  if(bound<=1e-14)return {bound:0,axis:[0,0],count:u.length}
  return {bound:bound-1e-14,axis,count:u.length}
}

export function bound(a,b,edges,height) {
  if(a.length!==b.length)throw Error('topology changed')
  const d=a.map((p,i)=>[b[i].x-p.x,b[i].z-p.z])
  const u=d.filter((_,i)=>a[i].y<=height||b[i].y<=height)
  // Intersection of either endpoint half-space with each original triangle.
  // The union includes every point near the floor at any intermediate time.
  if(Number.isFinite(height))for(const [i,j] of edges)for(const frame of [a,b]){
    const y=frame[i].y,z=frame[j].y
    if(y<height&&z>height||z<height&&y>height)
      u.push(mix(d[i],d[j],(height-y)/(z-y)))
  }
  return minimum(u)
}
