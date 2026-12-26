import * as T from 'three'
import { RADIUS } from '../physics/types.ts'

// Paint the 12 pentagons and 20 hexagons by intersecting radial directions
// with a truncated icosahedron. Reuse one local map at every camera distance.
export function football() {
  const ico = new T.IcosahedronGeometry(1)
  const vertices = ico.getAttribute('position')
  const panels: T.Vector3[] = []
  const v = new T.Vector3()
  for (let i=0; i<vertices.count;i++) {
    v.fromBufferAttribute(vertices,i)
    if (!panels.some(p=>p.distanceToSquared(v)<1e-6)) panels.push(v.clone())
  }
  for (const p of panels) p.multiplyScalar(3/(2+1/Math.sqrt(5)))
  for (let i=0; i<vertices.count;i+=3) {
    const p = new T.Vector3()
    for (let j=0;j<3;j++) p.add(v.fromBufferAttribute(vertices,i+j))
    panels.push(p.multiplyScalar(3/p.lengthSq()))
  }
  ico.dispose()
  const w = 512, h = 256
  const pixels = new Uint8Array(w*h*4)
  // The panel layout and seam shading reflect across all three coordinate
  // planes. Shade one octant, then copy whole RGBA texels across the axes.
  const texels = new Uint32Array(pixels.buffer)
  for (let j=0;j<h/2;j++) {
    const row = j*w
    for (let i=0;i<w/4;i++) {
      v.setFromSphericalCoords(1,Math.PI*(1-(j+.5)/h),Math.PI*(2*(i+.5)/w-.5))
      let best=0, next=0, index=0
      for (let k=0;k<panels.length;k++) {
        const d = v.dot(panels[k])
        if (d>best) { next=best; best=d; index=k }
        else if (d>next) next=d
      }
      const c = Math.min(1,(best-next)*115)
      const color = index<12 ? [21,32,47] : [255,254,250]
      const offset = 4*(row+i)
      for (let k=0;k<3;k++) pixels[offset+k] = color[k]*(.58+.42*c)
      pixels[offset+3] = 255
      texels[row+w/2-1-i] = texels[row+i]
    }
    texels.copyWithin(row+w/2,row,row+w/2)
    texels.copyWithin((h-1-j)*w,row,row+w)
  }
  const map = new T.DataTexture(pixels,w,h)
  map.colorSpace = T.SRGBColorSpace
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = map.needsUpdate = true
  const ball = new T.Mesh(new T.SphereGeometry(RADIUS,40,28),new T.MeshStandardMaterial({map,roughness:.63}))
  ball.castShadow = ball.receiveShadow = true
  return ball
}

export function shadowMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const c = canvas.getContext('2d')!
  const gradient = c.createRadialGradient(64,64,0,64,64,64)
  gradient.addColorStop(0,'#13212dca')
  gradient.addColorStop(.38,'#15253280')
  gradient.addColorStop(1,'#15253200')
  c.fillStyle=gradient
  c.fillRect(0,0,128,128)
  // The canvas carries CSS colours. Interpreting them as linear RGB would
  // brighten the turf beneath a planted boot in open shade.
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}
