import * as T from 'three'
import { createPitch } from '../pitch.ts'
import { RADIUS } from '../physics/types.ts'

// Sports hall floor. The crosses are one metre apart and fixed to the world,
// so camera tracking cannot conceal sliding or the direction of travel.
export function studioFloor() {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 512
  const pen = tile.getContext('2d')!
  pen.fillStyle = '#e0e4e5'
  pen.fillRect(0,0,512,512)
  pen.strokeStyle = '#d7dcdd'
  pen.lineWidth = 1.3
  pen.strokeRect(0,0,512,512)
  pen.strokeStyle = '#aeb7bd'
  pen.lineWidth = 2
  for (const x of [0,512]) for (const y of [0,512]) {
    pen.beginPath()
    pen.moveTo(x-12,y)
    pen.lineTo(x+12,y)
    pen.moveTo(x,y-12)
    pen.lineTo(x,y+12)
    pen.stroke()
  }
  const map = new T.CanvasTexture(tile)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(256,256)
  map.anisotropy = 4
  const floor = new T.Mesh(new T.PlaneGeometry(256,256),new T.MeshBasicMaterial({map}))
  floor.rotation.x = -Math.PI/2
  floor.position.y = -.001
  return floor
}

// Paint the 12 pentagons and 20 hexagons by intersecting radial directions
// with a truncated icosahedron. Reuse one local map at every camera distance.
export function football() {
  const ico = new T.IcosahedronGeometry(1)
  const vertices = ico.getAttribute('position')
  const panels: T.Vector3[] = []
  const v = new T.Vector3()
  for (let i=0; i<vertices.count;i++) {
    v.fromBufferAttribute(vertices,i)
    if (!panels.some(p=>p.distanceToSquared(v)<1e-6)) panels.push(v.clone())
  }
  for (const p of panels) p.multiplyScalar(3/(2+1/Math.sqrt(5)))
  for (let i=0; i<vertices.count;i+=3) {
    const p = new T.Vector3()
    for (let j=0;j<3;j++) p.add(v.fromBufferAttribute(vertices,i+j))
    panels.push(p.multiplyScalar(3/p.lengthSq()))
  }
  ico.dispose()
  const w = 512, h = 256
  const pixels = new Uint8Array(w*h*4)
  for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
    v.setFromSphericalCoords(1,Math.PI*(1-(j+.5)/h),Math.PI*(2*(i+.5)/w-.5))
    let best=0, next=0, index=0
    for (let k=0;k<panels.length;k++) {
      const d = v.dot(panels[k])
      if (d>best) { next=best; best=d; index=k }
      else if (d>next) next=d
    }
    const c = Math.min(1,(best-next)*115)
    const color = index<12 ? [21,32,47] : [255,254,250]
    const offset = 4*(j*w+i)
    for (let k=0;k<3;k++) pixels[offset+k] = color[k]*(.58+.42*c)
    pixels[offset+3] = 255
  }
  const map = new T.DataTexture(pixels,w,h)
  map.colorSpace = T.SRGBColorSpace
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = map.needsUpdate = true
  const ball = new T.Mesh(new T.SphereGeometry(RADIUS,40,28),new T.MeshStandardMaterial({map,roughness:.63}))
  ball.castShadow = ball.receiveShadow = true
  return ball
}

function shadowMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')!
  const gradient = c.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#13212dca')
  gradient.addColorStop(.38,'#15253280')
  gradient.addColorStop(1,'#15253200')
  c.fillStyle=gradient
  c.fillRect(0,0,128,128)
  return new T.CanvasTexture(canvas)
}

export function studio(scene: T.Scene) {
  const floor = studioFloor()
  const pitch = createPitch()
  const receiver = new T.Mesh(new T.PlaneGeometry(1,1),new T.ShadowMaterial({opacity:.27,color:0x0b1c34,depthWrite:false}))
  receiver.rotation.x = -Math.PI/2
  receiver.receiveShadow = true
  receiver.position.y = .001
  const sun = new T.DirectionalLight(0xfff4e7,2.34)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024,1024)
  sun.shadow.radius = 5
  sun.shadow.bias = -.00035
  sun.shadow.normalBias = .007
  const rim = new T.DirectionalLight(0xfff8eb,2.25)
  rim.position.set(-3,3,-4)
  const fill = new T.DirectionalLight(0xd3e2ff,.65)
  fill.position.set(-4,2,3)
  const hemi = new T.HemisphereLight(0xfafcff,0xddd8d4,1.55)
  scene.add(floor,pitch,receiver,sun,sun.target,rim,fill,hemi)
  const map = shadowMap()
  function contact(width: number, depth: number, opacity: number) {
    const o = new T.Mesh(new T.PlaneGeometry(width,depth),new T.MeshBasicMaterial({
      map, opacity, transparent:true, depthWrite:false,
    }))
    o.rotation.x = -Math.PI/2
    scene.add(o)
    return o
  }
  const ball = football()
  scene.add(ball)
  const shadows = [contact(.22,.47,.54),contact(.22,.47,.54),contact(.44,.42,.63),contact(1.5,1.15,.18)]
  const fog = new T.Fog(0xf3f5f6,4.6,12)
  const sky = new T.Color(0xf3f5f6)
  const stadium = new T.Color(0x152e33)
  function ground(field: boolean, extent: number) {
    floor.visible = !field
    pitch.visible = field
    scene.fog = field ? null : fog
    scene.background = field ? stadium : sky
    const shadowCam = sun.shadow.camera
    shadowCam.left = shadowCam.bottom = -extent
    shadowCam.right = shadowCam.top = extent
    shadowCam.updateProjectionMatrix()
    sun.shadow.radius = extent>4 ? 1.5 : 5
    receiver.scale.setScalar(2*extent+1)
  }
  const direction = new T.Vector3(4.2,8,3)
  function follow(center: T.Vector3, distance: number) {
    floor.position.set(Math.round(center.x),-.001,Math.round(center.z))
    receiver.position.set(center.x,.001,center.z)
    sun.target.position.copy(center)
    sun.position.copy(center).add(direction)
    fog.near = distance*.92
    fog.far = distance*2.35
  }
  return {ground,follow,shadows,ball}
}
