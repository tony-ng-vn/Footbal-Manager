import * as T from 'three'
import { createPitch } from '../pitch.ts'
import { football, shadowMap } from './equipment.ts'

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
