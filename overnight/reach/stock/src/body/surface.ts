import { BufferGeometry, Color, Float32BufferAttribute, Uint16BufferAttribute, Vector3 } from 'three'
import { indexed } from './detail.ts'
import { jointNames } from './rig.ts'

export type XYZ = [number, number, number]
export type Weight = string | [string, string, number]
export type Tint = number | string | XYZ
export const slots = ['skin', 'shirt', 'shorts', 'socks', 'boots', 'hair', 'detail'] as const
export type Slot = typeof slots[number]
export const tau = 2 * Math.PI
export const clamp = (t: number) => Math.max(0, Math.min(1, t))
export function smooth(t: number) {
  t = clamp(t)
  return t*t*(3-2*t)
}
export function blend(from: string, to: string, t: number): Weight {
  return [from, to, smooth(t)]
}

// Indexed cross sections share their boundary vertices, normals and weights.
// At rest +X is the player's left. Rings start at the front, increasing toward +X.
export class Surface {
  private positions: number[] = []
  private indices: number[] = []
  private weights: number[] = []
  private bones: number[] = []
  private colors: number[] = []
  private uv: number[] = []
  private tint = new Color()
  slot: Slot = 'skin'

  vertex([x,y,z]: XYZ, w: Weight, tint: Tint = 1, shirtUV?: [number, number]) {
    const i = this.positions.length / 3
    this.positions.push(x,y,z)
    const [a,b,t] = typeof w === 'string' ? [w,w,0] as const : w
    const first = jointNames.indexOf(a), second = jointNames.indexOf(b)
    if (first < 0 || second < 0) throw new Error('Unknown skin weight ' + w)
    this.bones.push(t===1?0:first,t===0?0:second,0,0)
    this.weights.push(1-t,t,0,0)
    if (typeof tint === 'number') this.colors.push(tint,tint,tint)
    else if (typeof tint === 'string') this.colors.push(...this.tint.set(tint).toArray())
    else this.colors.push(...tint)
    // Most surfaces sample a single swatch. Reserve the upper 3/4 of the
    // atlas for the number, mapped directly onto the back of the jersey.
    if (shirtUV) this.uv.push(.06 + .88*clamp(shirtUV[0]), .29 + .68*clamp(shirtUV[1]))
    else this.uv.push((slots.indexOf(this.slot)+.5)/8, .125)
    return i
  }

  face(a: number, b: number, c: number, flip = false) {
    if (flip) this.indices.push(a,c,b)
    else this.indices.push(a,b,c)
  }

  bridge(a: number[], b: number[], flip = false, closed = true) {
    if (a.length !== b.length) throw new Error('Mismatched seam')
    for (let i = 0; i < a.length - (closed ? 0 : 1); i++) {
      const j = (i+1) % a.length
      this.face(a[i],a[j],b[j],flip)
      this.face(a[i],b[j],b[i],flip)
    }
  }

  cap(ring: number[], flip = false) {
    for (let i = 2; i < ring.length; i++) this.face(ring[0],ring[i-1],ring[i],flip)
  }

  rows<T>(samples: T[], n: number, point: (sample: T, angle: number, i: number) => number,
          options: { flip?: boolean, cap?: boolean, open?: boolean } = {}) {
    let prev: number[] = []
    for (const sample of samples) {
      const row = Array.from({length:n}, (_, i) => point(sample, tau*i/n, i))
      if (prev.length) this.bridge(prev,row,options.flip,!options.open)
      else if (options.cap) this.cap(row,!options.flip)
      prev = row
    }
    if (options.cap) this.cap(prev,options.flip)
    return prev
  }

  // Tapered curves for small raised details. Orient the flat side along the
  // surface using the local outward direction, including across a bend.
  sweep(path: XYZ[], radii: number[] | number, w: Weight | ((p: XYZ) => Weight),
        tint: Tint, normal: XYZ = [0,0,1], depth = 1, count = 6) {
    const guide = new Vector3(...normal)
    const points = path.map(p => new Vector3(...p))
    const sections = points.map((p, i) => {
      const axis = points[Math.min(i+1,points.length-1)].clone().sub(points[Math.max(0,i-1)]).normalize()
      const lateral = new Vector3().crossVectors(axis, guide).normalize()
      guide.crossVectors(lateral,axis)
      const r = typeof radii === 'number' ? radii : radii[i]
      return {p, lateral, n:guide.clone(), r, weight:typeof w === 'function' ? w(path[i]) : w}
    })
    this.rows(sections,count,({p,lateral,n,r,weight},a) => {
      const v = p.clone().addScaledVector(lateral, r*Math.sin(a)).addScaledVector(n, r*depth*Math.cos(a))
      return this.vertex(v.toArray(), weight, tint)
    },{cap:true})
  }

  geometry() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.positions,3))
    g.setAttribute('color', new Float32BufferAttribute(this.colors.map(clamp),3))
    g.setAttribute('uv', new Float32BufferAttribute(this.uv,2))
    g.setAttribute('skinIndex', new Uint16BufferAttribute(this.bones,4))
    g.setAttribute('skinWeight', new Float32BufferAttribute(this.weights,4))
    const mesh = indexed(g,new Uint32Array(this.indices))
    mesh.computeVertexNormals()
    return mesh
  }
}
