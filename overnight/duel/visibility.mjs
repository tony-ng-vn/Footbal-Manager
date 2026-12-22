import { pathToFileURL } from 'node:url'
const base = pathToFileURL(process.cwd()+'/research/phase1/duel/')
const { Vector3, Ray } = await import(pathToFileURL(process.cwd()+'/node_modules/three/build/three.module.js'))
const { selection } = await import(new URL('archive.mjs',base))
const { seek } = await import(new URL('../encounter/seek.mjs',base))
const { vertex } = await import(new URL('../skinned/mesh.mjs',base))
const { lens,track,angles } = await import(new URL('camera.mjs',base))
const { auditCast } = await import(new URL('surface.mjs',base))
const {clips} = selection(process.env.E)
const rig = auditCast()
function measure(key,t,opponent) {
  const c = clips[key], f = seek(c,t)
  rig.place(c.players,f.poses)
  const centre = new Vector3(...f.centre)
  const frame = [f]
  if (opponent) frame.push(seek(clips[opponent],t))
  const subjects = [...rig.actors.values()].filter(m=>m.mesh.visible)
  const headPoints = subjects.map(m=>new Vector3().setFromMatrixPosition(m.joints.Head.matrixWorld))
  const faces = subjects.map(({mesh})=>{
    const index = mesh.geometry.index.array
    const v = Array.from({length:mesh.geometry.attributes.position.count},(_,i)=>vertex(mesh,i))
    return { index,v }
  })
  function obstructed(origin,target) {
    const ray = new Ray(origin,target.clone().sub(origin).normalize())
    const d = origin.distanceToSquared(target)
    const hit = new Vector3()
    for (const {index,v} of faces) for (let i=0;i<index.length;i+=3) {
      if (ray.intersectTriangle(v[index[i]],v[index[i+1]],v[index[i+2]],false,hit) && hit.distanceToSquared(origin)<d-1e-9) return 1
    }
    return 0
  }
  return (angle,aspect=1.16)=>{
    const l=lens(angle,aspect)
    const cam = l.move(l.fit(frame))
    const normal = cam.position.clone().sub(centre).normalize()
    const right = new Vector3(normal.z,0,-normal.x).normalize()
    const up = normal.clone().cross(right)
    const heads = headPoints.map(v=>v.clone().project(cam))
    const spread = Math.abs(heads[0].x-heads[1].x)*295
    let count=0,total=0
    for (let i=-2;i<=2;i++) for (let j=-2;j<=2;j++) {
      const x=i*.4,y=j*.4,z=1-x*x-y*y
      if(z<=0) continue
      const target=centre.clone().addScaledVector(right,x*c.radius).addScaledVector(up,y*c.radius).addScaledVector(normal,Math.sqrt(z)*c.radius)
      count+=obstructed(cam.position,target)
      total++
    }
    return [Math.round(spread),total-count,total]
  }
}
const probes = [['active',clips.active.hits[0].time,'stride'],['stride',clips.stride.hits[0].time,'active'],['stride',clips.stride.hits[1].time,'active'],['opposite',clips.opposite.players[1].near.time,'active'],['miss',clips.miss.players[1].near.time],['early',clips.early.hits[1].time,'lag']]
const readers=probes.map(args=>measure(...args))
console.log('yaw rise | projected head gap px, visible samples out of 21 |', probes.map(r=>r[0]).join(' / '))
for(const a of [[0,15],[-33,21],[135,18],[145,23],[150,23],[155,28],[162,25],[165,38],[140,40],[155,56],[180,26],[-18,33]]) console.log(a.join(' '),readers.map(read=>read(a).slice(0,2).join(':')).join('  '))
