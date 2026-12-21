import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {Wardrobe,defaultLook} from '../../../src/body/footballer.ts'
import {parents,jointNames} from '../../../src/body/rig.ts'
import {run,trials,original,fits} from './study.mjs'

const get=s=>document.querySelector(s)
const canvas=get('canvas'), slider=get('input'), video=get('video')
const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.01,50)
const renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
renderer.setSize(908,490,false)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFSoftShadowMap
const controls=new OrbitControls(camera,canvas)
controls.target.set(-.22,.82,.69)
camera.position.set(5,2.78,2.59)
controls.maxPolarAngle=Math.PI*.49
const h=1.23
Object.assign(camera,{top:h,bottom:-h,left:-h*454/245,right:h*454/245})
camera.updateProjectionMatrix()
controls.update()
scene.background=new T.Color('#446d5a')
scene.add(new T.HemisphereLight(0xffffff,0xe1e5ff,1.8))
const sun=new T.DirectionalLight(0xfff4df,2.3)
sun.position.set(3,7,-2)
sun.castShadow=true
sun.shadow.mapSize.set(1024,1024)
sun.shadow.normalBias=.008
scene.add(sun)
const turf=new T.Mesh(new T.PlaneGeometry(40,40),new T.MeshStandardMaterial({color:0x396853}))
turf.rotation.x=-Math.PI/2
turf.receiveShadow=true
scene.add(turf)
const grid=new T.GridHelper(24,24,0x69947a,0x527961)
grid.position.y=.002
scene.add(grid)
const {mesh,joints}=new Wardrobe().player({...defaultLook,kit:'Amber',number:0})
mesh.frustumCulled=false
const ball=new T.Mesh(new T.SphereGeometry(.11,32,20),new T.MeshStandardMaterial())
ball.castShadow=true
scene.add(mesh,ball)
let clip,playing=true,elapsed=0,last=performance.now()
function select(){
  const options=[...Object.values(trials),original,{fit:fits.wideBounds},{fit:fits.restricted}][get('#trial').selectedIndex]
  clip=run(options)
  mesh.scale.setScalar(options.scale??1)
  elapsed=0
}
select()
get('#trial').onchange=select
function play(active){
  playing=active
  get('#play').textContent=playing?'Pause':'Play'
}
get('#play').onclick=()=>play(!playing)
slider.oninput=()=>{play(false);elapsed=clip.frames[+slider.value].elapsed}
get('[type=file]').onchange=e=>{
  const file=e.target.files[0]
  if(!file)return
  if(video.src)URL.revokeObjectURL(video.src)
  video.src=URL.createObjectURL(file)
  video.onloadedmetadata=()=>{get('#source').hidden=false;play(false)}
  video.onerror=()=>{get('#source figcaption').textContent='Unsupported video codec';get('#source').hidden=false}
}
function draw(now){
  const end=clip.frames.at(-1).elapsed
  if(playing)elapsed=(elapsed+Math.max(0,now-last)*.001*Number(get('#speed').value))%end
  last=now
  const index=Math.round(51*elapsed/end)
  slider.value=index
  const {p,q,time}=clip.frames[index]
  joints.Hips.position.copy(p.Hips).divideScalar(mesh.scale.x)
  for(const n of jointNames){
    const local=joints[n].quaternion
    if(parents[n])local.copy(q[parents[n]]).invert().multiply(q[n])
    else local.copy(q[n])
  }
  ball.position.copy(clip.frames[index].ball)
  if(video.readyState && !video.seeking && Math.abs(video.currentTime-time)>.003)video.currentTime=time
  get('output').textContent=time.toFixed(3)+' s'
  const hit=clip.hits[0]
  get('#state').textContent=hit?
    (elapsed<hit.elapsed?'Upcoming':'Recorded')+' · '+hit.side+' boot at +'+hit.elapsed.toFixed(3)+' s · '+hit.speed.toFixed(2)+' m/s':'No contact'
  renderer.render(scene,camera)
  requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
