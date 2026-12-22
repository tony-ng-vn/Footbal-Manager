import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { Wardrobe } from './footballer.ts'
import { Animator } from './animation.ts'
import { loadRecordings } from './recordings.ts'
import { jointNames, parents, sides } from './rig.ts'
import { soleHeight } from './boots.ts'
import { parseMotion, frameAt, type Sample } from './comparison.ts'
import { timestamps } from './video-steps.ts'

const el = (id:string) => document.getElementById(id)!
const input = (id:string) => el(id) as HTMLInputElement
const video = document.querySelector('video')!
const seek = input('seek')
const wardrobe = new Wardrobe()
let time = 0, playing = false, prior = performance.now()
let videoTimes:number[] = []
const notice = 'Clips may use different footage and clocks. Set each JSON start on the video timeline manually. Dim joints have lower visibility. Drag to orbit and scroll to zoom. Mint rings mark support estimates. Gold marks the recorded mass centre or a dashed hip projection. Trails show the last half second.'
const panels: ReturnType<typeof panel>[] = []

function panel(title:string, clips:T.AnimationClip[], index:number) {
  const section = document.querySelector('template')!.content.querySelector('section')!.cloneNode(true) as HTMLElement
  document.querySelector('main')!.append(section)
  section.querySelector('strong')!.textContent = title
  const select = section.querySelector('select')!
  select.setAttribute('aria-label',title+' recording')
  const data = section.querySelector('input')!
  data.setAttribute('aria-label',title+' JSON')
  const overlay = section.querySelector('p')!
  const align = section.querySelector<HTMLElement>('.align')!
  const start = align.querySelector<HTMLInputElement>('[type=number]')!
  const sample = align.querySelector<HTMLInputElement>('[type=range]')!
  const counter = align.querySelector('output')!
  for (const field of [start,sample]) field.setAttribute('aria-label',title+' '+field.parentElement!.textContent!.trim())
  const info = section.querySelector('footer')!
  clips.forEach((clip,i) => select.add(new Option('CMU '+clip.name,String(i))))
  select.value = String(index)
  let frames:Sample[] = [], times:number[] = []
  const canvas = section.querySelector('canvas')!
  const renderer = new T.WebGLRenderer({canvas,antialias:true})
  renderer.setPixelRatio(Math.min(2,devicePixelRatio))
  const scene = new T.Scene()
  scene.background = new T.Color(0x13201f)
  const camera = new T.PerspectiveCamera(33,1,.02,150)
  camera.position.set(1.3,1.45,3.45)
  const controls = new OrbitControls(camera,canvas)
  controls.target.set(0,.9,0)
  controls.enablePan = false
  controls.minDistance = .6
  controls.maxDistance = 20
  controls.maxPolarAngle = Math.PI/2
  controls.update()
  controls.addEventListener('change',() => renderer.render(scene,camera))
  new ResizeObserver(() => {
    camera.aspect = canvas.clientWidth / canvas.clientHeight
    camera.updateProjectionMatrix()
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    renderer.render(scene,camera)
  }).observe(canvas)
  const sun = new T.DirectionalLight(0xfff2e1,2.1)
  sun.position.set(2,5,4)
  const actor = new Animator(wardrobe.player(),[])
  const grid = new T.GridHelper(12,24,0x668d83,0x2c4541)
  scene.add(grid,new T.HemisphereLight(0xffffff,0xb9d7d3,2),sun,actor.mesh)

  function line(color:number,dashed=false) {
    const params = {color,depthTest:false}
    const material = dashed ? new T.LineDashedMaterial({...params,dashSize:.05,gapSize:.04}) : new T.LineBasicMaterial(params)
    const path = new T.Line(new T.BufferGeometry(),material)
    path.renderOrder = 2
    scene.add(path)
    return path
  }
  const projection = line(0xf2ba47,true)
  const trails = [line(0x38cee5),line(0xff9071),line(0xffffff)]
  const links = new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({vertexColors:true,depthTest:false}))
  const pins = new T.Points(new T.BufferGeometry(),new T.PointsMaterial({vertexColors:true,size:5,sizeAttenuation:false,depthTest:false}))
  links.renderOrder = 3
  pins.renderOrder = 4
  const ball = new T.Mesh(new T.SphereGeometry(.11),new T.MeshStandardMaterial())
  const mass = new T.Mesh(new T.SphereGeometry(.04),new T.MeshBasicMaterial({color:0xf2ba47,depthTest:false}))
  mass.renderOrder = 5
  scene.add(links,pins,ball,mass)
  const rings = sides.map(() => {
    const ring = new T.Mesh(new T.RingGeometry(.12,.15,32),new T.MeshBasicMaterial({color:0x87f9bb,side:T.DoubleSide}))
    ring.rotation.x = -Math.PI/2
    scene.add(ring)
    return ring
  })

  // Cache the fitted CMU joints so stepping backwards and forwards uses
  // identical source samples for the overlay, trails and rig.
  function recording(clip:T.AnimationClip) {
    return Array.from(clip.tracks[0].times,(t,i) => {
      actor.inspect(clip,i)
      const sample:Sample = {time:t,joints:{},contacts:{}}
      for (const name of jointNames) {
        sample.joints[name] = new T.Vector3().setFromMatrixPosition(actor.joints[name].matrixWorld).toArray()
      }
      for (const side of sides) {
        sample.contacts[side==='Left'?'left':'right'] = soleHeight(side,actor.joints[side+'Foot'],actor.joints[side+'ToeBase']) < .01
      }
      return sample
    })
  }
  const cache = new Map<number,Sample[]>()
  let imported:Sample[] = []
  function choose() {
    if (select.value==='json') frames = imported
    else {
      const key = +select.value
      if (!cache.has(key)) cache.set(key,recording(clips[key]))
      frames = cache.get(key)!
    }
    align.hidden = select.value!=='json'
    sample.max = String(frames.length-1)
    times = align.hidden ? frames.map(f=>f.time) : frames.map(f=>+start.value+(f.time-frames[0].time))
    grid.visible = !frames[0].visibility
    section.querySelector('strong')!.textContent = frames[0].visibility ? title[0]+' / Capture' :
      frames[0].plants ? title[0]+' / Recreation' : title
  }
  choose()
  select.onchange = () => { choose(); pause(); draw(times[0]) }
  start.onchange = () => {
    if (!start.value || !start.validity.valid) start.value = String(times[0])
    choose()
    pause()
    draw(times[0])
  }
  align.querySelector('button')!.onclick = () => { pause(); draw(times[0]) }
  sample.oninput = () => { pause(); draw(times[+sample.value]) }
  data.onchange = async () => {
    const file = data.files?.[0]
    if (!file) return
    try {
      imported = parseMotion(JSON.parse(await file.text()))
      start.value = String(imported[0].time)
      let option = select.querySelector<HTMLOptionElement>('[value=json]')
      if (!option) select.add(option = new Option('','json'))
      option.textContent = file.name
      select.value = 'json'
      el('status').textContent = notice
      choose()
      pause()
      draw(times[0])
    } catch (e) {
      el('status').textContent = title+' could not load '+file.name+'. '+String(e)
    }
    data.value = ''
  }
  function plot(obj:T.Line|T.Points, points:T.Vector3[], colors?:number[]) {
    obj.visible = points.length>0
    if (!obj.visible) return
    const attr = obj.geometry.getAttribute('position')
    if (attr && attr.count!==points.length) {
      obj.geometry.dispose()
      obj.geometry = new T.BufferGeometry()
    }
    obj.geometry.setFromPoints(points)
    if (colors) obj.geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    obj.geometry.computeBoundingSphere()
  }
  function show(t:number) {
    const i = frameAt(times,t)
    sample.value = String(Math.max(0,i))
    counter.value = i<0 ? '-' : String(i)
    overlay.hidden = i>=0
    canvas.style.visibility = i<0?'hidden':'visible'
    if (i<0) {
      overlay.textContent = 'Outside recording'
      info.textContent = times[0].toFixed(3)+' - '+times.at(-1)!.toFixed(3)+' s'
      return
    }
    const f = frames[i]
    const label = f.visibility ? f.recording+' / hip-relative / approximate ' :
      f.plants ? 'Inferred pose / approximate ' : ''
    const stamp = label+f.time.toFixed(3)+' s'
    const between = f.visibility && times[i+1]-times[i]>=.15 && t>times[i]
    if (f.visibility && (between || !Object.keys(f.joints).length)) {
      overlay.hidden = false
      overlay.textContent = 'No accepted pose / identity uncertain'
      canvas.style.visibility = 'hidden'
      info.textContent = between ? 'Gap between capture samples' : stamp+' / No world position or contact'
      return
    }
    actor.mesh.visible = select.value!=='json'
    if (actor.mesh.visible) actor.inspect(clips[+select.value],i)
    const all = Object.entries(f.joints)
    const root = f.visibility ? [0,0,0] : f.joints.Hips ?? all[0]?.[1]
    if (root) {
      const target = new T.Vector3(root[0],f.visibility ? -.1 : .9,root[2])
      camera.position.add(target.clone().sub(controls.target))
      controls.target.copy(target)
    }
    const showRig = input('skeleton').checked || !actor.mesh.visible
    const segments:T.Vector3[] = []
    const dots:T.Vector3[] = [], edges:number[] = [], colors:number[] = []
    const tint = (name:string,hex:number) => new T.Color(hex).multiplyScalar(.08+.92*(f.visibility?.[name] ?? 1)).toArray()
    function connect(a:string,b:string) {
      if (!f.joints[a] || !f.joints[b]) return
      segments.push(new T.Vector3(...f.joints[a]),new T.Vector3(...f.joints[b]))
      edges.push(...tint(a,0xc5f9f1),...tint(b,0xc5f9f1))
    }
    if (showRig) for (const [name,p] of all) {
      dots.push(new T.Vector3(...p))
      colors.push(...tint(name,0xffce6b))
      let parent = parents[name]
      if (!f.visibility && !f.plants) while (parent && !f.joints[parent]) parent = parents[parent]
      connect(name,parent)
    }
    if (f.visibility) {
      connect('LeftArm','RightArm')
      connect('LeftUpLeg','RightUpLeg')
      for (const side of sides) connect(side+'Arm',side+'UpLeg')
    }
    plot(links,segments,edges)
    plot(pins,dots,colors)
    ball.visible = !!f.ball
    if (f.ball) ball.position.fromArray(f.ball)
    const center = f.centerOfMass ?? f.joints.Hips
    mass.visible = input('balance').checked && !!f.centerOfMass
    if (f.centerOfMass) mass.position.fromArray(f.centerOfMass)
    plot(projection,input('balance').checked && center ? [new T.Vector3(...center),new T.Vector3(center[0],0,center[2])]:[])
    if (projection.visible) projection.computeLineDistances()
    const support = sides.map((side,j) => {
      const foot = f.joints[side+'Foot']
      const contact = j?f.contacts.right:f.contacts.left
      rings[j].visible = input('contacts').checked && !!foot && contact===true
      if (foot) rings[j].position.set(foot[0],.01,foot[2])
      return side[0]+' '+(contact===undefined?'?':contact?'down':'up')
    })
    trails.forEach((trail,j) => {
      const points:T.Vector3[] = []
      if (input('trails').checked) for (let k=i;k>=0 && times[k]>=t-.5;k--) {
        if (f.visibility && k<i && times[k+1]-times[k]>=.15) break
        const p = j===2?frames[k].ball:frames[k].joints[sides[j]+'Foot']
        if (!p) break
        points.push(new T.Vector3(...p))
      }
      plot(trail,points)
    })
    const source = select.value==='json' ? select.selectedOptions[0].text+' / ' : ''
    info.textContent = f.visibility
      ? stamp+' / Min visibility '+Math.min(...Object.values(f.visibility)).toFixed(3)+' / Support unknown'
      : f.plants ? stamp+' / '+f.confidence+' / Inferred plant '+(f.plants.join(' + ')||'-')+(f.ball?' / Simulated ball':'')
      : source+stamp+'  /  '+support.join('  /  ')+'  /  '+(f.centerOfMass?'Mass centre':f.joints.Hips?'Hip proxy':'No hips')
    for (const hit of f.hits ?? []) {
      const x = hit.velocity[0]
      const direction = f.anatomicalX && x ? ' / Ball toward player '+(x<0?'right':'left') : ''
      info.textContent += ' / Simulated strike '+hit.side+' / Support '+(hit.support.join(' + ')||'-')+direction
    }
    renderer.render(scene,camera)
  }
  return {show,end:()=>times.at(-1)!}
}

let pending = 0
function pause() {
  playing = false
  cancelAnimationFrame(pending)
  video.pause()
  el('play').textContent = 'Play'
}
function draw(t:number, sync=true) {
  const end = Math.max(!video.error && Number.isFinite(video.duration)?video.duration:0,...panels.map(p=>p.end()))
  time = Math.max(0,Math.min(end,t))
  seek.max = String(end)
  seek.value = String(time)
  if (!video.error && video.duration && sync) video.currentTime = Math.min(time+.0001,video.duration)
  el('clock').textContent = time.toFixed(3)+' / '+end.toFixed(3)+' s'
  panels.forEach(p=>p.show(time))
}
function step(direction:number) {
  pause()
  if (!videoTimes.length) return draw(time+direction/60)
  const index = frameAt(videoTimes,time)
  if (index<0 || (direction>0 && index===videoTimes.length-1)) {
    return draw(direction<0 && time>videoTimes.at(-1)! ? videoTimes.at(-1)! : time+direction/60)
  }
  draw(videoTimes[Math.max(0,direction<0 && time>videoTimes[index]+.0001?index:index+direction)])
}
function tick(now:number) {
  if (!playing) return
  const next = video.paused && (!video.duration || video.ended || video.error || time>=video.duration)
    ? time+(now-prior)*.001*video.playbackRate : video.currentTime
  prior = now
  draw(next,false)
  if (time>=+seek.max) pause()
  else pending = requestAnimationFrame(tick)
}
function setup(clips:T.AnimationClip[]) {
  panels.push(panel('A / Recreation',clips,2),panel('B / Capture',clips,0),panel('C / Imitation',clips,1))
  el('status').textContent = notice
  el('play').onclick = () => {
    if (playing) return pause()
    if (time>=+seek.max) draw(0)
    playing = true
    el('play').textContent = 'Pause'
    prior = performance.now()
    if (!video.error && video.duration && time<video.duration) video.play().catch(() => {
      if (playing) { pause(); el('status').textContent = 'Video playback failed. Try an H.264 MP4 file.' }
    })
    pending = requestAnimationFrame(tick)
  }
  el('next').onclick = ()=>step(1)
  el('prev').onclick = ()=>step(-1)
  seek.oninput = ()=>{ pause(); draw(+seek.value) }
  const rate = el('rate') as HTMLSelectElement
  rate.onchange = ()=>{ video.playbackRate = +rate.value }
  for (const checkbox of document.querySelectorAll('aside input')) checkbox.addEventListener('change',()=>draw(time,false))
  const picker = input('video-file')
  picker.onchange = async () => {
    const file = picker.files?.[0]
    if (!file) return
    pause()
    if (video.src) URL.revokeObjectURL(video.src)
    videoTimes = []
    el('step').textContent = 'Step 1/60 s'
    video.src = URL.createObjectURL(file)
    el('reference').textContent = file.name
    video.onloadedmetadata = () => {
      el('empty').hidden = true
      video.playbackRate = +rate.value
      draw(0)
    }
    video.onerror = () => {
      videoTimes = []
      el('step').textContent = 'Step 1/60 s'
      el('empty').hidden = false
      el('empty').textContent = 'Unsupported video. Try H.264 in an MP4 file.'
      draw(0)
    }
    const times = await timestamps(file).catch(()=>[])
    if (file===picker.files?.[0] && !video.error && times.length) {
      videoTimes = times
      el('step').textContent = 'Step by video frame'
    }
  }
  draw(0)
}
loadRecordings().then(setup).catch(error=>{el('status').textContent = String(error)})
