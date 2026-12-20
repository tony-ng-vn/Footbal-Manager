// Offline measurement of the actual triangles sent to the renderer. Neither
// bounding spheres nor ankle centres describe the front or side of a shoe.
import { Triangle, Vector3, type BufferGeometry, type SkinnedMesh } from 'three'
import { sides } from '../../src/body/rig.ts'
import { slots } from '../../src/body/surface.ts'
import { RADIUS, type Vec } from '../../src/physics/types.ts'
import { displayRadius } from '../../src/match-view/stage.ts'

function shoes(geometry: BufferGeometry) {
  const { position, uv } = geometry.attributes
  const faces = geometry.index!
  return sides.map((side, i) => {
    const vertices: number[] = []
    const indices = new Map<number, number>()
    for (let j = 0; j < position.count; j++) {
      if ((position.getX(j) < 0) !== Boolean(i)) continue
      if (uv.getY(j) !== .125 || uv.getX(j) !== (slots.indexOf('boots')+.5)/8) continue
      indices.set(j, vertices.length)
      vertices.push(j)
    }
    const points = vertices.map(() => new Vector3())
    const triangles: Triangle[] = []
    for (let j = 0; j < faces.count; j += 3) {
      const a = indices.get(faces.getX(j)), b = indices.get(faces.getX(j+1)), c = indices.get(faces.getX(j+2))
      if (a !== undefined && b !== undefined && c !== undefined) {
        triangles.push(new Triangle(points[a],points[b],points[c]))
      }
    }
    if (!triangles.length) throw new Error('Could not identify ' + side + ' boot triangles')
    return { side, vertices, points, triangles }
  })
}

const cache = new WeakMap<BufferGeometry, ReturnType<typeof shoes>>()
const scratch = new Vector3()

// Y up in Three.js. Physical and display heights are measured separately
// even when the current stage uses the physical radius.
export function gaps(mesh: SkinnedMesh, ball: Vec, clearance = ball.z) {
  const geometry = mesh.geometry
  let pair = cache.get(geometry)
  if (!pair) cache.set(geometry, pair = shoes(geometry))
  const physical = new Vector3(ball.x, clearance + RADIUS, ball.y)
  const visible = new Vector3(ball.x, ball.z + displayRadius, ball.y)
  return pair.map(({ side, vertices, points, triangles }) => {
    let low = Infinity, p = Infinity, v = Infinity
    for (let i = 0; i < vertices.length; i++) {
      const point = mesh.getVertexPosition(vertices[i],points[i]).applyMatrix4(mesh.matrixWorld)
      low = Math.min(low, point.y)
    }
    for (const triangle of triangles) {
      p = Math.min(p, triangle.closestPointToPoint(physical,scratch).distanceToSquared(physical))
      v = Math.min(v, triangle.closestPointToPoint(visible,scratch).distanceToSquared(visible))
    }
    return { side, low, physical: Math.sqrt(p)-RADIUS, visible: Math.sqrt(v)-displayRadius }
  })
}
