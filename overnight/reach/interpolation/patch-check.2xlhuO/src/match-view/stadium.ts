import * as THREE from 'three'
import { rng } from '../random.ts'
import type { Bay, Bowl } from './bowl.ts'
import { gallery, type Place } from './gallery.ts'
import { Sections, Members, faceted } from './sections.ts'

const railing = 0x81929b, edging = 0x444e59, concrete = 0x78818a, amber = 0xffcb86
type Tier = Bowl['tiers'][number]

// Each corner and straight uses the same radial profile. The shadow envelope
// belongs to the sun. None of these high-detail parts enters the shadow pass.
export function stadium(bowl: Bowl) {
  const {bays,tiers,depth,parapet,roof,design} = bowl
  const shell = new Sections(), soffit = new Sections(), panes = new Sections()
  const windows = new Sections(), steel = new Members(), lamps = new Members()
  const places: Place[] = []
  const random = rng(359)

  function rail(bay:Bay,d:number,y:number,h:number) {
    const n = Math.max(bay.steps,Math.ceil(bay.length(d)/1.8))
    for(let i=0; i<n; i++){
      const a=i/n, b=(i+1)/n
      const point=(u:number,rise:number)=>bay.point(u,d,y+rise)
      steel.beam(point(a,0),point(a,h),.037,.037,railing)
      steel.beam(point(a,h),point(b,h),.06,.054,railing)
      steel.beam(point(a,h*.46),point(b,h*.46),.035,.032,edging)
    }
  }

  function stand(bay:Bay,tier:Tier,access:boolean) {
    const {depthAtFront:front,height,depth:run,rise,rows} = tier
    const first = Math.max(1,Math.round(rows*.20))
    const last = Math.min(rows,first+Math.ceil(2/rise))
    const entrance = front+first*run, landing = height+first*rise
    const throat = Math.min(.33,1.08/bay.length(entrance))
    const block = random()
    for (let i=0; i<rows; i++) {
      const d=front+i*run, y=height+i*rise
      const width = bay.length(d+run/2)
      const gap = access && i>=first && i<last
      const half = gap ? throat : .64/width
      for (const [a,b] of [[0,.5-half],[.5+half,1]]) {
        shell.strip(bay,[d,y],[d+run,y],0x28323c,a,b,0x0e161f)
        shell.strip(bay,[d+run,y],[d+run,y+rise],0x222935,a,b)
        const n = Math.floor((b-a)*width/.515)
        // Stagger the rows to leave a sightline between shoulders.
        const stagger = i%2 && n>1 ? .5 : 0
        for (let seat=stagger; seat+.5<n; seat++) {
          const u=a+(seat+.5)*(b-a)/n
          places.push({bay,u,depth:d+tier.setback,floor:y,block})
        }
      }
      if (gap) continue
      // Close both cheeks of the half-step against the seating tread.
      for (const edge of [.5-half,.5+half]) {
        const pt=(z:number,h:number)=>bay.point(edge,d+z*run,y+h*rise)
        shell.quad(pt(.5,0),pt(1,0),pt(1,.5),pt(.5,.5),0x57616b)
      }
      for(let j=0; j<2; j++){
        const z=d+run*j/2, h=y+rise*j/2
        shell.strip(bay,[z,h],[z+run/2,h],0xa4a3a0,.5-half,.5+half,0x7d828a)
        shell.strip(bay,[z+run/2,h],[z+run/2,h+rise/2],0x54565a,.5-half,.5+half,0x74797f)
      }
    }
    if (!access || last<=first) return
    const back=front+last*run, ceiling=Math.max(landing+1.96,height+last*rise)
    const a=.5-throat,b=.5+throat
    shell.strip(bay,[entrance,landing],[back,landing],0x49505a,a,b)
    shell.strip(bay,[back,landing],[back,ceiling],0x141a23,a,b,0x62442c)
    shell.strip(bay,[back,ceiling],[entrance+1.15,ceiling],0x373c44,a,b)
    for (const edge of [a,b]) {
      const p=(d:number,h:number)=>bay.point(edge,d,h)
      shell.quad(p(entrance,landing),p(back,landing),p(back,ceiling+.12),p(entrance+1.15,ceiling+.12),concrete)
      steel.beam(p(entrance,landing),p(entrance+1.15,ceiling+.12),.17,.14,0xabadad)
      steel.beam(p(entrance+1.15,ceiling+.12),p(back,ceiling+.12),.17,.14,0xabadad)
    }
    shell.strip(bay,[entrance+1.15,ceiling],[entrance+1.15,ceiling+.16],0x989c9d,a,b)
    lamps.beam(bay.point(.5-throat*.31,entrance+1.52,ceiling-.18),
      bay.point(.5+throat*.31,entrance+1.52,ceiling-.18),.14,.12,amber)
  }

  function suite(bay:Bay,tier:Tier) {
    const lip = tier.depthAtFront-design.balcony-.1, edge=tier.depthAtFront-.29
    const glass=tier.depthAtFront+.05, back=glass+1.96, y=tier.height-design.suite
    const floor=y+.16, high=tier.height-.31
    shell.strip(bay,[lip+.1,y],[lip,y],0x343b44)
    shell.strip(bay,[lip,y],[lip,floor],0xabb0b5)
    shell.strip(bay,[lip,floor],[back,floor],edging)
    shell.strip(bay,[back,high],[edge,high],0x272d37)
    shell.strip(bay,[edge,high],[edge,tier.height-.06],concrete)
    shell.strip(bay,[edge,tier.height-.06],[tier.depthAtFront,tier.height],edging)
    shell.strip(bay,[glass,floor],[glass,floor+.24],0x161d24)
    shell.strip(bay,[glass,high-.12],[glass,high],0x151c25)
    panes.strip(bay,[glass,floor+.24],[glass,high-.12],0x182737,0,1,0x5a5045)
    rail(bay,lip,floor,.78)
    rail(bay,edge+.03,tier.height-.05,.51)
    const n = Math.ceil(bay.length(glass)/2.55)
    for (let i=0; i<n; i++) {
      const a=i/n,b=(i+1)/n
      const glow = random()<.16 ? 0x89583c : random()<.45 ? 0xf99c37 : 0xd87421
      windows.strip(bay,[back,floor],[back,high-.70],0x1d1922,a,b,glow)
      windows.strip(bay,[back,high-.70],[back,high],glow,a,b,0x532413)
      steel.beam(bay.point(a,glass-.03,floor),bay.point(a,glass-.03,high),.068,.076,0x151d29)
      if(i%2 === 0) {
        const pt = (z:number,h:number)=>bay.point(a,z,h)
        shell.quad(pt(glass,floor),pt(back,floor),pt(back,high),pt(glass,high),0x584535)
      }
      for (let seat=0;seat<4;seat++) {
        places.push({bay,u:a+(seat+.5)/(4*n),depth:glass+.75,floor:floor+.12,block:.81})
      }
      lamps.beam(bay.point(a+.25/n,glass+.62,high-.21),bay.point(b-.25/n,glass+.62,high-.21),.22,.09,0xffeabb)
      if (i%2===0) lamps.beam(bay.point(a+.27/n,lip-.02,y-.04),bay.point(b-.27/n,lip-.02,y-.04),.20,.08,0xffd193)
    }
  }

  function canopy(bay:Bay) {
    if (!roof) return
    const {depth:d,height:h,glazedFrom:g,pier,rib,base,sill}=roof
    shell.strip(bay,[depth,parapet],[depth,sill],0x131b28,0,1,0x625448)
    panes.strip(bay,[depth,sill],[depth,base],0x5a636d)
    steel.beam(bay.point(0,depth,parapet-.4),bay.point(0,depth,base+.18),pier,pier,edging)
    steel.beam(bay.point(0,depth-.2,parapet-.4),bay.point(0,depth-.2,base),pier*.7,.16,0x576269)
    // Panel joints and a warm lining alongside the continuous strip lights.
    const lining = [0xbb9471,0x967963,0x826c5d,0x74665b,0x716258,0x756658,0x817365,0x968878,0xb5a58f]
    for (let i=0; i<8; i++) {
      const a=g*(i/8)**2,b=g*((i+1)/8)**2
      const dx=d(a)-d(b), dy=h(b)-h(a), length=Math.hypot(dx,dy)
      const split:[number,number] = [d(b)+.038*dx/length,h(b)-.038*dy/length]
      soffit.strip(bay,[d(a),h(a)],split,lining[i],0,1,lining[i+1],0xb48662)
      soffit.strip(bay,split,[d(b),h(b)],0x3e3832)
      soffit.strip(bay,[d(a),h(a)+.25],[d(b),h(b)+.25],i%2?0x89919a:0x8e97a1)
      const p=(t:number,s:number)=>bay.point(0,d(t)-s*dy/length,h(t)-s*dx/length)
      steel.beam(p(a,.135),p(b,.135),rib,.36,0x514338)
      lamps.beam(p(a,.33),p(b,.33),.15,.042,0xffedc3)
    }
    soffit.strip(bay,[d(0),h(0)+.25],[d(0),h(0)],edging)
    soffit.strip(bay,[d(g),h(g)-.27],[d(g),h(g)+.25],0xb0b2b4)
    soffit.strip(bay,[d(1),h(1)-.22],[d(1),h(1)+.16],0xaeb7c0)
    panes.strip(bay,[d(g),h(g)],[d(1),h(1)],0xc6d3dd)
    const bars = Math.max(2,Math.round(bay.length(d(1))/1.65))
    for(let i=0; i<bars; i++){
      const u=i/bars
      steel.beam(bay.point(u,d(g),h(g)),bay.point(u,d(1),h(1)),i?.055:rib,i?.085:.26,0x788394)
    }
    const bands = Math.round((d(g)-d(1))/1.5)
    for(let i=1; i<bands; i++){
      const z=d(g)+(d(1)-d(g))*i/bands,y=h(g)+(h(1)-h(g))*i/bands
      for(let j=0; j<bay.steps; j++) steel.beam(bay.point(j/bay.steps,z,y),
        bay.point((j+1)/bay.steps,z,y),.065,.085,0x788394)
    }
    const n=Math.max(bay.steps,Math.round(bay.length(depth)/4))
    for(let i=0; i<n; i++) lamps.beam(bay.point((i+.08)/n,depth-.09,sill-.095),
      bay.point((i+.92)/n,depth-.09,sill-.095),.095,.076,0xffce8c)
  }

  for (const [i,arc] of bays.entries()) {
    const bay = faceted(arc)
    const front=tiers[0]
    shell.strip(bay,[0,-.11],[0,front.height],0x25323d,0,1,0x485563)
    shell.strip(bay,[0,front.height],[front.depthAtFront,front.height],0x43505b)
    rail(bay,.075,front.height,.44)
    steel.beam(bay.point(0,-.01,0),bay.point(0,-.01,front.height),.04,.028,0x1d2830)
    for(const [j,tier] of tiers.entries()){
      if (j) suite(bay,tier)
      stand(bay,tier,(i+j)%2===0)
    }
    shell.strip(bay,[depth-.7,parapet-.4],[depth,parapet-.4],0x373f49)
    shell.strip(bay,[depth,0],[depth,parapet],edging)
    shell.strip(bay,[0,-.075],[depth+4,-.075],0x303941)
    canopy(bay)
  }

  const matte = new THREE.MeshLambertMaterial({side:THREE.DoubleSide,vertexColors:true})
  const group = new THREE.Group()
  group.name = 'Stadium'
  const masonry = shell.mesh(matte,'Terraces and stairways')
  const members = steel.mesh(new THREE.MeshLambertMaterial(),'Rails and structure')
  masonry.receiveShadow = members.receiveShadow = true
  const { parts, cull } = gallery(places,design.navy)
  group.add(masonry,members,...parts)
  if (tiers.length>1) group.add(windows.mesh(new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}),'Suites'))
  if (roof) group.add(soffit.mesh(matte,'Canopy'))
  if (roof || tiers.length>1) group.add(panes.mesh(new THREE.MeshBasicMaterial({
    side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:.27,vertexColors:true,forceSinglePass:true,
  }),'Glazing'))
  group.add(lamps.mesh(new THREE.MeshBasicMaterial(),'Architectural lighting'))
  const edge = new THREE.Plane(), below = new THREE.Plane(), above = new THREE.Plane()
  for (const part of group.children) if (part instanceof THREE.Mesh) {
    part.material.clippingPlanes = [edge,below,above]
    part.material.clipIntersection = true
  }
  const end = bowl.halfX-design.end, side = bowl.halfZ-design.side
  const heightLimit = (roof?.height(1) ?? parapet)+1
  const rake = Math.max(...tiers.flatMap(t=>[0,t.rows-1].map(i=>
    (t.height+1.6+i*t.rise)/(bowl.clearance+t.depthAtFront+i*t.depth))))
  // Keep the near rows below the sightline and the canopy over pitch-level
  // cameras. Orthographic rays run parallel at any distance from centre.
  function sightline(camera: THREE.Camera) {
    cull(camera)
    const {x,y,z} = camera.position
    const axis = camera.matrixWorld.elements
    const parallel = camera.projectionMatrix.elements[15]===1
    const dx = parallel ? axis[8] : x-THREE.MathUtils.clamp(x,-end,end)
    const dz = parallel ? axis[10] : z-THREE.MathUtils.clamp(z,-side,side)
    const run = Math.hypot(dx,dz)
    if (run<1e-5) {
      edge.setComponents(0,1,0,1)
      return
    }
    const u=dx/run, v=dz/run, h=Math.abs(u)*end+Math.abs(v)*side
    const slope = (parallel ? axis[9] : y)/run
    const base = Math.min(parapet,bowl.clearance*slope*.9)
    const height = THREE.MathUtils.lerp(base,parapet,THREE.MathUtils.smoothstep(slope,rake,rake+.08))
    edge.setComponents(-u,0,-v,h+1.5)
    below.setComponents(0,-1,0,height)
    above.setComponents(0,1,0,-(parallel ? heightLimit : y+.3))
  }
  return { stands:group, sightline }
}
