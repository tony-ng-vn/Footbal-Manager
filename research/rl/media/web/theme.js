// The showcase's one visual language: a floodlit pitch at night, chalk
// markings, and a single hot marker colour that always means "learned".
export const T = {
  night: '#0d1b26', // ground, matched to the 3D viewer's clear colour
  deep: '#081218',
  panel: '#14293a',
  rule: '#2a4557',
  chalk: '#f3f6f1',
  dim: '#a9bbc6',
  faint: '#6b8494',
  learned: '#ff4d94', // the learned policy, everywhere
  learnedInk: '#2a0716',
  hand: '#9fb3c2', // the hand-written baseline: context grey, never a hue
  turfA: '#2f7d49', turfB: '#2a7243', apron: '#1d5334', net: '#e9efe6',
  win: '#3fdc8b', loss: '#ff5d4f', nil: '#cfd8dd',
  hazard: '#ffd21f',
}

// Kits follow the 3D viewer so a 2D board and a 3D shot read as one match.
export const kits = {
  '3v3': [
    { shirt: '#ffc21c', print: '#14202b', keeper: '#ff8a3d', name: 'Amber' },
    { shirt: '#2f62ff', print: '#ffffff', keeper: '#12161c', name: 'Cobalt' },
  ],
  '11v11': [
    { shirt: '#75c7f2', print: '#0b244a', keeper: '#f4b928', name: 'Sky' },
    { shirt: '#dc1731', print: '#ffffff', keeper: '#161b22', name: 'Red' },
  ],
}

const families = {
  display: '"DIN Condensed", "Avenir Next Condensed", "Arial Narrow", sans-serif',
  number: '"DIN Alternate", "DIN Condensed", "Avenir Next Condensed", sans-serif',
  label: '"Avenir Next Condensed", "Arial Narrow", sans-serif',
  body: '"Avenir Next", "Helvetica Neue", sans-serif',
}
const weights = { display: 700, number: 700, label: 600, body: 500 }
export function font(ctx, px, kind = 'body', weight) {
  ctx.font = `${weight ?? weights[kind]} ${px}px ${families[kind]}`
}

export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const lerp = (a, b, t) => a + (b - a) * t
export const ease = {
  out: t => 1 - (1 - clamp(t)) ** 3,
  inOut: t => { t = clamp(t); return t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2 },
  back: t => { t = clamp(t); const c = 1.6; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2 },
}
// 0 before a, 1 after b: the building block for staged entrances.
export const ramp = (t, a, b) => clamp((t - a) / (b - a))

// Platform chrome covers the top and bottom of a 9:16 post. Text stays
// inside; imagery may run to `soft`.
export function safe(W, H) {
  if (H / W > 1.5) return { x: 54, y: 196, w: W - 108, h: H - 196 - 356, soft: H - 250 }
  const m = Math.round(Math.min(W, H) * .05)
  return { x: m, y: m, w: W - 2 * m, h: H - 2 * m, soft: H - m }
}

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2))
}

// Shrink to fit one line. Returns the size used.
export function fit(ctx, text, maxWidth, px, kind = 'body', weight, min = px * .5) {
  font(ctx, px, kind, weight)
  const w = ctx.measureText(text).width
  if (w > maxWidth) {
    px = Math.max(min, Math.floor(px * maxWidth / w))
    font(ctx, px, kind, weight)
  }
  return px
}

export function wrap(ctx, text, maxWidth) {
  const lines = []
  for (const para of String(text).split('\n')) {
    let line = ''
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line)
        line = word
      } else line = next
    }
    lines.push(line)
  }
  return lines
}

// Wrapped text that steps its size down until it fits the line budget.
// Returns the block height so callers can stack without guessing.
export function block(ctx, text, x, y, maxWidth, px, { kind = 'body', weight, maxLines = 3, leading = 1.22, color = T.chalk,
  align = 'left', min = px * .6, measure = false } = {}) {
  let lines
  for (;;) {
    font(ctx, px, kind, weight)
    lines = wrap(ctx, text, maxWidth)
    if (lines.length <= maxLines || px <= min) break
    px = Math.max(min, px - 2)
  }
  if (lines.length > maxLines) {
    lines = lines.slice(0, maxLines)
    let last = lines[maxLines - 1]
    while (last.length > 1 && ctx.measureText(last + '…').width > maxWidth) last = last.slice(0, -1)
    lines[maxLines - 1] = last.trimEnd() + '…'
  }
  const step = px * leading
  if (!measure) {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.textBaseline = 'alphabetic'
    const ax = align === 'center' ? x + maxWidth / 2 : align === 'right' ? x + maxWidth : x
    lines.forEach((line, i) => ctx.fillText(line, ax, y + px * .82 + i * step))
  }
  return { height: (lines.length - 1) * step + px, lines: lines.length, px }
}

// A filled label. Returns its width. DIN sits high in its box, so nudge it.
export function chip(ctx, text, x, y, { h = 44, px = h * .62, bg = T.chalk, fg = T.night, kind = 'label', weight = 700, padX = h * .42,
  align = 'left', stroke, radius = h / 2, maxWidth = Infinity } = {}) {
  px = fit(ctx, text, maxWidth - 2 * padX, px, kind, weight, px * .5)
  const w = ctx.measureText(text).width + 2 * padX
  const left = align === 'right' ? x - w : align === 'center' ? x - w / 2 : x
  rr(ctx, left, y, w, h, radius)
  if (bg) { ctx.fillStyle = bg; ctx.fill() }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = 2.5; ctx.stroke() }
  ctx.fillStyle = fg
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, left + padX, y + h / 2 + (kind === 'display' ? px * .09 : px * .04))
  return w
}

export function compact(n, digits = 1) {
  if (n === undefined || n === null || Number.isNaN(n)) return 'n/a'
  const a = Math.abs(n)
  const trim = s => s.replace(/\.0+$/, '')
  if (a >= 1e9) return trim((n / 1e9).toFixed(digits)) + 'B'
  if (a >= 1e6) return trim((n / 1e6).toFixed(digits)) + 'M'
  if (a >= 1e4) return trim((n / 1e3).toFixed(a >= 1e5 ? 0 : digits)) + 'K'
  if (a >= 100 || Number.isInteger(n)) return Math.round(n).toLocaleString('en-US')
  return trim(n.toFixed(a >= 10 ? 1 : 2))
}
export const signed = (n, digits = 0) => (n > 0 ? '+' : n < 0 ? '−' : '±') + Math.abs(n).toFixed(digits)
export const clockText = (seconds, tenths = false) => {
  const s = Math.max(0, seconds)
  return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0') + (tenths ? '.' + Math.floor(s * 10 % 10) : '')
}

// The ground every scene sits on: night sky with a faint floodlight from above.
export function ground(ctx, W, H) {
  ctx.fillStyle = T.night
  ctx.fillRect(0, 0, W, H)
  const g = ctx.createRadialGradient(W / 2, -H * .1, 0, W / 2, -H * .1, Math.hypot(W, H) * .8)
  g.addColorStop(0, 'rgba(70,120,150,.28)')
  g.addColorStop(.55, 'rgba(30,60,80,.08)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
}

// Each scene opens and closes through the night colour, so reels can be
// joined with plain cuts and no extra encode.
// open: 0 starts on the picture (a video's first frame is often its thumbnail).
export function curtain(ctx, W, H, i, frames, fps, { open = .28, close = .2 } = {}) {
  const a = Math.max(open > 0 ? 1 - ramp(i / fps, 0, open) : 0, ramp(i / fps, (frames - 1) / fps - close, (frames - 1) / fps))
  if (a <= 0) return
  ctx.fillStyle = T.night
  ctx.globalAlpha = ease.inOut(a)
  ctx.fillRect(0, 0, W, H)
  ctx.globalAlpha = 1
}

// Hazard tape across the corner plus a faint repeat over the whole frame:
// a fabricated number must never be mistaken for a result, even when cropped.
// How far the sample tape reaches from the top right corner, measured as
// (distance from the right edge) + (distance from the top edge).
export const tapeReach = (W, H) => Math.min(W, H) * .2 * .92 * Math.SQRT2

export function watermark(ctx, W, H) {
  ctx.save()
  ctx.globalAlpha = .075
  ctx.fillStyle = T.chalk
  font(ctx, Math.round(W * .05), 'display')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.translate(W / 2, H / 2)
  ctx.rotate(-Math.PI / 6)
  const stepX = W * .46, stepY = W * .2
  for (let y = -H; y <= H; y += stepY)
    for (let x = -W * 1.5; x <= W * 1.5; x += stepX)
      ctx.fillText('SAMPLE DATA', x + (Math.round(y / stepY) % 2 ? stepX / 2 : 0), y)
  ctx.restore()
  ctx.save()
  const size = Math.round(Math.min(W, H) * .2)
  ctx.translate(W, 0)
  ctx.rotate(Math.PI / 4)
  const band = Math.round(size * .3)
  ctx.fillStyle = T.hazard
  ctx.fillRect(-size * 1.6, size * .62, size * 3.2, band)
  ctx.fillStyle = '#16130a'
  font(ctx, Math.round(band * .7), 'display')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('SAMPLE DATA', 0, size * .62 + band * .56)
  ctx.restore()
}
