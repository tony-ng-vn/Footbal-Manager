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

const atanhi = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00]
const atanlo = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17]
const aT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01,
  9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02,
  4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02]

export function atan(x: number): number {
  const hx = high(x), ix = hx & 0x7fffffff
  let id: number
  if (ix >= 0x44100000) { // |x| >= 2^66
    if (ix > 0x7ff00000 || (ix === 0x7ff00000 && low(x) !== 0)) return x + x
    return hx > 0 ? atanhi[3] + atanlo[3] : -atanhi[3] - atanlo[3]
  }
  if (ix < 0x3fdc0000) { // |x| < 0.4375
    if (ix < 0x3e400000 && huge + x > 1) return x
    id = -1
  } else {
    x = Math.abs(x)
    if (ix < 0x3ff30000) { // |x| < 1.1875
      if (ix < 0x3fe60000) { id = 0; x = fma(2, x, -1) / (2 + x) } else { id = 1; x = (x - 1) / (x + 1) }
    } else if (ix < 0x40038000) { id = 2; x = (x - 1.5) / fma(1.5, x, 1) } else { id = 3; x = -1 / x }
  }
  let z = x * x
  const w = z * z
  const s1 = z * fma(w, fma(w, fma(w, fma(w, fma(w, aT[10], aT[8]), aT[6]), aT[4]), aT[2]), aT[0])
  const s2 = w * fma(w, fma(w, fma(w, fma(w, aT[9], aT[7]), aT[5]), aT[3]), aT[1])
  if (id < 0) return fma(-x, s1 + s2, x)
  z = atanhi[id] - (fma(x, s1 + s2, -atanlo[id]) - x)
  return hx < 0 ? -z : z
}

const pi_o_4 = 7.8539816339744827900e-01, pi_o_2 = 1.5707963267948965580e+00, pi = 3.1415926535897931160e+00,
  pi_lo = 1.2246467991473531772e-16

export function atan2(y: number, x: number): number {
  if (Number.isNaN(x) || Number.isNaN(y)) return x + y
  const hx = high(x), lx = low(x), hy = high(y), ly = low(y)
  const ix = hx & 0x7fffffff, iy = hy & 0x7fffffff
  if (((hx - 0x3ff00000) | lx) === 0) return atan(y) // x = 1
  let m = ((hy >>> 31) & 1) | ((hx >>> 30) & 2) // 2 * sign(x) + sign(y)
  if ((iy | ly) === 0) return m < 2 ? y : m === 2 ? pi + tiny : -pi - tiny
  if ((ix | lx) === 0) return hy < 0 ? -pi_o_2 - tiny : pi_o_2 + tiny
  if (ix === 0x7ff00000) {
    if (iy === 0x7ff00000) return [pi_o_4 + tiny, -pi_o_4 - tiny, 3 * pi_o_4 + tiny, -3 * pi_o_4 - tiny][m]
    return [0, -0, pi + tiny, -pi - tiny][m]
  }
  if (iy === 0x7ff00000) return hy < 0 ? -pi_o_2 - tiny : pi_o_2 + tiny
  const k = (iy - ix) >> 20
  let z: number
  if (k > 60) { z = fma(.5, pi_lo, pi_o_2); m &= 1 } else if (hx < 0 && k < -60) z = 0
  else z = atan(Math.abs(y / x))
  switch (m) {
    case 0: return z
    case 1: return -z
    case 2: return pi - (z - pi_lo)
    default: return (z - pi_lo) - pi
  }
}

const pio2_hi = 1.57079632679489655800e+00, pio2_lo = 6.12323399573676603587e-17,
  pS0 = 1.66666666666666657415e-01, pS1 = -3.25565818622400915405e-01, pS2 = 2.01212532134862925881e-01,
  pS3 = -4.00555345006794114027e-02, pS4 = 7.91534994289814532176e-04, pS5 = 3.47933107596021167570e-05,
  qS1 = -2.40339491173441421878e+00, qS2 = 2.02094576023350569471e+00, qS3 = -6.88283971605453293030e-01,
  qS4 = 7.70381505559019352791e-02
const pS = (z: number) => z * fma(z, fma(z, fma(z, fma(z, fma(z, pS5, pS4), pS3), pS2), pS1), pS0)
const qS = (z: number) => fma(z, fma(z, fma(z, fma(z, qS4, qS3), qS2), qS1), 1)

export function acos(x: number): number {
  const hx = high(x), ix = hx & 0x7fffffff
  if (ix >= 0x3ff00000) { // |x| >= 1
    if (((ix - 0x3ff00000) | low(x)) === 0) return hx > 0 ? 0 : pi + 2 * pio2_lo
    return (x - x) / (x - x)
  }
  if (ix < 0x3fe00000) { // |x| < 0.5
    if (ix <= 0x3c600000) return pio2_hi + pio2_lo
    const z = x * x, r = pS(z) / qS(z)
    return pio2_hi - (x - fma(-x, r, pio2_lo))
  }
  if (hx < 0) { // x < -0.5
    const z = (1 + x) * .5, p = pS(z), q = qS(z), s = Math.sqrt(z), r = p / q
    const w = fma(r, s, -pio2_lo)
    return fma(-2, s + w, pi)
  }
  const z = (1 - x) * .5, s = Math.sqrt(z), df = words(high(s), 0)
  const c = fma(-df, df, z) / (s + df)
  const r = pS(z) / qS(z), w = fma(r, s, c)
  return 2 * (df + w)
}

const S1 = -1.66666666666666324348e-01, S2 = 8.33333333332248946124e-03, S3 = -1.98412698298579493134e-04,
  S4 = 2.75573137070700676789e-06, S5 = -2.50507602534068634195e-08, S6 = 1.58969099521155010221e-10
function kernelSin(x: number, y: number, iy: number) {
  const ix = high(x) & 0x7fffffff
  if (ix < 0x3e400000 && Math.trunc(x) === 0) return x
  const z = x * x, v = z * x
  const r = fma(z, fma(z, fma(z, fma(z, S6, S5), S4), S3), S2)
  if (iy === 0) return fma(v, fma(z, r, S1), x)
  return x - fma(-v, S1, fma(z, fma(.5, y, -(v * r)), -y))
}
const C1 = 4.16666666666666019037e-02, C2 = -1.38888888888741095749e-03, C3 = 2.48015872894767294178e-05,
  C4 = -2.75573143513906633035e-07, C5 = 2.08757232129817482790e-09, C6 = -1.13596475577881948265e-11
function kernelCos(x: number, y: number) {
  const ix = high(x) & 0x7fffffff
  if (ix < 0x3e400000 && Math.trunc(x) === 0) return 1
  const z = x * x
  const r = z * fma(z, fma(z, fma(z, fma(z, fma(z, C6, C5), C4), C3), C2), C1)
  if (ix < 0x3fd33333) return 1 - fma(.5, z, -fma(z, r, -(x * y)))
  const qx = ix > 0x3fe90000 ? .28125 : words(ix - 0x00200000, 0)
  const iz = fma(.5, z, -qx), a = 1 - qx
  return a - (iz - fma(z, r, -(x * y)))
}
const npio2_hw = [0x3ff921fb, 0x400921fb, 0x4012d97c, 0x401921fb, 0x401f6a7a, 0x4022d97c, 0x4025fdbb, 0x402921fb, 0x402c463a,
  0x402f6a7a, 0x4031475c, 0x4032d97c, 0x40346b9c, 0x4035fdbb, 0x40378fdb, 0x403921fb, 0x403ab41b, 0x403c463a, 0x403dd85a,
  0x403f6a7a, 0x40407e4c, 0x4041475c, 0x4042106c, 0x4042d97c, 0x4043a28c, 0x40446b9c, 0x404534ac, 0x4045fdbb, 0x4046c6cb,
  0x40478fdb, 0x404858eb, 0x404921fb]
const invpio2 = 6.36619772367581382433e-01, pio2_1 = 1.57079632673412561417e+00, pio2_1t = 6.07710050650619224932e-11,
  pio2_2 = 6.07710050630396597660e-11, pio2_2t = 2.02226624879595063154e-21, pio2_3 = 2.02226624871116645580e-21,
  pio2_3t = 8.47842766036889956997e-32
const reduced = [0, 0]
// x = n * pi / 2 + reduced[0] + reduced[1], for |x| up to 2^19 * pi / 2. Returns n, or NaN beyond.
function remPio2(x: number): number {
  const hx = high(x), ix = hx & 0x7fffffff
  if (ix < 0x4002d97c) { // |x| < 3 pi / 4
    let z: number
    if (hx > 0) {
      z = x - pio2_1
      if (ix !== 0x3ff921fb) { reduced[0] = z - pio2_1t; reduced[1] = (z - reduced[0]) - pio2_1t }
      else { z -= pio2_2; reduced[0] = z - pio2_2t; reduced[1] = (z - reduced[0]) - pio2_2t }
      return 1
    }
    z = x + pio2_1
    if (ix !== 0x3ff921fb) { reduced[0] = z + pio2_1t; reduced[1] = (z - reduced[0]) + pio2_1t }
    else { z += pio2_2; reduced[0] = z + pio2_2t; reduced[1] = (z - reduced[0]) + pio2_2t }
    return -1
  }
  if (ix > 0x413921fb) return NaN
  let t = Math.abs(x)
  const n = Math.trunc(fma(t, invpio2, .5)), fn = n
  let r = fma(-fn, pio2_1, t), w = fn * pio2_1t
  if (n < 32 && ix !== npio2_hw[n - 1]) reduced[0] = r - w
  else {
    const j = ix >> 20
    reduced[0] = r - w
    let i = j - ((high(reduced[0]) >> 20) & 0x7ff)
    if (i > 16) {
      t = r
      w = fn * pio2_2
      r = t - w
      w = fma(fn, pio2_2t, -((t - r) - w))
      reduced[0] = r - w
      i = j - ((high(reduced[0]) >> 20) & 0x7ff)
      if (i > 49) {
        t = r
        w = fn * pio2_3
        r = t - w
        w = fma(fn, pio2_3t, -((t - r) - w))
        reduced[0] = r - w
      }
    }
  }
  reduced[1] = (r - reduced[0]) - w
  if (hx < 0) { reduced[0] = -reduced[0]; reduced[1] = -reduced[1]; return -n }
  return n
}

export function sin(x: number): number {
  const ix = high(x) & 0x7fffffff
  if (ix <= 0x3fe921fb) return kernelSin(x, 0, 0)
  if (ix >= 0x7ff00000) return x - x
  const n = remPio2(x)
  if (Number.isNaN(n)) throw new RangeError('Angle too large for the portable sine')
  const [a, b] = reduced
  switch (n & 3) {
    case 0: return kernelSin(a, b, 1)
    case 1: return kernelCos(a, b)
    case 2: return -kernelSin(a, b, 1)
    default: return -kernelCos(a, b)
  }
}

export function cos(x: number): number {
  const ix = high(x) & 0x7fffffff
  if (ix <= 0x3fe921fb) return kernelCos(x, 0)
  if (ix >= 0x7ff00000) return x - x
  const n = remPio2(x)
  if (Number.isNaN(n)) throw new RangeError('Angle too large for the portable cosine')
  const [a, b] = reduced
  switch (n & 3) {
    case 0: return kernelCos(a, b)
    case 1: return -kernelSin(a, b, 1)
    case 2: return -kernelCos(a, b)
    default: return kernelSin(a, b, 1)
  }
}
