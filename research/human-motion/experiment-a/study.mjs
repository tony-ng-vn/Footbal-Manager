import fits from './fits.json' with {type:'json'}
import { Vector3 as V, Quaternion as Q, Euler } from 'three'
import { rest, parents, bend, sides, jointNames } from '../../../src/body/rig.ts'
import { advance } from '../../../src/physics/motion.ts'
import { impact } from '../../../src/physics/strike.ts'
import { RADIUS } from '../../../src/physics/types.ts'

export {fits}
const calibration=fits.kneePriority
export const start = 12.375, duration = .425
export const original = {fit:Object.fromEntries(Object.keys(calibration).map(k=>[k,0]))}
export const trials = {
  reconstruction: {}, mirror: {mirror:true}, faster: {rate:1.2},
  taller: {scale:1.07}, shifted: {offset:-.04}, wide: {offset:.65}
}

// Manual pixels on the decoded 454 x 245 grid. Joint centres are visual estimates.
// Time, shorts centre, face, initial support and swinging ankle, ball.
// Knees in anatomical [right, left] order. At the start the left heel is
// raised behind the right support. Track through overlap by shorts markings.
const knees = [
  [[284,164],[291,171]],[[286,166],[292,172]],[[299,172],[278,166]],
  [[302,172],[275,165]],[[302,171],[274,164]],[[289,174],[275,165]],
  [null,[280,167]],[[268,165],[286,173]],[[260,158],[298,171]],
  [[263,154],[306,164]],[[277,158],[309,167]],[[295,163],null]
]

export function project({x,y,z}){
  return [75*(.342*x-.94*z),75*(.33*(.94*x+.342*z)-.944*y)]
}

export const marks = [
  [12.375,[295,145],[287,88],[303,198],[325,170],[268,199]],
  [12.4,[296,145],[287,89],[306,199],[321,172],[267,200]],
  [12.44,[293,146],[286,92],[317,199],[306,185],[265,198]],
  [12.48,[290,146],[283,93],[327,195],[280,193],[262,196]],
  [12.52,[287,147],[280,93],[333,190],[270,195],[248,190]],
  [12.56,[285,147],[275,94],[322,182],[278,197],[234,186]],
  [12.6,[286,146],[270,96],[308,182],[292,197],[221,184]],
  [12.64,[284,147],[265,97],[289,185],[306,195],[211,182]],
  [12.68,[283,148],[263,95],[277,186],[322,193],null],
  [12.72,[288,147],[266,92],[271,186],[336,188],null],
  [12.76,[297,146],[273,90],[282,188],[340,178],[203,174]],
  [12.8,[306,148],[284,89],[302,194],[337,170],[206,175]]
].map(([time,Hips,Head,RightFoot,LeftFoot,ball],i)=>({RightLeg:knees[i][0],LeftLeg:knees[i][1],time,Hips,Head,LeftFoot,RightFoot,ball}))

const rotation = (yaw=0,pitch=0,roll=0)=>new Q().setFromEuler(new Euler(pitch,yaw,roll,'YXZ'))
const offset = n=>new V(...rest[n]).sub(new V(...rest[parents[n]]))
const clamp = t=>Math.min(1,Math.max(0,t))
const ease = t=>t*t*(3-2*t)
const arc = t=>Math.sin(Math.PI*t)**2
const mix = (a,b,t)=>a+(b-a)*t

// World-space ankle targets. Transfer between fixed footprints, with a separate
// backswing and opening of the striking boot. The ball is never an input.
function step(support,t,fit) {
  const {back,width,lift,travel,release,land,height,settle}=fit
  const u = clamp((t-.108-release)/(.267+land-release)), v = clamp(t/.155), w = clamp((t-.283)/.18)
  if(support) return {
    point:new V(mix(-.13+width,-.39,ease(u)),.09+(.19+lift)*arc(u),mix(-.055+back,1.165+travel,ease(u))),
    yaw:.1-.48*ease(u), pitch:.68*arc(u), planted:u===0 || u===1
  }
  const descent=ease(clamp(t/(.155+settle)))
  return {
    point:new V(.12+.055*arc(v)-.28*ease(w),.09+(.28+height)*(1-descent)+.34*ease(w),
      -.37+.90*ease(v)+.055*ease(w)),
    yaw:.12+.37*arc(v)-.24*ease(w),pitch:.94*(1-descent)+.99*ease(w),
    planted:v===1 && descent===1 && w===0
  }
}

export function pose(t,{mirror=false,scale=1,fit=calibration}={}) {
  const {rise,drop,twist,kneeTurn,splay,sway}=fit
  const sign=mirror?-1:1
  const drive=clamp((t-.11)/.29), load=clamp(t/.155)
  const reach=arc(clamp((t+.018)/.225))
  const turn=ease(clamp((t-.09)/.24))
  const yaw=.24-.62*turn
  const p={}, q={}, plants=[]
  const root=new V(.025-.31*ease(drive)+sway*reach,.805+rise-(.072+drop)*ease(load)+.052*arc(drive),
    2.02*t+1.94*Math.max(0,t-.11)**2)
  const feet=sides.map(side=>step((side==='Right')!==mirror,t,fit))
  // Lower the pelvis when either foot would otherwise require stretching.
  const hips=rotation(sign*(yaw+(-.34+twist)*reach+.18*arc(drive)))
  for(const [i,side] of sides.entries()){
    const f=feet[i].point
    f.x*=sign
    const h=offset(side+'UpLeg').applyQuaternion(hips)
    const L=offset(side+'Leg').length()+offset(side+'Foot').length()-.006
    root.y=Math.min(root.y,f.y+Math.sqrt(L*L-(root.x*sign+h.x-f.x)**2-(root.z+h.z-f.z)**2))
  }
  root.x*=sign
  function place(n,r) {
    const parent=parents[n]
    p[n]=parent?offset(n).applyQuaternion(q[parent]).add(p[parent]):root
    q[n]=r
  }
  place('Hips',hips)
  const lean=.14+.25*turn
  const chest=yaw+.42*reach-.23*arc(drive)
  for(const [i,n] of ['Spine','Spine1','Spine2'].entries()){
    const a=(i+1)/3
    place(n,rotation(sign*mix(yaw,chest,a),lean*a,sign*(.13*turn-.06*reach)))
  }
  place('Neck',rotation(sign*yaw,lean+.17))
  place('Head',rotation(sign*(-.24+.22*turn),.48-.37*turn))
  for(const [i,s] of sides.entries()){
    const left=(i===0)!==mirror, dir=i===0?1:-1
    const f=feet[i]
    if(f.planted) plants.push(s)
    const hip=s+'UpLeg', knee=s+'Leg', ankle=s+'Foot'
    const aim=(name,child,d)=>place(name,new Q().setFromUnitVectors(offset(child).normalize(),d.normalize()))
    const origin=offset(hip).applyQuaternion(hips).add(root)
    const axis=f.point.clone().sub(origin), length=axis.length()
    const pole=new V(dir*(.18+splay*reach),0,1).applyQuaternion(rotation(sign*(f.yaw+kneeTurn*reach)))
    const k=bend(origin,axis.normalize(),length,offset(knee).length(),offset(ankle).length(),pole)
    aim(hip,knee,k.clone().sub(origin))
    aim(knee,ankle,f.point.clone().sub(k))
    place(ankle,rotation(sign*f.yaw,f.pitch))
    place(s+'ToeBase',q[ankle])
    place(s+'Shoulder',q.Spine2)
    const pump=Math.sin((t-.19)*14)
    const swing=left?pump:-pump
    const lift=left?0:reach
    const direction=(x,y,z)=>new V(dir*x,y,z).applyQuaternion(rotation(sign*yaw))
    aim(s+'Arm',s+'ForeArm',direction(.33+.52*reach,-1+1.51*lift,.76*swing+.23*lift))
    const elbow=.98+.85*swing+.65*lift+.32*turn
    aim(s+'ForeArm',s+'Hand',direction(.1+.23*reach,-Math.cos(elbow),Math.sin(elbow)))
    place(s+'Hand',q[s+'ForeArm'])
  }
  for(const n of jointNames) p[n].multiplyScalar(scale)
  return {p,q,plants}
}

// Y-up body to Z-up physics. Test rounded boot samples at 480 Hz.
const pitch=v=>({x:v.z,y:v.x,z:v.y})
const field={surface:'dry',wind:{x:0,y:0,z:0}}
export function run(options={}) {
  const {scale=1,mirror=false,rate=1,offset=0}=options
  const sign=mirror?-1:1, dt=duration/204/rate
  const ball={position:{x:.485*scale,y:sign*(.055*scale+offset),z:0},
    velocity:{x:.9,y:0,z:0},spin:{x:0,y:.9/RADIUS,z:0}}
  const frames=[],hits=[]
  let previous=[]
  for(let i=0;i<=204;i++){
    const t=i/480, body=pose(t,options)
    const centre=()=>new V(ball.position.y,ball.position.z+RADIUS,ball.position.x)
    const boots=sides.flatMap(s=>[-.01,.068,.145].map(z=>
      new V(0,-.025,z).multiplyScalar(scale).applyQuaternion(body.q[s+'Foot']).add(body.p[s+'Foot'])))
    if(i){
      advance(ball,field,dt)
      for(const [j,b] of boots.entries()){
        const n=centre().sub(b)
        if(n.length()>RADIUS+.055*scale) continue
        const velocity=b.clone().sub(previous[j]).divideScalar(dt)
        if(impact(ball,pitch(velocity),pitch(n.normalize()))){
          hits.push({elapsed:i*dt,side:sides[Math.floor(j/3)],velocity:[ball.velocity.y,ball.velocity.z,ball.velocity.x],support:body.plants,speed:Math.hypot(...Object.values(ball.velocity))})
          break
        }
      }
    }
    previous=boots
    if(i%4===0) frames.push({...body,time:start+t,elapsed:i*dt,ball:centre()})
  }
  return {frames,hits}
}
