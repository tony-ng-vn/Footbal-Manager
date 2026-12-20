// Offline Three.js retargeter. The same evaluated pose supplies controller
// contact paths and the local quaternion tracks played by AnimationMixer.
import { mkdirSync, writeFileSync } from 'node:fs'
import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { soleHeight } from '../../src/body/boots.ts'
import { actions, type Action, type Motion } from '../../src/body/movement.ts'
import { bend, createSkeleton, jointNames, parents, rest, sides, sole, type Side } from '../../src/body/rig.ts'
import { smooth } from '../../src/body/surface.ts'
import { capture, forward, type Gait, type Landmarks } from './capture.ts'

type Rotations = Record<string,Quaternion>
type Pose = { root:Vector3, q:Rotations }
type Goal = { target:Vector3, pole:Vector3, plant:number, twist:number }
const { sin,cos,tanh,atan2,max,min,PI,sqrt } = Math
const { lerp,degToRad } = MathUtils
const tau = PI*2
const up = new Vector3(0,1,0), front = new Vector3(0,0,1)
const pitch = (a: number) => new Quaternion().setFromAxisAngle(new Vector3(1,0,0),a)
const yaw = (a: number) => new Quaternion().setFromAxisAngle(up,a)
const joint = (name: string) => new Vector3(...rest[name])
const delta = (name: string) => joint(name).sub(joint(parents[name]))
const thigh = delta('LeftLeg').length(), calf = delta('LeftFoot').length()
const hinge = delta('LeftToeBase')
const {joints:shoe} = createSkeleton()

// Intervals at 30 Hz, stride in metres, fraction of one cycle in support.
const strides: Record<Action,[number,number,number]> = {
  Idle:[120,0,1], Walk:[32,1.44,.59], Jog:[24,2.24,.32], Sprint:[16,3.20,.21],
  SideRight:[24,1.04,.36], SideLeft:[24,1.04,.36], Kick:[36,0,1],
}

function frame(left: Vector3, vertical: Vector3, tilt=0) {
  const f = left.clone().cross(vertical).normalize()
  const y = vertical.clone().normalize().lerp(f.clone().cross(left).normalize(),tilt).normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(y.clone().cross(f),y,f))
}

function aim(child: string, direction: Vector3, twist=0) {
  const turn = yaw(twist)
  const bind = delta(child).normalize().applyQuaternion(turn)
  return new Quaternion().setFromUnitVectors(bind,direction.normalize()).multiply(turn)
}

function trunk(q: Rotations, chest: Quaternion, gaze: Quaternion) {
  q.Spine = q.Hips.clone().slerp(chest,.4)
  q.Spine1 = q.Hips.clone().slerp(chest,.75)
  q.Spine2 = chest
  q.Neck = chest.clone().slerp(gaze,.46)
  q.Head = gaze
}

// Correct the converted elbows' rest bias. Adapt the pump to arm length.
// Measured mean, desired mean (degrees), amplitude around the mean.
const pump: Record<Gait,number[][]> = {
  Walk:[[-4,-4,1.48],[43,17,1.35]], Jog:[[-23,-16,2.15],[114,71,1.95]], Sprint:[[-42,-18,1.70],[86,73,1.32]],
}
function swing(v: Vector3, [source,target,gain]: number[]) {
  const change = degToRad(target-source)+(gain-1)*(atan2(v.z,-v.y)-degToRad(source))
  v.applyQuaternion(pitch(-change))
}

function upper(name: Action, m: Landmarks) {
  const q: Rotations = {}
  const neck = m.neck.clone()
  if (name==='Kick') neck.z = neck.z*.5+.123
  if (name==='Sprint') neck.z += .112
  if (name==='Jog') neck.z += .041
  if (name.startsWith('Side')) neck.multiplyScalar(.5).y += .25
  const hip = frame(m.lThigh.clone().sub(m.rThigh),up,forward(name)?.5:.2)
  q.Hips = new Quaternion().slerp(hip,.7)
  const span = m.lShldr.clone().sub(m.rShldr)
  const shoulders = frame(span,neck,.55)
  const look = frame(m.leftEye.clone().sub(m.rightEye),up)
  const gaze = new Quaternion().slerp(look,name==='Kick'?.30:.52)
  if (name==='Kick') gaze.premultiply(pitch(.39))
  if (name==='Sprint') gaze.premultiply(pitch(.08))
  trunk(q,frame(span,neck,.25),gaze)
  for (const side of sides) {
    const k = side==='Left'?'l':'r', sign = side==='Left'?1:-1
    const arm = m[k+'ForeArm'].clone().sub(m[k+'Shldr']).normalize()
    const fore = m[k+'Hand'].clone().sub(m[k+'ForeArm']).normalize()
    if (forward(name)) {
      swing(arm,pump[name][0])
      swing(fore,pump[name][1])
    }
    arm.x = sign*max(.145,sign*arm.x)
    if (name==='Jog' || name==='Sprint') {
      const behind = smooth((.14-arm.z)/.65)
      arm.x += sign*.095*behind
      fore.x *= 1-.48*behind
    }
    if (name==='Kick') {
      fore.z = max(fore.z,.4)
      if (sign<0) {
        arm.applyQuaternion(pitch(.28))
        fore.applyQuaternion(pitch(.48))
      }
    }
    if (name.startsWith('Side')) fore.applyQuaternion(pitch(-.35))
    q[side+'Shoulder'] = shoulders.clone().multiply(yaw(-sign*arm.z*.16))
    q[side+'Arm'] = aim(side+'ForeArm',arm)
    q[side+'ForeArm'] = aim(side+'Hand',fore)
    q[side+'Hand'] = q[side+'ForeArm'].clone().multiply(pitch(.035))
  }
  return q
}

// Roll over the heel, then the forefoot. Permit toe flexion on push-off.
function boot(q: Rotations, side: Side, x: number, z: number, clearance: number,
              twist: number, roll: number, plant: number, pole=front.clone()): Goal {
  const toe = roll-.68*tanh(max(0,roll)/.68)*plant
  q[side+'Foot'] = yaw(twist).multiply(pitch(roll))
  q[side+'ToeBase'] = yaw(twist).multiply(pitch(toe))
  // Measure the skinned studs and outsole, including toe flexion and
  // pitch. A box proxy can miss the side of a boot by centimetres.
  const footBone = shoe[side+'Foot'], toeBone = shoe[side+'ToeBase']
  footBone.matrixWorld.makeRotationFromQuaternion(q[side+'Foot'])
  toeBone.matrixWorld.makeRotationFromQuaternion(q[side+'ToeBase'])
    .setPosition(hinge.clone().applyQuaternion(q[side+'Foot']))
  const lift = -soleHeight(side,footBone,toeBone)
  const offsets = roll>0 ? [[hinge.z,-hinge.y,roll],[sole[2][2]-hinge.z,hinge.y-sole[2][1],toe]]
    : [[sole[0][2],-sole[0][1],roll]]
  let shift = 0
  for (const [f,h,a] of offsets) shift += f*(1-cos(a))+h*sin(a)
  const target = new Vector3(x,lift+clearance,z).addScaledVector(front.clone().applyQuaternion(yaw(twist)),shift*plant)
  return {target,plant,pole,twist}
}

function legs(root: Vector3, q: Rotations, goal: (s: Side, sign:number)=>Goal): Pose {
  const hip = (side: Side) => delta(side+'UpLeg').applyQuaternion(q.Hips).add(root)
  const feet = sides.map((s,i)=>goal(s,i===0?1:-1))
  // Lower the pelvis over a planted leg. In flight, flex the free leg instead.
  for (const [i,side] of sides.entries()) {
    const {target,plant} = feet[i]
    const d = hip(side).sub(target)
    const gap = max(0,d.y-sqrt(max(0,(thigh+calf-.003)**2-d.x*d.x-d.z*d.z)))
    root.y -= gap*plant
    target.y += gap*(1-plant)
  }
  for (const [i,side] of sides.entries()) {
    const {target,pole,twist} = feet[i]
    const origin = hip(side), axis = target.clone().sub(origin)
    const length = axis.length()
    const knee = bend(origin,axis.normalize(),length,thigh,calf,pole)
    q[side+'UpLeg'] = aim(side+'Leg',knee.clone().sub(origin),twist)
    q[side+'Leg'] = aim(side+'Foot',target.clone().sub(knee),twist)
  }
  return {root,q}
}

function idle(t: number) {
  const breath = sin(2*tau*t), shift = sin(tau*t)
  const root = joint('Hips').add(new Vector3(.012*shift,-.006+.002*breath,.005))
  const q: Rotations = {Hips:yaw(.012*shift)}
  const chest = pitch(.019-.012*breath).multiply(yaw(-.022*shift))
  const gaze = yaw(.13*shift-.055*breath).multiply(pitch(-.015*breath))
  trunk(q,chest,gaze)
  return legs(root,q,(s,sign)=>{
    q[s+'Shoulder'] = chest.clone().multiply(new Quaternion().setFromAxisAngle(front,sign*.014*breath))
    q[s+'Arm'] = chest.clone().multiply(pitch(.016*sign*shift))
    q[s+'ForeArm'] = q[s+'Arm'].clone().multiply(pitch(-.025-.02*breath))
    q[s+'Hand'] = q[s+'ForeArm']
    return boot(q,s,sign*.14,0,0,sign*.18,0,1)
  })
}

// Landing relative to the pelvis, neutral ankle bias, push-off, knee drive.
const roll: Record<Gait,number[]> = {
  Walk:[.341,.36,.34,0], Jog:[.198,.38,.235,.03], Sprint:[.175,.27,.435,.14],
}

// BVH toe endpoints are short direction proxies. Filter the pitch signal
// before fitting the ankle path, so a near-vertical toe cannot snap the knee.
function strikeRoll(sample: (t:number)=>Landmarks, t: number) {
  let sum = 0
  for (let i=-3; i<=3; i++) {
    const {rFoot,rToe} = sample(min(1,max(0,t+i/72)))
    const toe = rToe.sub(rFoot)
    sum += (4-Math.abs(i))*min(1.1,max(-.23,atan2(-toe.y,toe.z)-.34))
  }
  return sum/16
}

function key(name: Exclude<Action,'Idle'>, sample: (t:number)=>Landmarks, t: number) {
  const m = sample(t)
  const [,stride,duty] = strides[name]
  const q = upper(name,m)
  let root = m.root.clone()
  if (name==='Kick') {
    // Omit the run-up, shift over the left boot, preserve the captured swing.
    const amount = smooth(t/.30)*smooth((1-t)/.48)
    const base = idle(0)
    for (const key in q) q[key] = base.q[key].clone().slerp(q[key],amount)
    root = base.root.lerp(new Vector3(.081,.40+.57*m.root.y,.06*sin(tau*(t-.39))),amount)
  } else if (name==='Walk') root.y -= .018*cos(2*tau*t)
  else if (name==='Jog') root.y = .862+.7*(m.root.y-.87)
  else if (name==='Sprint') root.y = .88+.82*(m.root.y-.86)
  else root.set(-.013*sin(tau*t),.815+.26*(m.root.y-.88),-.025)
  return legs(root,q,(side,sign)=>{
    const k = sign===1?'l':'r', phase = (t+(sign===1?0:.5))%1
    const foot = m[k+'Foot'], toe = m[k+'Toe'].clone().sub(foot)
    const knee = m[k+'Shin'].clone().sub(m[k+'Thigh'].clone().lerp(foot,.5))
    const pole = front.clone().addScaledVector(knee,1.6).normalize()
    if (name==='Kick') {
      if (sign===1) return boot(q,side,.14,0,0,.18,0,1)
      const move = smooth((t-.06)/.28)*smooth((1-t)/.39)
      const angle = strikeRoll(sample,t)*move
      const twist = -.18+.25*move*max(-1,min(1,toe.x/.11))
      const x = lerp(-.14,-.10+.23*foot.x,move)
      const extension = smooth((t-.43)/.115)*smooth((.72-t)/.15)
      const z = move*(.83*foot.z+.055+.036*extension)
      const lift = move*max(0,(foot.y+m.root.y-.105)*.75)
      return boot(q,side,x,z,lift,twist,angle,1-move,front.clone().lerp(pole,move))
    }
    if (!forward(name)) {
      // Convert one lead-and-trail step to a closed shuffle.
      const progress = smooth((phase-duty)/(1-duty))
      const x = stride*(phase-progress)+(sign===1?.08:-.08-stride*duty)
      const lift = (.019+max(0,foot.y+m.root.y-.09)*.35)*sin(PI*progress)**.6
      return boot(q,side,x,-.04*sign,lift,.13*sign,0,1-sin(PI*progress),pole)
    }
    const [landing,base,push,drive] = roll[name]
    const near = phase<(1+duty)/2 ? phase : phase-1
    const edge = min(duty,max(0,near))
    const plant = 1-smooth(Math.abs(near-edge)/.125)
    const contact = 1-smooth(Math.abs(near-edge)/.072)
    const coast = near<0?.019:.014
    const follow = edge+coast*tanh((near-edge)/coast)
    const impulse = smooth((phase-.31)/.29)*smooth((.95-phase)/.28)
    const z = lerp(foot.z+.65*drive*impulse,landing-stride*follow,plant)
    const x = lerp(root.x+foot.x*.50+sign*.055,sign*.063,plant)
    let angle = min(1.40,max(-.28,atan2(-toe.y,toe.z)-base))
    angle *= smooth(1-phase/.10)+smooth((phase/duty-.4)/.6)
    angle += push*smooth((phase/duty-.55)/.49)*smooth(1-(phase-duty)/.14)
    const goal = boot(q,side,x,z,0,sign*.075,angle,plant,pole)
    goal.target.y += (1-contact)*(max(.025,m.root.y+foot.y-goal.target.y)+drive*impulse)
    return goal
  })
}

function mirror({root,q}: Pose) {
  const reflected: Rotations = {}
  for (const [k,r] of Object.entries(q)) {
    const name = k.replace(/^(Left|Right)/,s=>s==='Left'?'Right':'Left')
    reflected[name] = new Quaternion(r.x,-r.y,-r.z,r.w)
  }
  return {root:root.setX(-root.x),q:reflected}
}

function bake() {
  const clips: Partial<Record<Action,Motion>> = {}
  const {joints} = createSkeleton()
  const values: number[] = []
  const point = new Vector3()
  for (const name of actions) {
    const [n,stride] = strides[name]
    const density = name==='Idle' ? 1 : name==='Sprint'||name==='Jog'||name==='Kick' ? 4 : 2
    const count = n*density+1
    clips[name] = {count,stride,hz:30*density}
    const sample = name==='Idle' ? null : capture(name,thigh+calf)
    for (let i=0;i<count;i++) {
      let t = i/(count-1)
      if (name!=='Kick') t %= 1
      if (name==='SideLeft') t = (t+.5)%1
      let pose = name==='Idle'?idle(t):key(name,sample!,t)
      if (name==='SideLeft') pose = mirror(pose)
      joints.Hips.position.copy(pose.root)
      values.push(...pose.root.toArray())
      for (const bone of jointNames) {
        const r = pose.q[bone].clone()
        if (parents[bone]) r.premultiply(pose.q[parents[bone]].clone().invert())
        const prev = joints[bone].quaternion
        if (i && prev.dot(r)<0) r.set(-r.x,-r.y,-r.z,-r.w)
        prev.copy(r)
        values.push(...r.toArray())
      }
      joints.Hips.updateMatrixWorld()
      for (const s of sides) {
        const foot = joints[s+'Foot'], toe = joints[s+'ToeBase']
        const at = (f: number,h: number,tip=false) => point.set(0,h,f).applyMatrix4((tip?toe:foot).matrixWorld)
        values.push(...at(0,0).toArray(),...at(-.028,-.036).toArray(),...at(.026,.019,true).toArray())
        const ground = soleHeight(s,foot,toe)
        // Unroll the lowest stud back to a virtual flat sole. Holding this
        // position allows the heel to rise without pinning the ankle in space.
        const heading = front.clone().applyQuaternion(pose.q[s+'Foot']).setY(0).normalize()
        const heel = at(sole[0][2],sole[0][1]).clone()
        const ball = at(sole[2][2]-hinge.z,sole[2][1]-hinge.y,true).clone()
        const base = heel.y<ball.y ? heel.addScaledVector(heading,-sole[0][2])
          : ball.addScaledVector(heading,-sole[2][2])
        values.push(max(0,ground),base.x,base.z,atan2(heading.x,heading.z))
      }
    }
  }
  const scale = 20000
  const header = Buffer.from(JSON.stringify({bones:jointNames,clips,scale}))
  const out = Buffer.alloc(4+header.length+values.length*2)
  out.writeUInt32LE(header.length)
  header.copy(out,4)
  values.forEach((v,i)=>{
    if (!Number.isFinite(v)) throw Error('Invalid movement sample')
    out.writeInt16LE(Math.round(v*scale),4+header.length+2*i)
  })
  mkdirSync('public/motion',{recursive:true})
  writeFileSync('public/motion/actions.bin',out)
  console.log(out.length,'bytes',clips)
}
bake()
