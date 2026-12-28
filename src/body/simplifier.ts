import { MeshoptSimplifier } from 'three/addons/libs/meshopt_simplifier.module.js'
import type { BufferGeometry } from 'three'
import type { Detail } from './detail.ts'

export const ready = MeshoptSimplifier.ready

// The atlas coordinates protect the print, joint weights protect bends, and
// the original normals keep the silhouette softly shaded when small.
export function simplifiedIndices(joints: number, source: BufferGeometry, detail: Exclude<Detail,'close'>) {
  const {position,normal,uv,skinIndex,skinWeight} = source.attributes
  const weights = [...Array(3).fill(.002),.003,.003,...Array(joints).fill(.005)]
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
