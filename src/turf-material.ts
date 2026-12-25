import * as THREE from 'three'
import { rng } from './random.ts'

function smooth(t: number) {
  return t * t * (3 - 2 * t)
}

// Smooth, periodic value noise. Wrap the lattice before interpolating so
// values and gradients agree across the boundary of the repeating tile.
function lattice(random: () => number, cols: number, rows: number) {
  const values = new Float32Array(cols * rows)
  for (let i = 0; i < values.length; i++) values[i] = random() * 2 - 1
  return (x: number, y: number) => {
    const i = Math.floor(x), j = Math.floor(y)
    const x0 = (i + cols) % cols, x1 = (x0 + 1) % cols
    const y0 = (j + rows) % rows * cols, y1 = (y0 + cols) % values.length
    const s = smooth(x - i), t = smooth(y - j)
    return (1 - t) * ((1 - s) * values[x0 + y0] + s * values[x1 + y0]) +
      t * ((1 - s) * values[x0 + y1] + s * values[x1 + y1])
  }
}

function noise(random: () => number, cols: number, rows = cols) {
  const sample = lattice(random, cols, rows)
  return (u: number, v: number) => sample(u * cols, v * rows)
}

// A scanline blends two adjacent lattice rows. Keep their horizontal
// samples in alternating buffers at full precision until the final blend.
function noiseLayer(random: () => number, cols: number, rows: number, width: number) {
  const sample = lattice(random, cols, rows)
  const buffers = [new Float64Array(width), new Float64Array(width)]
  const indices = [-1, -1]
  function row(j: number) {
    const slot = j % 2, data = buffers[slot]
    if (indices[slot] !== j) {
      for (let i = 0; i < width; i++) data[i] = sample(i / width * cols, j)
      indices[slot] = j
    }
    return data
  }
  const line = new Float64Array(width)
  return (v: number) => {
    const y = v * rows, j = Math.floor(y), t = smooth(y - j)
    const top = row(j), bottom = row(j + 1)
    for (let i = 0; i < width; i++) line[i] = (1 - t) * top[i] + t * bottom[i]
    return line
  }
}

// The whole pitch shares a low-resolution colour map. Patches of growth
// span the same number of metres regardless of the size of the playing area.
export function grassColour(width: number, depth: number) {
  const random = rng(17)
  const canvas = document.createElement('canvas')
  const w = canvas.width = Math.round(width * 12), h = canvas.height = Math.round(depth * 12)
  const ctx = canvas.getContext('2d')!
  const image = ctx.createImageData(w, h)
  const layer = (metres: number) => noiseLayer(random, Math.round(width / metres), Math.round(depth / metres), w)
  // Broad changes in growth move from cooler greens to drier, warmer patches.
  const moisture = noiseLayer(rng(73),
    Math.max(1, Math.round(width / 12)), Math.max(1, Math.round(depth / 12)), w)
  const patches = layer(5), hues = layer(2.25), growth = layer(.9), flecks = layer(.235)
  for (let j = 0; j < h; j++) {
    const v = j / h
    const wet = moisture(v), patch = patches(v), hue = hues(v), grass = growth(v), fleck = flecks(v)
    for (let i = 0; i < w; i++) {
      const lush = 4 * wet[i]
      const green = lush + 4 * patch[i] + 2.8 * grass[i] + 2.5 * fleck[i] + 2 * (random() - .5)
      const warm = hue[i] * 3 - lush * .58
      const k = 4 * (i + j * w)
      image.data[k] = 40 + green * .87 + warm
      image.data[k + 1] = 90 + green
      image.data[k + 2] = 45 + green * .63 - warm
      image.data[k + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  return canvas
}

function filtered(map: THREE.DataTexture) {
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.anisotropy = 4
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Keep a single coverage channel for paint. The drawing canvas can be
// collected after upload, along with the temporary RGBA pixels.
function paintMask(lines: HTMLCanvasElement) {
  const { width, height } = lines
  const pixels = lines.getContext('2d')!.getImageData(0, 0, width, height).data
  const coverage = new Uint8Array(width * height)
  for (let i = 0; i < coverage.length; i++) coverage[i] = pixels[i * 4]
  const mask = new THREE.DataTexture(coverage, width, height, THREE.RedFormat)
  mask.flipY = true
  return filtered(mask)
}

// A 4 m patch of cut grass. Wrapped central differences produce tangent
// normals in RGB. The same sample's alpha carries fine tonal variation.
function grassDetail() {
  const n = 512, random = rng(1881)
  const bend = noise(random, 45), growth = noise(random, 64, 43)
  const grain = noise(random, 229, 81), tips = noise(random, 450, 422)
  const height = new Float32Array(n * n)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = i / n, v = j / n
    const t = u + .009 * bend(u, v)
    const strand = grain(t, v)
    height[i + j * n] = .37 * growth(t, v) + .63 * strand + .21 * (.8 - 2 * Math.abs(strand)) + .45 * tips(u, v)
  }
  const data = new Uint8ClampedArray(n * n * 4)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const k = i + j * n
    const dx = height[(i + n - 1) % n + j * n] - height[(i + 1) % n + j * n]
    const dy = height[i + (j + n - 1) % n * n] - height[i + (j + 1) % n * n]
    const scale = 127.5 / Math.sqrt(1 + dx * dx + dy * dy)
    data[k * 4] = 127.5 + dx * scale
    data[k * 4 + 1] = 127.5 + dy * scale
    data[k * 4 + 2] = 127.5 + scale
    data[k * 4 + 3] = 127.5 + height[k] * 100
  }
  const tile = new THREE.DataTexture(new Uint8Array(data.buffer), n, n)
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  return filtered(tile)
}

// Width and depth include the run-off. UVs span the plane, with U along
// the touchline. All lighting and shadows are supplied by the scene.
export function turfMaterial(lines: HTMLCanvasElement, width: number, depth: number, passWidth: number) {
  const paint = paintMask(lines)
  const map = new THREE.CanvasTexture(grassColour(width, depth))
  map.colorSpace = THREE.SRGBColorSpace
  const normalMap = grassDetail()
  normalMap.repeat.set(width / 4, depth / 4)
  const material = new THREE.MeshLambertMaterial({
    map, normalMap, normalScale: new THREE.Vector2(.33, .33),
  })
  material.onBeforeCompile = shader => {
    shader.uniforms.markings = { value: paint }
    shader.uniforms.passes = { value: Math.PI * width / passWidth }
    shader.fragmentShader = `
      uniform sampler2D markings;
      uniform float passes;
    ` + shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      // Vary the lookup smoothly over the field to break up exact repeats.
      vec2 bend = sin(mat2(1.3, -1.45, 1.75, 0.95) * vNormalMapUv);
      vec4 turf = texture2D(normalMap, vNormalMapUv + 0.045 * bend);

      // Opposite mower passes lean towards opposite touchlines.
      float roll = sin((vMapUv.x - 0.5) * passes);
      float lay = 2.0 * smoothstep(-0.20, 0.20, roll) - 1.0;
      vec3 fibre = 2.0 * turf.rgb - 1.0;
      fibre.xy *= normalScale;
      fibre.y += 0.065 * lay;
      normal = normalize(tbn * fibre);
      vec3 eye = isOrthographic ? vec3(0., 0., 1.) : normalize(vViewPosition);
      diffuseColor.rgb *= 1.0 + (turf.a - 0.5) * 0.75 - lay * dot(eye, tbn[1]) * 0.12;

      // Sharpen the paint up close and filter its edges at broadcast scale.
      float coverage = texture2D(markings, vMapUv).r;
      float feather = clamp(fwidth(coverage) * 0.65, 0.07, 0.50);
      float line = smoothstep(0.5 - feather, 0.5 + feather, coverage);
      // At full-field distance a line can be narrower than one pixel.
      // Keep mip-filtered area coverage there, including on mobile.
      vec2 footprint = fwidth(vMapUv) * vec2(textureSize(markings, 0));
      line = mix(line, coverage, smoothstep(1.5, 3.0, max(footprint.x, footprint.y)));
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.73, 0.77, 0.72), line);
    `)
  }
  material.addEventListener('dispose', () => {
    paint.dispose()
    map.dispose()
    normalMap.dispose()
  })
  return material
}
