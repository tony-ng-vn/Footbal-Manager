import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import { BufferGeometry, BufferAttribute, type TypedArray } from 'three'
import { jointNames } from './rig.ts'

export type Detail = 'close' | 'middle' | 'tactical'
export const ready = MeshoptSimplifier.ready

// Reuse the exact bind coordinates, shading and influences of the source.
// Compact the retained vertices so a small player also needs less GPU memory.
export function indexed(source: BufferGeometry, indices: Uint32Array) {
  // Store compact indices plus one so zero marks an unseen source vertex.
  const remap = new Uint32Array(source.attributes.position.count)
  const originals = new Uint32Array(Math.min(remap.length,indices.length))
  const compact = new Uint16Array(indices.length)
  let count = 0
  for (let k=0;k<indices.length;k++) {
    const i = indices[k]
    if (i>=remap.length) throw new RangeError('Vertex index outside the source mesh')
    if (!remap[i]) {
      if (count>=65536) throw new RangeError('Too many vertices for a 16-bit index')
      originals[count++] = i
      remap[i] = count
    }
    compact[k] = remap[i]-1
  }
  const reduced = new BufferGeometry()
  reduced.setIndex(new BufferAttribute(compact,1))
  for (const [name,attribute] of Object.entries(source.attributes)) {
    const {itemSize:n,array} = attribute
    const data = new (array.constructor as new (count: number)=>TypedArray)(count*n)
    for (let j=0;j<count;j++) {
      const offset = originals[j]*n
      for (let k=0;k<n;k++) data[j*n+k] = array[offset+k]
    }
    reduced.setAttribute(name,new BufferAttribute(data,n))
  }
  return reduced
}

// The atlas coordinates protect the print, joint weights protect bends, and
// the original normals keep the silhouette softly shaded when small.
export function simplifiedIndices(source: BufferGeometry, detail: Exclude<Detail,'close'>) {
  const {position,normal,uv,skinIndex,skinWeight} = source.attributes
  const weights = [...Array(3).fill(.002),.003,.003,...jointNames.map(()=>.005)]
  const stride = weights.length
  const data = new Float32Array(stride*position.count)
  // Without these contact points the tactical boots lose the studs and
  // appear to hover by 13 mm when the camera changes detail levels.
  const locks = new Uint8Array(position.count)
  for (let i=0;i<position.count;i++) {
    if (position.getY(i)<.001) locks[i] = 1
    data.set(normal.array.subarray(i*3,i*3+3),i*stride)
    data.set(uv.array.subarray(i*2,i*2+2),i*stride+3)
    for (let k=0;k<skinWeight.itemSize;k++) {
      const joint = skinIndex.array[i*4+k]
      data[i*stride+5+joint] += skinWeight.array[i*4+k]
    }
  }
  const target = detail==='middle' ? 5800 : 2100
  const [indices] = MeshoptSimplifier.simplifyWithAttributes(
    new Uint32Array(source.index!.array),position.array as Float32Array,3,
    data,stride,weights,locks,target*3,.009,['Regularize'])
  return indices
}

export function simplify(source: BufferGeometry, detail: Detail, indices?: Uint32Array) {
  if (detail==='close' || !MeshoptSimplifier.supported) return source
  return indexed(source,indices ?? simplifiedIndices(source,detail))
}
