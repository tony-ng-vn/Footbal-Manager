import assert from 'node:assert/strict'
import { gzipSync } from 'node:zlib'
import type { Network } from '../src/pass-model.ts'
import type { Forecast } from '../src/pass-forecast.ts'

function vector(values: number[], name: string, width = values?.length) {
  assert(Array.isArray(values) && width > 0 && values.length === width && values.every(Number.isFinite),
    `Invalid ${name}, expected ${width} finite numbers`)
}

// Check the inputs to inference before choosing either binary or decimal storage.
// A missing coefficient can silently drop a term or send NaN into the forecast trees.
function checkNetworks(model: { weights: Network }[] | Forecast) {
  if (Array.isArray(model)) {
    // Learn displays six features, sixteen hidden units and two timing choices.
    assert(model.length, 'Missing Learn epochs')
    for (const [i, epoch] of model.entries()) {
      const w = epoch?.weights
      for (const [key, bias, inputs, outputs] of [['w1', 'b1', 6, 16], ['w2', 'b2', 16, 2]] as const) {
        const matrix = w?.[key]
        assert(Array.isArray(matrix) && matrix.length === outputs, `Invalid epoch ${i} ${key} rows`)
        matrix.forEach((row, j) => vector(row, `epoch ${i} ${key}[${j}]`, inputs))
        vector(w[bias], `epoch ${i} ${bias}`, outputs)
      }
    }
    return
  }

  // Forecast matrices are flat. Each layer consumes the previous layer's outputs.
  assert(Array.isArray(model?.nets) && model.nets.length, 'Missing forecast nets')
  // Tests check this against decisionTicks without loading the simulation in Vite's config.
  assert(Array.isArray(model.evidence) && model.evidence.length === 11, 'Expected forecast evidence for 11 observations')
  const outputs = model.evidence[0]?.[1]?.[0]?.length
  for (const [i, entry] of model.evidence.entries()) {
    assert(Array.isArray(entry) && entry.length === 2, `Invalid evidence ${i}`)
    const [cuts, bins] = entry
    assert(Array.isArray(cuts) && cuts.every(Number.isFinite), `Invalid evidence ${i} cuts`)
    assert(Array.isArray(bins) && bins.length === cuts.length + 1, `Invalid evidence ${i} bins`)
    bins.forEach((row, j) => vector(row, `evidence ${i} bin ${j}`, outputs))
  }
  for (const [i, net] of model.nets.entries()) {
    vector(net?.mu, `net ${i} mu`, 9)
    vector(net.std, `net ${i} std`, 9)
    assert(net.std.every(n => n > 0), `Invalid net ${i} std, expected positive scales`)
    assert(Array.isArray(net.layers) && net.layers.length, `Missing net ${i} layers`)
    let inputs = net.mu.length
    for (const [j, layer] of net.layers.entries()) {
      const name = `net ${i} layer ${j}`
      assert(Array.isArray(layer) && layer.length === 2, `Invalid ${name}`)
      const [matrix, bias] = layer
      vector(bias, `${name} bias`)
      vector(matrix, `${name} matrix`, inputs * bias.length)
      inputs = bias.length
    }
    assert(inputs === outputs, `Invalid net ${i} output width for forecast evidence`)
  }
}

// Generate reads with literal lengths from the source arrays. No shape or
// offset supplied by the model is interpreted as a command by the browser.
export function packWeights(json: string, original: string) {
  const model = JSON.parse(json)
  checkNetworks(model)
  const targets = new Set(Array.isArray(model) ? model.map(epoch => epoch?.weights) : [model?.nets])
  const floats: number[] = []

  function emit(value: unknown, weights = false): string {
    if (Array.isArray(value)) {
      if (weights && value.length && value.every(n => Number.isFinite(n) && Math.fround(n) === n)) {
        for (const n of value) floats.push(n)
        return `row(${value.length})`
      }
      return `[${value.map(item => emit(item, weights)).join(',')}]`
    }
    if (value && typeof value === 'object') {
      const fields = Object.entries(value).map(([key, item]) =>
        `[${JSON.stringify(key)}]:${emit(item, weights || targets.has(item))}`)
      return `{${fields.join(',')}}`
    }
    if (typeof value === 'number') return Object.is(value, -0) ? '-0' : String(value)
    return JSON.stringify(value)
  }

  const literal = emit(model)
  if (!floats.length) return
  const bytes = Buffer.alloc(floats.length * 4)
  floats.forEach((n, i) => bytes.writeFloatLE(n, i * 4))
  const code = `export default (() => {
    const raw = atob('${bytes.toString('base64')}')
    const data = new DataView(new ArrayBuffer(raw.length))
    for (let i = 0; i < raw.length; i++) data.setUint8(i, raw.charCodeAt(i))
    let offset = 0
    function row(length) {
      const values = new Array(length)
      for (let i = 0; i < length; i++, offset += 4) values[i] = data.getFloat32(offset, true)
      return values
    }
    return ${literal}
  })()`
  if (gzipSync(code).length < gzipSync(original).length) return code
}
