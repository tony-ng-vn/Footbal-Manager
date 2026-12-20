import * as THREE from 'three'
import { rng } from './random.ts'

// Periodic value noise. Both the pattern and its slope join at tile edges.
function noise(random: () => number, cols: number, rows = cols) {
  const values = Float32Array.from({ length: cols * rows }, () => random() * 2 - 1)
  return (u: number, v: number) => {
    const x = u * cols, y = v * rows
    const i = Math.floor(x), j = Math.floor(y)
    const x0 = (i + cols) % cols, x1 = (x0 + 1) % cols
    const y0 = (j + rows) % rows * cols, y1 = (y0 + cols) % values.length
    const a = x - i, b = y - j
    const s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b)
    return (1 - t) * ((1 - s) * values[x0+y0] + s * values[x1+y0]) +
      t * ((1 - s) * values[x0+y1] + s * values[x1+y1])
  }
}

// Colour variation lives in pitch space, independent of lighting and the
// repeating normal tile. The overhead map shares this canvas and its lines.
export function grassColour(width: number, depth: number) {
  const random = rng(17)
  const canvas = document.createElement('canvas')
  const w = canvas.width = width * 12, h = canvas.height = depth * 12
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(w, h)
  const patch = noise(random, 8, 6), hue = noise(random, 18, 13)
  const growth = noise(random, 44, 33), flecks = noise(random, 170, 128)
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = i / w, v = j / h
    const shade = 5 * patch(u,v) + 3.3 * growth(u,v) + 3 * flecks(u,v) + 2 * (random() - .5)
    const warm = hue(u,v) * 3
    const index = 4 * (i + j*w)
    image.data[index] = 39 + shade * .86 + warm
    image.data[index+1] = 93 + shade
    image.data[index+2] = 47 + shade * .63 - warm
    image.data[index+3] = 255
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

// Build one repeating patch of cut fibres. A curved grain breaks up the
// tufts. Wrapped central differences give tangent normals even at the seam.
function pile() {
  const n = 512, random = rng(1881)
  const bend = noise(random, 45), growth = noise(random, 64, 43)
  const grain = noise(random, 216, 98), tips = noise(random, 320, 287)
  const height = new Float32Array(n*n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i/n, v = j/n
    const t = u + .007 * bend(u,v)
    height[i+j*n] = .46 * growth(t,v) + .73 * grain(t,v) + .34 * tips(u,v)
  }
  const data = new Uint8ClampedArray(n*n*4)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = i+j*n
    const dx = height[(i+n-1)%n+j*n] - height[(i+1)%n+j*n]
    const dy = height[i+(j+n-1)%n*n] - height[i+(j+1)%n*n]
    const scale = 127.5 / Math.sqrt(1 + dx*dx + dy*dy)
    data[k*4] = 127.5 + dx*scale
    data[k*4+1] = 127.5 + dy*scale
    data[k*4+2] = 127.5 + scale
    data[k*4+3] = 127.5 + height[k]*100
  }
  const tile = new THREE.DataTexture(new Uint8Array(data.buffer), n, n)
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  tile.magFilter = THREE.LinearFilter
  tile.minFilter = THREE.LinearMipmapLinearFilter
  tile.anisotropy = 4
  tile.generateMipmaps = tile.needsUpdate = true
  return tile
}

// A single pass uses a field-sized paint mask, a low-resolution colour map
// and a repeating 4 m normal tile. Width and depth include the run-off.
export function turfMaterial(lines: HTMLCanvasElement, width: number, depth: number, passWidth: number) {
  const paint = new THREE.CanvasTexture(lines)
  paint.format = THREE.RedFormat
  paint.anisotropy = 4
  const map = new THREE.CanvasTexture(grassColour(width, depth))
  map.colorSpace = THREE.SRGBColorSpace
  const normalMap = pile()
  normalMap.repeat.set(width / 4, depth / 4)
  const material = new THREE.MeshStandardMaterial({
    map, normalMap, normalScale: new THREE.Vector2(.42, .42), roughness: .94, metalness: 0,
  })

  // The mower moves parallel to midfield, bending adjacent passes in
  // opposite directions. Three handles all lighting and shadow terms.
  material.onBeforeCompile = shader => {
    shader.uniforms.markings = { value: paint }
    shader.uniforms.passes = { value: Math.PI * width / passWidth }
    shader.fragmentShader = `
      uniform sampler2D markings;
      uniform float passes;
    ` + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      float line = texture2D(markings, vMapUv).r;
      vec4 turf = texture2D(normalMap, vNormalMapUv);
      float roll = sin((vMapUv.x - 0.5) * passes);
      float lay = 2.0 * smoothstep(-0.20, 0.20, roll) - 1.0;
      vec3 fibre = 2.0 * turf.rgb - 1.0;
      fibre.xy *= normalScale;
      fibre.y += 0.108 * lay;
      normal = normalize(tbn * fibre);

      vec3 eye = isOrthographic ? vec3(0., 0., 1.) : normalize(vViewPosition);
      diffuseColor.rgb *= 1.0 + (turf.a - 0.5) * 0.77 - lay * dot(eye, tbn[1]) * 0.064;
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.73, 0.77, 0.72), line);
    `)
  }
  return material
}
