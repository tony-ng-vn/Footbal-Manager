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

export function noise(random: () => number, cols: number, rows = cols) {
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
