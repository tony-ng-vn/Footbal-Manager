import * as THREE from 'three'
import { rng } from './random.ts'
import { grassColour, noise } from './grass.ts'

function filtered(map: THREE.DataTexture) {
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.anisotropy = 4
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

// Read the paint in strips so no single RGBA buffer spans the pitch.
export function paintMask(lines: HTMLCanvasElement) {
  const { width, height } = lines
  const context = lines.getContext('2d')!
  const coverage = new Uint8Array(width * height)
  const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1
  const rows = 64
  for (let y = 0; y < height; y += rows) {
    const pixels = context.getImageData(0, y, width, Math.min(rows, height - y)).data
    const offset = y * width
    // Narrowing each RGBA word to a byte keeps red only on little-endian hosts.
    if (littleEndian && pixels.byteOffset % 4 === 0) {
      coverage.set(new Uint32Array(pixels.buffer, pixels.byteOffset, pixels.length / 4), offset)
    } else {
      for (let i = 0; i < pixels.length / 4; i++) coverage[offset + i] = pixels[i * 4]
    }
  }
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
