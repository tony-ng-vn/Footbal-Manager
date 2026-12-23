// One way to say how a comparison came out, shared by the ladder and the
// result card. Shape and words carry the meaning as well as colour.
import { T, font, fit, rr } from './theme.js'

// An interval that excludes zero is a win or a loss. Anything else is not a result.
export function verdictOf(delta, [lo, hi]) {
  return lo > 0 ? 'win' : hi < 0 ? 'loss' : 'nil'
}
export const normalise = v => v === 'null' || v === 'nil' || v === undefined || v === null ? 'nil' : v === 'win' ? 'win' : v === 'loss' ? 'loss' : 'nil'

const styles = {
  win: { bg: T.win, fg: '#062414', stroke: null },
  loss: { bg: T.loss, fg: '#2a0703', stroke: null },
  nil: { bg: null, fg: T.nil, stroke: T.nil },
}
const defaults = { win: 'Learned policy wins', nil: 'No clear difference', loss: 'Hand-written wins' }

export function verdictColour(v) {
  return v === 'win' ? T.win : v === 'loss' ? T.loss : T.nil
}

// Filled with an up arrow, outlined with an equals sign, filled with a down arrow.
export function verdictChip(ctx, verdict, x, y, { h = 64, maxWidth = Infinity, words = defaults, align = 'left' } = {}) {
  const v = normalise(verdict), st = styles[v], text = words[v] ?? defaults[v]
  const icon = h * .36, padX = h * .42, gap = h * .28
  const px = fit(ctx, text, maxWidth - 2 * padX - icon - gap, h * .56, 'display', 700, h * .3)
  const w = ctx.measureText(text).width + 2 * padX + icon + gap
  const left = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x
  rr(ctx, left, y, w, h, h / 2)
  if (st.bg) { ctx.fillStyle = st.bg; ctx.fill() }
  if (st.stroke) { ctx.strokeStyle = st.stroke; ctx.lineWidth = Math.max(3, h * .06); ctx.stroke() }
  ctx.fillStyle = st.fg
  const ix = left + padX, cy = y + h / 2
  ctx.beginPath()
  if (v === 'win') { ctx.moveTo(ix + icon / 2, cy - icon * .46); ctx.lineTo(ix + icon, cy + icon * .42); ctx.lineTo(ix, cy + icon * .42) }
  else if (v === 'loss') { ctx.moveTo(ix + icon / 2, cy + icon * .46); ctx.lineTo(ix + icon, cy - icon * .42); ctx.lineTo(ix, cy - icon * .42) }
  else { ctx.rect(ix, cy - icon * .34, icon, icon * .2); ctx.rect(ix, cy + icon * .14, icon, icon * .2) }
  ctx.closePath()
  ctx.fill()
  font(ctx, px, 'display', 700)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, ix + icon + gap, cy + px * .09)
  return w
}
