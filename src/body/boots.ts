import type { Bone, Vector3 } from 'three'
import { sole, rest, type Side } from './rig.ts'
import { blend, Surface, type XYZ } from './surface.ts'

export function boot(g: Surface, side: Side, s: number) {
  const x = s*.11
  const weight = (z: number) => blend(side+'Foot',side+'ToeBase',(z-.086)/.069)
  const sections = [
    [-.078,.019,.044,.087],[-.072,.034,.025,.099],[-.06,.044,.023,.107],
    [-.033,.048,.021,.116],[.003,.047,.022,.123],[.035,.046,.024,.125],
    [.065,.045,.028,.115],[.093,.051,.025,.093],[.125,.056,.021,.079],
    [.147,.056,.021,.073],[.17,.051,.023,.068],[.19,.037,.027,.061],
    [.201,.02,.033,.054],[.204,.008,.038,.049],
  ]
  g.slot = 'boots'
  // A rounded toe box, cut-in waist and slightly raised heel counter.
  const signed = (x:number) => Math.sign(x)*Math.abs(x)**.75
  function shoe(sole: boolean) {
    g.rows(sections,18,([z,r,base,top],a) => {
      const u=signed(Math.sin(a)), v=signed(Math.cos(a))
      const c = x+u*r*(sole ? 1.03 : 1) + s*.007*Math.sin((z+.043)*19)
      const h = sole ? base+.008*v : base+(top-base)*(.5+.5*v)
      const inset = Math.abs(z+.07*v-.04)<.027 && Math.abs(v)<.68
      const heel = z<-.053 && Math.abs(v)<.3
      const leather = inset || heel ? .77 : .053-.027*Math.abs(u)
      return g.vertex([c,h,z],weight(z),sole ? .025 : leather)
    }, {cap:true,flip:true})
  }
  shoe(false)
  shoe(true)
  for (const [dx,dy,dz] of [...sole.slice(0,4),[-.03,-.09,-.012],[.03,-.09,-.012],
    [-.03,-.09,.107],[.03,-.09,.107]]) {
    g.rows([[0,.0065],[.003,.008],[.017,.0115],[.021,.012]],7,([h,r],a)=>
      g.vertex([x+dx+r*Math.sin(a),.09+dy+h,dz+r*Math.cos(a)],weight(dz),.036),{cap:true})
  }
  for (let i=0; i<5; i++) {
    const y = [.123,.114,.104,.095,.086][i]
    const z = .055+i*.013
    const w = .023-i*.0012
    g.sweep([[-w,-.008],[-w*.6,-.001],[0,.001],[w*.6,-.001],[w,-.008]]
      .map(([u,v]):XYZ=>[x+u+s*.006,y+v,z+.08*u]),.0025,weight(z),.36,[0,1,0])
  }
  for (const d of [-1,1]) {
    const seam: XYZ[] = [[-.051,.064,.046],[-.027,.058,.049],[.014,.048,.047],
      [.046,.045,.045],[.069,.05,.045],[.092,.067,.05],[.112,.07,.049]]
      .map(([z,y,r])=>[x+d*r+s*.007*Math.sin((z+.043)*19),y,z])
    g.sweep(seam,.0018,p=>weight(p[2]),.08,[d,0,0])
  }
}

// The lowest point can move from a stud onto the side wall during a kick.
// Precompute bind offsets once, independently of the current display mesh.
function footprint(side: Side) {
  let cached = footprints.get(side)
  if (!cached) {
    const g = new Surface()
    boot(g, side, side==='Left' ? 1 : -1)
    const geometry = g.geometry()
    const [x,y,z] = rest[side+'Foot'], [tx,ty,tz] = rest[side+'ToeBase']
    const { position:v, skinWeight:w } = geometry.attributes
    const samples = new Float32Array(v.count * 7)
    // Pack the two groups from opposite ends. Contact still uses every sample.
    let rigid = 0, blended = v.count
    for (let i=0; i<v.count; i++) {
      const weight = w.getY(i)
      const index = weight===0 ? rigid++ : --blended
      samples.set([v.getX(i)-x,v.getY(i)-y,v.getZ(i)-z,
        v.getX(i)-tx,v.getY(i)-ty,v.getZ(i)-tz,weight],index*7)
    }
    cached = {samples,rigid:layers(samples,0,rigid*7),blended:layers(samples,rigid*7,samples.length)}
    footprints.set(side,cached)
  }
  return cached
}

type Layer = { indices: number[], min: Float32Array, max: Float32Array }
const footprints = new Map<Side,{samples:Float32Array,rigid:Layer[],blended:Layer[]}>()

// Visit the studs first on an upright boot. The centimetre bands only group
// nearby samples. Bounds use the actual offsets, including on a rolled boot.
function layers(samples: Float32Array, start: number, end: number) {
  const bands = new Map<number,Layer>()
  for (let i=start; i<end; i+=7) {
    const band = Math.round(samples[i+1]*100)
    let layer = bands.get(band)
    if (!layer) {
      layer = {indices:[],min:samples.slice(i,i+7),max:samples.slice(i,i+7)}
      bands.set(band,layer)
    }
    layer.indices.push(i)
    for (let j=0; j<7; j++) {
      layer.min[j] = Math.min(layer.min[j],samples[i+j])
      layer.max[j] = Math.max(layer.max[j],samples[i+j])
    }
  }
  return [...bands.values()].sort((a,b)=>a.min[1]-b.min[1])
}

// Project the lowest box corner in the same arithmetic order as a vertex.
// Swapping the corners gives the upper bound.
function bound(m: number[], min: Float32Array, max: Float32Array, i: number) {
  return m[1]*(m[1]<0?max:min)[i]+m[5]*(m[5]<0?max:min)[i+1]+m[9]*(m[9]<0?max:min)[i+2]+m[13]
}

export function soleHeight(side: Side, foot: Bone, toe: Bone) {
  const {samples,rigid,blended} = footprint(side)
  const f = foot.matrixWorld.elements, t = toe.matrixWorld.elements
  let low = Infinity
  for (const {indices,min,max} of rigid) {
    if (bound(f,min,max,0)>low) continue
    for (const i of indices) {
      low = Math.min(low,f[1]*samples[i]+f[5]*samples[i+1]+f[9]*samples[i+2]+f[13])
    }
  }
  for (const {indices,min,max} of blended) {
    // Bound h + (k - h) * weight directly, even for weight one. A negative
    // difference is smallest at the largest weight. Keep ties for signed zero.
    const delta = bound(t,min,max,3)-bound(f,max,min,0)
    if (bound(f,min,max,0)+delta*(delta<0?max[6]:min[6])>low) continue
    for (const i of indices) {
      const h = f[1]*samples[i]+f[5]*samples[i+1]+f[9]*samples[i+2]+f[13]
      const k = t[1]*samples[i+3]+t[5]*samples[i+4]+t[9]*samples[i+5]+t[13]
      low = Math.min(low,h+(k-h)*samples[i+6])
    }
  }
  return low
}

function studsAndUpper(side: Side) {
  return footprint(side).samples
}

export type BallTarget = {
  x: number, y: number, height: number, radius: number
  nx: number, ny: number
}

// Advance the posed shoe along the contact normal until the first surface
// sample meets the sphere. A negative result backs an overlapping toe out.
// Only used for a recorded contact, never to test whether a strike happened.
export function toeAdjustment(side: Side, foot: Bone, toe: Bone, ankle: Vector3, ball: BallTarget) {
  const samples = studsAndUpper(side)
  const f = foot.matrixWorld.elements, t = toe.matrixWorld.elements
  function component(i: number, row: number) {
    const a = f[row]*samples[i]+f[row+4]*samples[i+1]+f[row+8]*samples[i+2]
    const b = t[row]*samples[i+3]+t[row+4]*samples[i+4]+t[row+8]*samples[i+5]+t[row+12]-f[row+12]
    return a+(b-a)*samples[i+6]
  }
  let travel = Infinity
  for (let i=0; i<samples.length; i+=7) {
    const x = ankle.x + component(i,0) - ball.x
    const y = ankle.z + component(i,2) - ball.y
    const z = ankle.y + component(i,1) - ball.height
    const across = ball.ny*x-ball.nx*y
    const chord = ball.radius**2 - across**2 - z*z
    if (chord>0) travel = Math.min(travel,-Math.sqrt(chord)-ball.nx*x-ball.ny*y)
  }
  return Number.isFinite(travel) ? Math.max(-.035,Math.min(.035,travel)) : 0
}
