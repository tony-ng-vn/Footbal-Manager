import { gzipSync } from 'node:zlib'

// Generate reads with literal lengths from the source arrays. No shape or
// offset supplied by the model is interpreted as a command by the browser.
export function packWeights(json: string, original: string) {
  const model = JSON.parse(json)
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
