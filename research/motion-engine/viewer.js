import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { apply } from './pose.ts'
import { prefix, jointNames, rest, parents } from '../../src/body/rig.ts'
import { RADIUS, DT } from '../../src/physics/types.ts'
import { simulate, modes } from './live.ts'

const $ = id => document.getElementById(id)
const { model, keys, poses, examples } = window.lab
const canvas = document.querySelector('canvas')
const gl = new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
gl.setScissorTest(true)
const camera = new T.PerspectiveCamera(34,1,.02,70)
const {scene: template} = await new GLTFLoader().parseAsync(
  Uint8Array.from(atob(model), c=>c.charCodeAt(0)).buffer,'')
const scene = new T.Scene()
const joints = {}
template.traverse(o=>{
  if (o.isBone) joints[o.name.slice(prefix.length)] = o
  if (o.isMesh) o.frustumCulled = false
})
const rig = {root:template,joints}
const bind = jointNames.map(k=>joints[k].position.clone())
for (const [i,k] of jointNames.entries()) {
  const local = new T.Vector3(...rest[k])
  if (parents[k]) local.sub(new T.Vector3(...rest[parents[k]]))
  if (bind[i].distanceTo(local)>.00001) throw Error('Rig mismatch at '+k)
}
scene.background = new T.Color(0xbad9cb)
scene.fog = new T.Fog(0xbad9cb,7,28)
const sun = new T.DirectionalLight(0xfff5df,2.6)
sun.position.set(4,7,4)
const rim = new T.DirectionalLight(0xfffdee,1.65)
rim.position.set(-3,5,-4)
scene.add(template,sun,rim,new T.HemisphereLight(0xfffaff,0xddeaff,1.7))
const turf = document.createElement('canvas')
turf.width = turf.height = 512
const brush = turf.getContext('2d')
brush.fillStyle='#47805e'
brush.fillRect(0,0,512,512)
brush.fillStyle='#518966'
brush.fillRect(0,0,512,256)
let seed=42
const rand=()=> (seed=seed*16807%2147483647)/2147483647
for(let i=0;i<70000;i++){
  brush.fillStyle=rand()>.5?'#efefa417':'#133e2425'
  brush.fillRect(rand()*512,rand()*512,1,2)
}
brush.fillStyle='#ecf9dc70'
brush.fillRect(0,0,4,512)
const texture=new T.CanvasTexture(turf)
texture.colorSpace=T.SRGBColorSpace
texture.wrapS=texture.wrapT=T.RepeatWrapping
texture.repeat.set(10,10)
texture.offset.set(.63,.13)
texture.anisotropy=8
const turfMesh = new T.Mesh(new T.PlaneGeometry(56,56),new T.MeshBasicMaterial({map:texture}))
turfMesh.rotation.x=-Math.PI/2
scene.add(turfMesh)
function shadow(w,d) {
  const m=new T.Mesh(new T.CircleGeometry(1,48),new T.MeshBasicMaterial({color:0x102d25,transparent:true,opacity:.32}))
  m.scale.set(w,d,1)
  m.rotation.x=-Math.PI/2
  scene.add(m)
  return m
}
const shade=shadow(.41,.24), dot=shadow(.115,.095)
const ball=new T.Mesh(new T.IcosahedronGeometry(RADIUS,2),new T.MeshStandardMaterial({color:0xfffce7,flatShading:true}))
ball.add(new T.LineSegments(new T.EdgesGeometry(new T.IcosahedronGeometry(RADIUS+.001,1)),
  new T.LineBasicMaterial({color:0x314345})))
scene.add(ball)
function panel(side,pose,position) {
  if (!pose.offsets) jointNames.forEach((k,i)=>joints[k].position.copy(bind[i]))
  apply(rig,pose)
  shade.position.set(pose.root[0],.002,pose.root[2])
  ball.visible=dot.visible=!!position
  if(position){
    ball.position.set(position.x,position.z+RADIUS,position.y)
    dot.position.set(position.x,.003,position.y)
  }
  const w=canvas.width/2,h=canvas.height
  gl.setViewport(side*w,0,w,h)
  gl.setScissor(side*w,0,w,h)
  gl.render(scene,camera)
}
const tabs=[...document.querySelectorAll('#tabs button')]
const stages=['fixed','raw','steer','blend','limit','solve','grounded']
const names=['Fixed lengths','Interpolated','Steered 15 degrees','Blended','Angular limit','Locks and leg solve','Floor fit for contact']
const controls=['Nominal touch','Shift +10 cm','Miss +30 cm','Ball absent','Collider disabled','Right boot raised','Unreachable +2 m']
let tab=0, choice=0, playing=true, tick=0, runs, count, jump, last=0
function setup(n) {
  tab=n
  tabs.forEach((b,i)=>b.setAttribute('aria-pressed',i===n))
  const labels=[controls,names,examples.map(({label,event})=>label+' / '+event.peak.toFixed(1)+' deg')][n]
  $('choice').replaceChildren(...labels.map((label,i)=>new Option(label,i)))
  $('view').selectedIndex=0
  select(0)
}
function select(i) {
  choice=i
  if (tab===0 && modes[i]==='far') $('view').selectedIndex=3
  $('choice').selectedIndex=i
  let text
  if (tab===0) {
    runs=[simulate(poses,'disabled'),simulate(poses,modes[i])]
    const e=runs[1].events[0]
    count=runs[1].frames.length
    jump=e ? Math.round(e.tick+e.fraction)-runs[1].frames[0].tick : -1
    text=['Free roll / collider off',controls[i],(e?
      'Right boot at '+e.time.toFixed(3)+' s. The sampled shoe gap is '+(e.surfaceGap*1000).toFixed(1)+' mm.':
      'No contact. The body continues through the full interval.')+
      ' The ball starts once. The body follows the floor-fitted take. Each loop resets both.']
  } else if (tab===1) {
    count=300
    jump=255
    text=['Original viewer fit',names[i],'Both views use the same model and camera. The left holds each original observation. The right applies the selected processing stage. Only the last option uses the separate floor fit.']
  } else {
    const {poses:p,event:e,start}=examples[i]
    count=p.length
    jump=e.tick-start
    text=['Before leg solve','After leg solve',e.joint+' at '+(e.tick/60).toFixed(3)+' s. The local rotation changes by '+e.stages[2].toFixed(1)+' degrees before the solve and '+e.peak.toFixed(1)+' degrees after it.']
  }
  ;[$('first').textContent,$('second').textContent,$('note').textContent]=text
  $('event').disabled=jump<0
  $('event').textContent=['Jump to impact','Source spike','Jump to frame'][tab]
  $('scrub').max=count-1
  tick=0
  draw()
}
function draw() {
  const i=Math.min(count-1,Math.floor(tick))
  let time, centre, pair
  if(tab===0){
    const frame=runs[1].frames[i]
    time=frame.time
    centre=-.54
    pair=runs.map(r=>[r.frames[i].pose,r.frames[i].ball?.position])
  } else if(tab===1){
    const row=poses[i*2], key=keys[row.index]
    time=row.time
    centre=row.raw.root[0]
    pair=[[key.reference],[choice===0?key.fixed:row[stages[choice]]]]
  } else {
    const example=examples[choice], p=example.poses[i]
    time=(example.start+i)/60
    centre=p.root[0]
    pair=[[{...p,q:p.limit}],[p]]
  }
  const w=Math.round(canvas.clientWidth*devicePixelRatio/2)*2, h=Math.round(canvas.clientHeight*devicePixelRatio)
  if (w!==canvas.width || h!==canvas.height) gl.setSize(w,h,false)
  camera.aspect=w/2/h
  camera.updateProjectionMatrix()
  const view=$('view').selectedIndex, close=view===2
  const target=new T.Vector3(centre,close?.29:.82,tab===2?pair[0][0].root[2]:.05)
  const vector=[[-.3,.25,1],[1,.28,.35],[-.18,.48,1],[-.5,.65,1]][view]
  const distance=(close?1.8:view===3?8:3.65)*Math.max(1,.83/camera.aspect)
  camera.position.copy(target).addScaledVector(new T.Vector3(...vector).normalize(),distance)
  camera.lookAt(target)
  pair.forEach(([p,b],s)=>panel(s,p,b))
  $('scrub').value=i
  document.querySelector('output').textContent=time.toFixed(3)+' s'
}
function play(value) {
  playing=value
  $('play').textContent=value?'Pause':'Play'
}
tabs.forEach((b,i)=>b.onclick=()=>setup(i))
$('choice').onchange=()=>select($('choice').selectedIndex)
$('view').onchange=draw
$('event').onclick=()=>{play(false);tick=jump;draw()}
$('play').onclick=()=>play(!playing)
$('scrub').oninput=()=>{play(false);tick=+$('scrub').value;draw()}
window.onresize=draw
function animate(now){
  if(playing && last){
    tick=(tick+(now-last)/1000*Number($('speed').value)*(tab===0?1/DT:60))%count
    draw()
  }
  last=now
  requestAnimationFrame(animate)
}
setup(0)
requestAnimationFrame(animate)
window.events=()=>runs[1].events
window.frame=(n,i,t)=>{
  play(false)
  if(n!==tab) setup(n)
  if(i!==choice) select(i)
  tick=t
  draw()
  return canvas.toDataURL('image/jpeg',.95).split(',')[1]
}
