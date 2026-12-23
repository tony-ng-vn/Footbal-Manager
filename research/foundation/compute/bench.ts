function visibility(a: Float64Array, out: Uint32Array) {
  if (a.length !== 66 * out.length) throw Error('size')
  for (let r = 0; r < out.length; r++) {
    let p = 66 * r,
      mask = 0
    for (let j = 0; j < 21; j++) {
      const x = a[p + 3 + j],
        y = a[p + 24 + j],
        d = a[p + 45 + j]
      if (x * a[p] + y * a[p + 1] < a[p + 2] * d) continue
      let seen = true
      for (let k = 0; k < 21; k++) {
        if (j === k) continue
        const dx = a[p + 3 + k],
          dy = a[p + 24 + k],
          along = dx * x + dy * y,
          cross = dx * y - dy * x
        if (along > 0 && along < d * d && cross < 0.24 * d && cross > -0.24 * d) {
          seen = false
          break
        }
      }
      if (seen) mask |= 1 << j
    }
    out[r] = mask
  }
}
export async function bench(read: (name: string) => Promise<ArrayBuffer>) {
  const a = new Float64Array(await read('eyes.bin')),
    expected = new Uint32Array(await read('masks.bin'))
  const out = new Uint32Array(expected.length)
  const results: Record<string, number[]> = {}
  function measure(name: string, run: () => void) {
    const times = []
    for (let i = 0; i < 23; i++) {
      out.fill(0xffffffff)
      const start = performance.now()
      for (let j = 0; j < 20; j++) run()
      const ms = (performance.now() - start) / 20
      if (out.some((n, k) => n !== expected[k])) throw Error(name + ' disagrees')
      if (i >= 3) times.push(ms)
    }
    times.sort((a, b) => a - b)
    results[name] = [times[9], times[18]]
  }
  measure('TS', () => visibility(a, out))
  for (const name of ['blood', 'cpp', 'rust']) {
    const { instance } = await WebAssembly.instantiate(await read(name + '.wasm'), {})
    const x = instance.exports as unknown as {
      memory: WebAssembly.Memory
      __wasm_call_ctors?: () => void
      visibility: (a: number, len: number, o: number, n: number) => number
    }
    x.__wasm_call_ctors?.()
    const ptr = x.memory.grow(20) * 65536,
      op = ptr + a.byteLength
    const input = new Float64Array(x.memory.buffer, ptr, a.length),
      output = new Uint32Array(x.memory.buffer, op, out.length)
    input.set(a)
    function run(i = 0, n = out.length) {
      if (x.visibility(ptr + i * 528, n * 66, op + i * 4, n) !== 1) throw Error(name)
    }
    measure(name + ' resident + read', () => {
      run()
      out.set(output)
    })
    measure(name + ' copy', () => {
      input.set(a)
      run()
      out.set(output)
    })
    measure(name + ' ticks', () => {
      for (let i = 0; i < out.length; i += 22) {
        input.set(a.subarray(i * 66, (i + 22) * 66), i * 66)
        run(i, 22)
        out.set(output.subarray(i, i + 22), i)
      }
    })
  }
  return results
}
