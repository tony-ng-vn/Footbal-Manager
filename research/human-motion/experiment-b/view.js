import { soleHeight } from '../../../src/body/boots.ts'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { loadRecordings } from '../../../src/body/recordings.ts'
import { prefix, parents, rest } from '../../../src/body/rig.ts'

const render = new T.WebGLRenderer({canvas:document.querySelector('canvas'),antialias:true})
const scene = new T.Scene()
scene.background = new T.Color(0x315956)
const camera = new T.PerspectiveCamera(32,1,.1,50)
const light = new T.DirectionalLight(0xfff5e2,2)
light.position.set(2,4,3)
scene.add(light,new T.HemisphereLight(0xffffff,0xddddff,1.8),new T.GridHelper(20,40,0x76948b,0x446865))
const player = (await new GLTFLoader().loadAsync('/models/footballer.glb')).scene
scene.add(player)
const bone = name => player.getObjectByName(prefix+name)
const V = T.Vector3
if(location.search==='?control'){
  render.setSize(540,540,false)
  const clip = (await loadRecordings()).find(c=>c.name==='10_01')
  const mixer = new T.AnimationMixer(player)
  mixer.clipAction(clip).play()
  mixer.setTime(4.8)
  const centre = bone('Hips').getWorldPosition(new V()).setY(.95)
  window.renderControl = (t,angle)=>{
    mixer.setTime(t)
    const a = angle*Math.PI/180
    camera.position.set(5*Math.sin(a),0,5*Math.cos(a)).add(centre)
    camera.lookAt(centre)
    render.render(scene,camera)
    const joints = {}
    for(const name in rest){
      joints[name] = bone(name).getWorldPosition(new V()).applyMatrix4(camera.matrixWorldInverse).toArray()
    }
    const contact = ['Left','Right'].map(s=>soleHeight(s,bone(s+'Foot'),bone(s+'ToeBase')) < .035)
    return {t,joints,contact,image:render.domElement.toDataURL('image/jpeg',.95)}
  }
}else if(!location.search){
  await demo()
}

// Use the rig's neutral offsets. Fit swing only, leaving unobserved twist at rest.
function fit(points,yaw){
  const hips = bone('Hips')
  hips.position.set(.68,0,0)
  hips.quaternion.setFromAxisAngle(new V(0,1,0),yaw)
  const chest = points.LeftArm.clone().lerp(points.RightArm,.5)
  const across = points.LeftArm.clone().sub(points.RightArm)
  const forward = across.cross(chest).normalize()
  const up = chest.normalize()
  const basis = new T.Matrix4().makeBasis(up.clone().cross(forward),up,forward)
  for(const name in parents){
    if(name==='Hips') continue
    const joint = bone(name)
    joint.quaternion.identity()
    const inverse = joint.parent.getWorldQuaternion(new T.Quaternion()).invert()
    if(name==='Spine'){
      joint.quaternion.setFromRotationMatrix(basis).premultiply(inverse)
    }else if(points[name]){
      const child = Object.keys(points).find(k=>parents[k]===name)
      if(!child) continue
      const dir = points[child].clone().sub(points[name]).applyQuaternion(inverse)
      joint.quaternion.setFromUnitVectors(bone(child).position.clone().normalize(),dir.normalize())
    }
  }
  player.updateMatrixWorld(true)
  hips.position.y = -Math.min(...['Left','Right'].map(s=>soleHeight(s,bone(s+'Foot'),bone(s+'ToeBase'))))
}

async function demo(){
  render.setSize(960,520,false)
  camera.aspect = 960/520
  camera.updateProjectionMatrix()
  camera.position.set(0,1,4.2)
  const group = new T.Group()
  scene.add(group)
  const $ = s=>document.querySelector(s)
  const slider = $('input')
  const takes = await Promise.all(['motion','drill'].map(k=>fetch('./'+k+'.json').then(r=>r.json())))
  let data, playing=true, side=false, start
  function display(){
    const row = data.frames[+slider.value]
    $('output').textContent = row.t.toFixed(3)+' s · '+(row.joints ?
      row.contact.map((v,i)=>['L','R'][i]+(v===null?' ?':v?' support':' –')).join(' / ') : 'Track lost')
    player.visible = group.visible = !!row.joints
    for(const m of group.children) m.geometry.dispose()
    group.clear()
    if(row.joints){
      player.rotation.y = 0
      const points = Object.fromEntries(data.names.map((k,i)=>[k,new V(...row.joints[i])]))
      fit(points,row.yaw)
      player.rotation.y = side?Math.PI/2:0
      group.position.set(-.68,player.getObjectByName(prefix+'Hips').position.y,0)
      const segments = []
      for(const [i,k] of data.names.entries()){
        const dot = new T.Mesh(new T.SphereGeometry(.031),row.visibility[i]<.5 ? weak : strong)
        dot.position.copy(points[k])
        group.add(dot)
        if(points[parents[k]]) segments.push(points[k],points[parents[k]])
      }
      const {LeftArm:a,RightArm:b,LeftUpLeg:c,RightUpLeg:d} = points
      segments.push(a,b,c,d,a,c,b,d)
      group.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(segments),line))
    }
    render.render(scene,camera)
  }
  const strong = new T.MeshBasicMaterial({color:0x89ffe1})
  const weak = new T.MeshBasicMaterial({color:0xff985a})
  const line = new T.LineBasicMaterial({color:0xf5f1e4})
  function reset(){
    start = performance.now()-2000*(data.frames[slider.value].t-data.frames[0].t)
    display()
  }
  $('#take').onchange = ()=>{
    data = takes[$('#take').selectedIndex]
    slider.max = data.frames.length-1
    slider.value = 0
    reset()
  }
  $('#play').onclick = ()=>{
    playing = !playing
    $('#play').textContent = playing?'Pause':'Play'
    reset()
  }
  $('#view').onclick = ()=>{
    side = !side
    player.rotation.y = group.rotation.y = side?Math.PI/2:0
    // Rotate the pair around their separate centres.
    player.position.set(side?.68:0,0,side?.68:0)
    display()
  }
  slider.oninput = ()=>{ if(playing) $('#play').click(); reset() }
  $('#take').onchange()
  function tick(now){
    if(playing){
      const t = data.frames[0].t+(now-start)/2000
      let i = data.frames.findLastIndex(r=>r.t<=t)
      if(t>=data.frames.at(-1).t+1/12){ i=0; start=now }
      if(i>=0 && i!==+slider.value){ slider.value=i; display() }
    }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
