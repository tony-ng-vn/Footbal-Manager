import * as THREE from 'three'
import type { Bay } from './bowl.ts'

type Point = THREE.Vector3
type Profile = [depth:number, height:number]

// A partial tread, stair or portal can end between two arc samples. Keep
// its edge on the same chord as the neighbouring full-width surface.
export function faceted(bay: Bay): Bay {
  if (bay.steps === 1) return bay
  const n = bay.steps
  return { ...bay, point(u,d,h) {
    const i = Math.floor(u*n)
    const a = bay.point(i/n,d,h)
    return i === u*n ? a : a.lerp(bay.point((i+1)/n,d,h),u*n-i)
  }}
}

// Hard edges where a stepped profile changes slope. Share the subdivisions
// along each arc so an entire sweep has one smoothly rounded normal field.
export class Sections {
  private vertices: number[] = []
  private colours: number[] = []
  private indices: number[] = []

  strip(bay: Bay, from: Profile, to: Profile, colour: number, start=0, end=1, tint=colour, edge?:number) {
    const steps = edge ? Math.max(4,bay.steps) : bay.steps
    const first = Math.floor(start*steps), last = Math.ceil(end*steps)
    const a = new THREE.Color(colour), b = new THREE.Color(tint)
    const border = edge && new THREE.Color(edge)
    for (let i=first; i<=last; i++) {
      const t = i===first ? start : i===last ? end : i/steps
      const j = this.vertices.length/3
      this.vertices.push(...bay.point(t,...from).toArray(), ...bay.point(t,...to).toArray())
      if (border && (i===first || i===last)) this.colours.push(...border.toArray(),...border.toArray())
      else this.colours.push(a.r,a.g,a.b,b.r,b.g,b.b)
      if (i>first) this.indices.push(j-2,j,j-1,j-1,j,j+1)
    }
  }

  quad(a: Point, b: Point, c: Point, d: Point, colour: number) {
    const j = this.vertices.length/3
    const {r,g,b:blue} = new THREE.Color(colour)
    for (const p of [a,b,c,d]) {
      this.vertices.push(p.x,p.y,p.z)
      this.colours.push(r,g,blue)
    }
    this.indices.push(j,j+1,j+2,j,j+2,j+3)
  }

  mesh(material:THREE.Material, name:string) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.vertices,3))
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.colours,3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    const mesh = new THREE.Mesh(g,material)
    mesh.name = name
    return mesh
  }
}

const up = new THREE.Vector3(0,1,0)
const forward = new THREE.Vector3(0,0,1)
const span = new THREE.Vector3()

// Uprights, handrails and cantilevers share one unit box per material.
export class Members {
  private matrix: THREE.Matrix4[] = []
  private colours: THREE.Color[] = []

  beam(a: Point, b: Point, width:number, height:number, colour:number) {
    const length = a.distanceTo(b)
    if (length<1e-5) return
    const matrix = new THREE.Matrix4().lookAt(a,b,Math.abs(a.y-b.y)>.999*length ? forward : up)
    matrix.scale(span.set(width,height,length))
    matrix.setPosition(span.lerpVectors(a,b,.5))
    this.matrix.push(matrix)
    this.colours.push(new THREE.Color(colour))
  }

  mesh(material:THREE.Material, name:string) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(),material,this.matrix.length)
    mesh.name = name
    this.matrix.forEach((matrix,i)=>{
      mesh.setMatrixAt(i,matrix)
      mesh.setColorAt(i,this.colours[i])
    })
    return mesh
  }
}
