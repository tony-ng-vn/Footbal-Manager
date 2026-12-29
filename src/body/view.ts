import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RADIUS } from '../physics/types.ts'
import { optionalSimplifier, type Simplifier } from './detail.ts'
import { Animator } from './animation.ts'
import { soleHeight } from './boots.ts'
import type { Athlete, Point, World } from './controller.ts'
import { defaultLook, type Look, Wardrobe } from './footballer.ts'
import { sides } from './rig.ts'
import { studio } from './studio.ts'

export type CameraName = 'Orbit' | 'Front' | 'Side' | 'Broadcast'
export type Review = { clip:T.AnimationClip, frame:number }
const Y = new T.Vector3(0,1,0)

// Depth-independent joint markers. Use screen-readable colours even over turf.
function guides(actor: Animator) {
  const group = new T.Group()
  const bones = actor.mesh.skeleton.bones
  const material = new T.MeshBasicMaterial({depthTest:false,depthWrite:false})
  const links = new T.InstancedMesh(new T.CylinderGeometry(1,1,1,7),material,bones.length-1)
  const pins = new T.InstancedMesh(new T.SphereGeometry(.019,10,8),material,bones.length)
  links.renderOrder = 5
  pins.renderOrder = 6
  links.frustumCulled = pins.frustumCulled = false
  group.add(links,pins)
  group.visible = false
  const p = new T.Vector3(), q = new T.Vector3(), d = new T.Vector3()
  const matrix = new T.Matrix4(), rot = new T.Quaternion(), size = new T.Vector3()
  for (const [i,b] of bones.entries()) {
    pins.setColorAt(i,new T.Color(0xffbe4b))
    if (i) links.setColorAt(i-1,new T.Color(b.name.includes('Right')?0xff7045:0x29d9ed))
  }
  function update() {
    if (!group.visible) return
    for (const [i,b] of bones.entries()) {
      p.setFromMatrixPosition(b.matrixWorld)
      pins.setMatrixAt(i,matrix.makeTranslation(p))
      if (!i) continue
      q.setFromMatrixPosition(b.parent!.matrixWorld)
      d.subVectors(p,q)
      size.set(.008,d.length(),.008)
      rot.setFromUnitVectors(Y,d.normalize())
      links.setMatrixAt(i-1,matrix.compose(p.lerp(q,.5),rot,size))
    }
    links.instanceMatrix.needsUpdate = pins.instanceMatrix.needsUpdate = true
  }
  return { group,update }
}

function ring(radius:number, color:number) {
  const mesh = new T.Mesh(new T.RingGeometry(radius-.016,radius,56),
    new T.MeshBasicMaterial({ color, transparent:true, opacity:.96, depthWrite:false,side:T.DoubleSide }))
  mesh.rotation.x = -Math.PI/2
  return mesh
}

// Benchmarks supply a ready simplifier. The interactive lab can keep drawing
// at full detail until the first wide shot needs a smaller mesh.
type DetailOptions = { invalidate: () => void } | { reduce: Simplifier }

export function createBodyView(canvas: HTMLCanvasElement, clips: T.AnimationClip[], detail: DetailOptions) {
  const renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false})
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(29,1,.04,300)
  const controls = new OrbitControls(camera,canvas)
  controls.enablePan = false
  controls.minDistance = 1.55
  controls.maxDistance = 52
  controls.maxPolarAngle = Math.PI/2-.012
  controls.minPolarAngle = .08
  const wardrobe = new Wardrobe()
  let redraw = 'invalidate' in detail ? detail.invalidate : undefined
  if ('reduce' in detail) wardrobe.reduce = detail.reduce
  let outfit = defaultLook
  const actor = new Animator(wardrobe.player(),clips)
  const others: { actor:Animator, look:Look }[] = []
  const room = studio(scene)
  const rig = guides(actor)
  const destination = ring(.17,0x1875f2)
  const markers = sides.map(()=>ring(.158,0x28e6a9))
  const center = new T.Vector3(0,.91,0)
  const v = new T.Vector3()
  const plane = new T.Plane(Y,0)
  const ray = new T.Raycaster()
  const cursor = new T.Vector2()
  const supported = [false,false]
  scene.add(actor.mesh,rig.group,destination,...markers)
  let mode: CameraName='Orbit', pitch=false, contacts=false, population=1
  const focus = new T.Vector3()
  let aim: Point|undefined
  let framing = 1
  const subject = new T.Vector3()

  function setPitch(active: boolean) {
    pitch = active
    room.ground(active,population>6 ? 13 : population>1 ? 7 : 2.7)
  }

  function setCamera(view: CameraName) {
    mode=view
    framing=1
    const narrow = Math.max(1, .68/camera.aspect, Math.min(1.16,365/canvas.clientHeight))
    const size = population>6 ? 15.5 : population>1 ? 9 : 8
    const dist = (mode==='Broadcast' ? size*Math.max(1,1/camera.aspect) : 2.48*narrow) /
      (2*Math.tan(camera.fov*Math.PI/360))
    const angle = view==='Side' ? -Math.PI/2 : view==='Orbit' ? .54 : 0
    const pitch = view==='Broadcast' ? .78 : view==='Orbit' ? .14 : .013
    v.set(Math.sin(angle)*Math.cos(pitch), Math.sin(pitch),Math.cos(angle)*Math.cos(pitch))
    camera.position.copy(center).addScaledVector(v,dist)
    controls.target.copy(center)
    controls.update()
  }

  function fit() {
    const {clientWidth:w, clientHeight:h} = canvas
    if (!w || !h) return
    camera.aspect=w/h
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.75))
    renderer.setSize(w,h,false)
    setCamera(mode)
  }

  function pick(clientX:number,clientY:number): Point | undefined {
    const box=canvas.getBoundingClientRect()
    cursor.set((clientX-box.left)/box.width*2-1, 1-(clientY-box.top)/box.height*2)
    ray.setFromCamera(cursor,camera)
    const p=ray.ray.intersectPlane(plane,v)
    if (!p || p.distanceTo(center)>60) return
    return { x:p.x,y:p.z }
  }

  function relative(x:number,y:number) {
    camera.getWorldDirection(v)
    const length = Math.hypot(v.x,v.z)
    return { x:(-v.z*x+v.x*y)/length, y:(v.x*x+v.z*y)/length }
  }

  function squad(count:number) {
    while (others.length < count-1) {
      const i=others.length+1
      const look: Look = {
        ...defaultLook, kit:i===11?'Keeper':i>=11?'Amber':'Navy', number:i%11+1,
        skin:(i*3)%5, hair:i%2?'Sweep':'Crop',
      }
      const other = new Animator(wardrobe.player(look,'tactical'),clips)
      others.push({actor:other,look})
    }
    // Three updates world matrices even for invisible bones. Keep inactive
    // players in the pool and attach only the active prefix in formation order.
    for (let i=count-1;i<population-1;i++) scene.remove(others[i].actor.mesh)
    for (let i=population-1;i<count-1;i++) scene.add(others[i].actor.mesh)
    population=count
    setPitch(count>1 || pitch)
    setCamera(count>1?'Broadcast':mode)
  }

  function update(world: World, review?: Review, group: Athlete[] = []) {
    if (review) actor.inspect(review.clip,review.frame)
    else actor.pose(world.player,world.ball.position)
    subject.setFromMatrixPosition(actor.joints.Hips.matrixWorld)
    if (!review) subject.set(world.player.x,0,world.player.y)
    subject.y = .91
    focus.copy(subject)
    const {position} = world.ball
    // Keep a struck ball and its kicker together in the broadcast shot.
    // Use a ratio so an operator's manual zoom survives the camera move.
    let scale = 1
    if (mode==='Broadcast' && !review && population===1 && world.touch) {
      const dx = position.x-subject.x, dz = position.y-subject.z
      const distance = Math.hypot(dx,dz)
      const pan = T.MathUtils.smoothstep(distance,2,6)*.5*Math.min(1,17/(distance||1))
      focus.x += dx*pan
      focus.z += dz*pan
      scale += Math.min(2.1,Math.max(0,distance-4)*.12)
    }
    v.subVectors(camera.position,center).multiplyScalar(scale/framing)
    framing=scale
    camera.position.copy(focus).add(v)
    center.copy(focus)
    controls.target.copy(center)
    controls.update()
    room.follow(subject,controls.getDistance())
    const pixels = canvas.clientHeight*1.8/(2*Math.tan(camera.fov*Math.PI/360)*controls.getDistance())
    const level = pixels<130 ? 'tactical' : pixels<235 ? 'middle' : 'close'
    if (level!=='close' && redraw) {
      const invalidate = redraw
      redraw = undefined
      void optionalSimplifier().then(reduce=>{
        wardrobe.reduce = reduce
        if (reduce) invalidate()
      })
    }
    actor.mesh.geometry = wardrobe.shape(outfit.hair,level)
    for (const [i,p] of group.entries()) {
      const other = others[i]
      other.actor.mesh.geometry = wardrobe.shape(other.look.hair,level)
      other.actor.pose(p)
    }
    rig.update()
    room.ball.visible = room.shadows[2].visible = !review
    destination.visible = !!aim && !review
    if (aim) destination.position.set(aim.x,.005,aim.y)
    room.ball.position.set(position.x,position.z+RADIUS,position.y)
    const [x,y,z,w] = world.orientation
    room.ball.quaternion.set(-x,-z,-y,w)
    room.shadows[2].position.set(position.x,.004,position.y)
    room.shadows[2].material.opacity = .68/(1+position.z*5)
    room.shadows[3].position.set(subject.x,.002,subject.z)
    for (const [i,side] of sides.entries()) {
      const foot = actor.joints[side+'Foot'], toe = actor.joints[side+'ToeBase']
      const low = review ? soleHeight(side,foot,toe) : world.player.boots[i].clearance
      v.setFromMatrixPosition(foot.matrixWorld).lerp(focus.setFromMatrixPosition(toe.matrixWorld),.5)
      v.y=.003
      const shadow = room.shadows[i]
      shadow.position.copy(v)
      shadow.rotation.z = Math.atan2(focus.x-v.x,focus.z-v.z)
      shadow.material.opacity = .55/(1+Math.max(0,low)*16)
      const marker=markers[i]
      marker.visible=contacts
      supported[i] = low<.01
      marker.position.copy(v)
      marker.position.y=.006
      marker.material.color.setHex(supported[i] ? (pitch?0xc9ff55:0x00a67c) : 0xff8444)
      marker.material.opacity=supported[i] ? 1:.45
    }
  }

  function draw() { renderer.render(scene,camera) }

  fit()
  setPitch(false)
  return { fit, draw, update, pick, relative, squad, setPitch, setCamera, supported,
    camera, controls, actor, renderer, get pitch() {return pitch},
    moveTarget(point?: Point) { aim=point },
    dress(look: Look) { outfit = {...look}; wardrobe.dress(actor.mesh,look) },
    guides(skeleton:boolean, plants:boolean) { rig.group.visible=skeleton; contacts=plants },
  }
}
