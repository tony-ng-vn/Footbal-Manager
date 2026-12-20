import * as THREE from 'three'
import { rng } from '../random.ts'
import type { Bay } from './bowl.ts'

export type Place = { bay: Bay, u:number, depth:number, floor:number, block:number }

function chair() {
  const position: number[] = [], index: number[] = [], color: number[] = []
  // Front lip, seat pan, lower back and rounded shoulders in metres.
  for (const [z,y,w,v] of [[.21,.38,.21,.74],[-.13,.34,.22,.26],[-.20,.72,.22,.90],[-.21,.8,.185,1.12]]) {
    const j = position.length/3
    position.push(-w,y,z,w,y,z)
    color.push(v,v,v,v,v,v)
    if (j) index.push(j-2,j-1,j,j-1,j+1,j)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position',new THREE.Float32BufferAttribute(position,3))
  g.setAttribute('color',new THREE.Float32BufferAttribute(color,3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

const columns = 16, rows = 4

// Static, seated silhouettes for the stands. One mip-filtered atlas with
// room around each head and shoulder, independent of the number of rows.
function spectators() {
  const canvas = document.createElement('canvas')
  canvas.width = 64*columns
  canvas.height = 112*rows
  const ctx = canvas.getContext('2d')!
  const next = rng(704)
  const pick = (swatches:string[]) => swatches[Math.floor(next()*swatches.length)]
  function oval(x:number,y:number,w:number,h:number,colour:string) {
    ctx.fillStyle = colour
    ctx.beginPath()
    ctx.ellipse(x,y,w,h,0,0,Math.PI*2)
    ctx.fill()
  }
  for (let i=0; i<columns*rows; i++) {
    ctx.save()
    ctx.translate((i%columns)*64+32,Math.floor(i/columns)*112)
    const skin = pick(['#af8168','#cb9375','#915c45','#734736','#dfb098','#aa7963'])
    const hair = pick(['#161818','#332722','#2a2322','#383230','#645041','#867c71'])
    const top = pick(['#273342','#1d2b3d','#253650','#314666','#1a2b46','#264984','#54637a','#394752','#2a3346','#9b9b9c'])
    const tilt = 6*next()-3
    const face = 28+next()*5
    oval(0,83,19,24,'#111926')
    oval(tilt,56,21,23,top)
    oval(0,68,19,19,top)
    oval(-18+tilt,59,7,19,top)
    oval(18+tilt,59,7,19,top)
    oval(tilt,38,9,7,'#121a25')
    oval(tilt,34,6,7,skin)
    oval(tilt,face-6,10.5,12.8,skin)
    oval(tilt-2,face-13,10.5,8.2,hair)
    oval(tilt-9,face-8,2,6,hair)
    oval(tilt,face-7,7,1.6,'#3120247b')
    oval(tilt,face,4,1,'#35232b80')
    ctx.fillStyle = next()<.5 ? '#142238' : '#253c54'
    ctx.fillRect(-3+tilt,42,4,40)
    if (next()<.35) {
      ctx.fillStyle = pick(['#afb1b3','#385996','#84909e'])
      ctx.fillRect(-9+tilt,37,19,5)
      ctx.fillRect(5+tilt,41,4,16)
    }
    oval(-12,88,9,16,'#192330')
    oval(12,88,9,16,'#192330')
    oval(-13,76+4*next(),4,5,skin)
    oval(13,76+4*next(),4,5,skin)
    const shade=ctx.createLinearGradient(-21,54,20,54)
    shade.addColorStop(0,'#15172955')
    shade.addColorStop(.6,'#15172900')
    shade.addColorStop(1,'#15172988')
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = shade
    ctx.fillRect(-30,0,60,112)
    ctx.restore()
  }
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace=THREE.SRGBColorSpace
  map.anisotropy=4
  return map
}

function figure() {
  const g = new THREE.BufferGeometry()
  const p: number[] = [], uv: number[] = []
  // Fold the atlas across the shoulders so it reads along the rows.
  for (const x of [0,.5,1]) for (const y of [0,1]) {
    p.push((x-.5)*.58,y,x===.5?.1:-.045)
    uv.push(x/columns,y/rows)
  }
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3))
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2))
  g.setIndex([0,2,1,1,2,3,2,4,3,3,4,5])
  g.computeVertexNormals()
  return g
}

export function gallery(places: Place[], navy:number) {
  const random = rng(892)
  const fabric = new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true})
  const people = new THREE.MeshLambertMaterial({map:spectators(),side:THREE.DoubleSide,alphaTest:.47})
  people.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute vec2 tile;\n' + shader.vertexShader.replace(
      '#include <uv_vertex>','#include <uv_vertex>\n vMapUv += tile;')
  }
  const shape = chair()
  const base = new THREE.Color(navy), shade = new THREE.Color()
  const matrix = new THREE.Matrix4(), pose = new THREE.Matrix4()
  const up = new THREE.Vector3(0,1,0), scale = new THREE.Vector3()
  // Adjacent bays share batches. Rounded corners have more seats per row
  // than straight runs, so split along the actual seat list.
  const sectors = Math.max(1,Math.ceil(places.length/4096))
  const length = Math.ceil(places.length/sectors)
  const blocks: {chairs:THREE.InstancedMesh,crowd:THREE.InstancedMesh,boxes:THREE.Box3[]}[] = []
  for(let i=0; i<places.length; i+=length) {
    const seats = places.slice(i,i+length)
    const chairs = new THREE.InstancedMesh(shape,fabric,seats.length)
    const crowd = new THREE.InstancedMesh(figure(),people,seats.length)
    const tile = new THREE.InstancedBufferAttribute(new Float32Array(2*seats.length),2)
    crowd.geometry.setAttribute('tile',tile)
    const bounds = new Map<Bay,THREE.Box3>()
    crowd.count = 0
    let attendance = 0
    for (const [j,{bay,u,depth,floor,block}] of seats.entries()) {
      const here = bay.point(u,depth,floor)
      if (!bounds.has(bay)) bounds.set(bay,new THREE.Box3())
      bounds.get(bay)!.expandByPoint(here)
      matrix.lookAt(bay.point(u,depth-1,floor),here,up).setPosition(here)
      chairs.setMatrixAt(j,matrix)
      shade.copy(base).multiplyScalar(.57+.64*random()+.29*block)
      chairs.setColorAt(j,shade)
      // Correlate occupancy across neighbouring seats.
      if (j%4===0) attendance = (random()-.5)*.44
      if (random()>.69+.30*block+attendance) continue
      const index = Math.floor(random()*columns*rows)
      tile.setXY(crowd.count,(index%columns)/columns,1-(Math.floor(index/columns)+1)/rows)
      const rise = .92+.32*random(), lean = (random()-.5)*.31
      pose.makeRotationZ(lean).scale(scale.set(1,rise,1)).setPosition(0,.22,0)
      crowd.setMatrixAt(crowd.count++,matrix.multiply(pose))
    }
    chairs.name = 'Navy seats'
    crowd.name = 'Spectators'
    crowd.receiveShadow = chairs.receiveShadow = true
    // The sphere of a curved block includes a large part of the pitch.
    // Cull against the bounds of its individual bays instead.
    crowd.frustumCulled = chairs.frustumCulled = false
    const boxes = [...bounds.values()]
    for (const box of boxes) {
      // Include a leaning silhouette at the outermost seat centres.
      box.expandByScalar(.55)
      box.max.y += 1
    }
    blocks.push({chairs,crowd,boxes})
  }
  const frustum = new THREE.Frustum()
  function cull(camera: THREE.Camera) {
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    for (const {chairs,crowd,boxes} of blocks) {
      chairs.visible = crowd.visible = boxes.some(box=>frustum.intersectsBox(box))
    }
  }
  return {parts:blocks.flatMap(({chairs,crowd})=>[chairs,crowd]),cull}
}
