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

// Chrome also reports HTTP errors and script policy blocks as import
// TypeErrors. Require a fresh, same-origin request with no HTTP response.
function interrupted(error: unknown, started: number) {
  if (!(error instanceof TypeError) || globalThis.navigator?.onLine === false) return false
  const url = /^Failed to fetch dynamically imported module: (https?:\/\/.+)$/.exec(error.message)?.[1]
  if (!url || !url.startsWith(location.origin+'/')) return false
  const entries = performance.getEntriesByName(url,'resource') as PerformanceResourceTiming[]
  const entry = entries.at(-1)
  return entry && entry.initiatorType==='script' && entry.startTime>=started &&
    entry.duration>0 && entry.responseStatus===0
}

// Body Lab can redraw later. A match needs its fallback in time for kickoff.
async function attempt(wait?: number) {
  if (wait===undefined) return loadSimplifier()
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([
      loadSimplifier(),
      new Promise<undefined>(resolve=>{ timer = setTimeout(()=>resolve(undefined),wait) }),
    ])
  } finally {
    clearTimeout(timer)
  }
}

export async function optionalSimplifier(wait?: number) {
  if (typeof WebAssembly !== 'object') return
  const started = performance.now()
  try {
    return await attempt(wait).catch(error=>{
      if (!interrupted(error,started)) throw error
      if (wait===undefined) return loadSimplifier()
      // As with the optional athlete download, allow only a fast replacement.
      const remaining = wait-(performance.now()-started)
      if (remaining>0) return attempt(Math.min(50,remaining))
    })
  } catch (error) {
    console.warn('Using full player meshes',error)
  }
}

export function simplify(source: BufferGeometry, detail: Detail, reduce?: Simplifier, indices?: Uint32Array) {
  if (detail==='close') return source
  const triangles = indices ?? reduce?.(source,detail)
  return triangles ? indexed(source,triangles) : source
}
