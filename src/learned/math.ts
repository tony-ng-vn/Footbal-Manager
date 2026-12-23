// Portable elementary functions for learned modules.
//
// Chrome and Node disagree in the last bit of Math.tanh, Math.atan2, Math.sin
// and others on a few percent of inputs (measured: see research/rl/evals/parity).
// A learned team in the browser must make the same choices as the research
// harness, which ran in Node, so the modules use these instead. They are the
// FreeBSD msun (fdlibm) algorithms that Node's V8 uses, written with IEEE
// arithmetic and bit access only, so every runtime returns the same bits as
// Node's native functions. research/rl/evals/parity/math.ts checks them
// against Node bit for bit on millions of inputs.
const buffer = new DataView(new ArrayBuffer(8))
const high = (x: number) => { buffer.setFloat64(0, x); return buffer.getInt32(0) }
const low = (x: number) => { buffer.setFloat64(0, x); return buffer.getUint32(4) }
const words = (hi: number, lo: number) => { buffer.setInt32(0, hi); buffer.setUint32(4, lo); return buffer.getFloat64(0) }
const withHigh = (x: number, hi: number) => words(hi, low(x))

// Fused multiply-add, rounded once: a * b + c. Node's V8 is compiled for arm64
// with contraction on, so its fdlibm code fuses these products. Exact for the
// finite, non-extreme values used here: an exact product by Veltkamp
// splitting, an exact sum, then rounding to odd before the final rounding
// (Boldo and Melquiond, Emulation of FMA and correctly rounded sums, 2008).
const split = 134217729 // 2^27 + 1
const float = new Float64Array(1), word = new Uint32Array(float.buffer)
float[0] = 1
const LO = word[1] === 0x3ff00000 ? 0 : 1, HI = 1 - LO
function odd(s: number, error: number) {
  float[0] = s
  if (!error || (word[LO] & 1)) return s
  // Step one unit in the last place towards the exact value.
  if ((s > 0) === (error > 0)) {
    word[LO] = (word[LO] + 1) >>> 0
    if (!word[LO]) word[HI]++
  } else {
    if (!word[LO]) word[HI]--
    word[LO] = (word[LO] - 1) >>> 0
  }
  return float[0]
}
export function fma(a: number, b: number, c: number): number {
  const p = a * b
  let t = split * a
  const ah = t - (t - a), al = a - ah
  t = split * b
  const bh = t - (t - b), bl = b - bh
  const pl = ((ah * bh - p) + ah * bl + al * bh) + al * bl
  const s = c + p, z = s - c, sl = (c - (s - z)) + (p - z)
  const v = sl + pl, w = v - sl, vl = (sl - (v - w)) + (pl - w)
  return s + odd(v, vl)
}

const huge = 1e300, tiny = 1e-300
const o_threshold = 7.09782712893383973096e+02
const ln2_hi = 6.93147180369123816490e-01, ln2_lo = 1.90821492927058770002e-10
const invln2 = 1.44269504088896338700e+00
const Q1 = -3.33333333333331316428e-02, Q2 = 1.58730158725481460165e-03, Q3 = -7.93650757867487942473e-05,
  Q4 = 4.00821782732936239552e-06, Q5 = -2.01099218183624371326e-07

export function expm1(x: number): number {
  let hx = high(x) >>> 0
  const xsb = hx & 0x80000000
  hx &= 0x7fffffff
  let y: number, hi: number, lo: number, c = 0, t: number, k: number
  // Huge and non-finite arguments.
  if (hx >= 0x4043687a) { // |x| >= 56 ln2
    if (hx >= 0x40862e42) { // |x| >= 709.78
      if (hx >= 0x7ff00000) return ((hx & 0xfffff) | low(x)) !== 0 ? x + x : xsb === 0 ? x : -1
      if (x > o_threshold) return huge * huge
    }
    if (xsb !== 0 && x + tiny < 0) return tiny - 1
  }
  // Argument reduction.
  if (hx > 0x3fd62e42) { // |x| > 0.5 ln2
    if (hx < 0x3ff0a2b2) { // and |x| < 1.5 ln2
      if (xsb === 0) { hi = x - ln2_hi; lo = ln2_lo; k = 1 } else { hi = x + ln2_hi; lo = -ln2_lo; k = -1 }
    } else {
      k = Math.trunc(fma(invln2, x, xsb === 0 ? .5 : -.5))
      t = k
      hi = fma(-t, ln2_hi, x)
      lo = t * ln2_lo
    }
    x = hi - lo
    c = (hi - x) - lo
  } else if (hx < 0x3c900000) { // |x| < 2^-54
    t = huge + x
    return x - (t - (huge + x))
  } else k = 0
  // x is now in the primary range.
  const hfx = .5 * x, hxs = x * hfx
  const r1 = fma(hxs, fma(hxs, fma(hxs, fma(hxs, fma(hxs, Q5, Q4), Q3), Q2), Q1), 1)
  t = fma(-r1, hfx, 3)
  let e = hxs * ((r1 - t) / fma(-x, t, 6))
  if (k === 0) return x - fma(x, e, -hxs)
  const twopk = words(0x3ff00000 + (k << 20), 0)
  e = fma(x, e - c, -c)
  e -= hxs
  if (k === -1) return fma(.5, x - e, -.5)
  if (k === 1) return x < -.25 ? -2 * (e - (x + .5)) : fma(2, x - e, 1)
  if (k <= -2 || k > 56) {
    y = 1 - (e - x)
    y = k === 1024 ? y * 2 * 8.98846567431158e307 : y * twopk
    return y - 1
  }
  if (k < 20) {
    t = withHigh(1, 0x3ff00000 - (0x200000 >> k)) // 1 - 2^-k
    y = t - (e - x)
    return y * twopk
  }
  t = withHigh(1, (0x3ff - k) << 20) // 2^-k
  y = x - (e + t)
  y += 1
  return y * twopk
}

export function tanh(x: number): number {
  const jx = high(x), ix = jx & 0x7fffffff
  if (ix >= 0x7ff00000) return jx >= 0 ? 1 / x + 1 : 1 / x - 1 // tanh(+-inf) = +-1, tanh(NaN) = NaN
  let z: number
  if (ix < 0x40360000) { // |x| < 22
    if (ix < 0x3e300000 && huge + x > 1) return x // |x| < 2^-28
    if (ix >= 0x3ff00000) { // |x| >= 1
      const t = expm1(2 * Math.abs(x))
      z = 1 - 2 / (t + 2)
    } else {
      const t = expm1(-2 * Math.abs(x))
      z = -t / (t + 2)
    }
  } else z = 1 - tiny
  return jx >= 0 ? z : -z
}
