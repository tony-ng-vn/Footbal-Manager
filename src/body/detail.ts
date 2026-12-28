import { BufferGeometry, BufferAttribute, type TypedArray } from 'three'
import { jointNames } from './rig.ts'

export type Detail = 'close' | 'middle' | 'tactical'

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

// Keep the rig out of the optional chunk so loading it does not split Three.js
// into additional startup requests. Packing and export require a working reducer.
export async function loadSimplifier() {
  const {ready,simplifiedIndices} = await import('./simplifier.ts')
  await ready
  return simplifiedIndices.bind(null,jointNames.length)
}

export type Simplifier = Awaited<ReturnType<typeof loadSimplifier>>

export async function optionalSimplifier() {
  if (typeof WebAssembly !== 'object') return
  try {
    return await loadSimplifier()
  } catch (error) {
    console.warn('Using full player meshes',error)
  }
}

export function simplify(source: BufferGeometry, detail: Detail, reduce?: Simplifier, indices?: Uint32Array) {
  if (detail==='close') return source
  const triangles = indices ?? reduce?.(source,detail)
  return triangles ? indexed(source,triangles) : source
}
