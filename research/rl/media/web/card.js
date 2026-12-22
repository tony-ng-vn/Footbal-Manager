// Result card: the question, the two numbers, the interval, the verdict and
// how much football was simulated to get there.
import { T, font, fit, block, wrap, rr, safe, ground, curtain, clamp, lerp, ease, ramp, compact } from './theme.js'
import { normalise, verdictChip, verdictColour } from './verdict.js'

const digits = v => Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : 2
const value = (v, unit) => {
  const text = Math.abs(v) >= 1000 ? compact(v) : v.toFixed(digits(v)).replace(/(\.\d)0$/, '$1')
  return text.replace('-', '−') + (unit === '%' ? '%' : '')
}
const delta = (v, unit) => (v > 0 ? '+' : '') + value(v, unit)
function duration(minutes) {
  if (minutes >= 60 * 24 * 3) return [compact(minutes / 1440), 'days of football']
  if (minutes >= 180) return [compact(minutes / 60), 'hours of football']
  return [compact(minutes), 'minutes of football']
}

export function cardScene(ctx, spec) {
  const { width: W, height: H, fps, results: r } = spec
  const h = r.headline, verdict = normalise(h.verdict)
  const wide = W / H > 1.3, tall = H / W > 1.5
  const S = safe(W, H)
  const frames = Math.max(1, Math.round((spec.seconds ?? 3) * fps))
  const unit = h.unit && h.unit !== '%' ? ' ' + h.unit : ''
  // Which direction helps: stated, or read from a decisive verdict.
  const up = h.higherIsBetter ?? (verdict === 'win' ? h.delta >= 0 : verdict === 'loss' ? h.delta <= 0 : true)
  const sims = r.simulations ?? {}
  const [simValue, simLabel] = duration(sims.simulatedMinutes ?? 0)
  const stats = [
    sims.games !== undefined && [compact(sims.games), sims.gamesLabel],
    sims.simulatedMinutes !== undefined && [simValue, simLabel],
    sims.decisions !== undefined && [compact(sims.decisions), 'player decisions'],
    sims.cpuHours !== undefined && [compact(sims.cpuHours), 'CPU hours'],
  ].filter(Boolean)

  function strip(x, y, w, a) {
    // The difference on its own axis: zero is "no change", the bar is the
    // 95% interval, the dot is the estimate.
    const [lo, hi] = h.ci95 ?? [h.delta, h.delta]
    const reach = Math.max(Math.abs(lo), Math.abs(hi), Math.abs(h.delta)) * 1.35 || 1
    const X = v => x + w / 2 + v / reach * (w / 2)
    const cy = y + 46
    ctx.save()
    ctx.globalAlpha = a
    ctx.strokeStyle = T.rule
    ctx.lineWidth = 2
    ctx.beginPath(); ctx.moveTo(x, cy); ctx.lineTo(x + w, cy); ctx.stroke()
    ctx.strokeStyle = T.hand
    ctx.lineWidth = 3
    ctx.setLineDash([10, 7])
    ctx.beginPath(); ctx.moveTo(X(0), cy - 40); ctx.lineTo(X(0), cy + 40); ctx.stroke()
    ctx.setLineDash([])
    const k = ease.out(ramp(a, .2, 1))
    const colour = verdictColour(verdict)
    ctx.strokeStyle = colour
    ctx.lineWidth = 12
    ctx.lineCap = 'round'
    ctx.beginPath(); ctx.moveTo(X(lerp(h.delta, lo, k)), cy); ctx.lineTo(X(lerp(h.delta, hi, k)), cy); ctx.stroke()
    ctx.beginPath(); ctx.arc(X(h.delta), cy, 17, 0, Math.PI * 2)
    ctx.fillStyle = colour; ctx.fill()
    ctx.lineWidth = 5; ctx.strokeStyle = T.night; ctx.stroke()
    font(ctx, 26, 'label', 600)
    ctx.textBaseline = 'top'
    ctx.fillStyle = T.dim
    ctx.textAlign = X(0) < x + 90 ? 'left' : X(0) > x + w - 90 ? 'right' : 'center'
    ctx.fillText('no change', X(0), cy + 50)
    ctx.textAlign = 'left'
    ctx.fillStyle = T.faint
    ctx.fillText(up ? 'hand-written better' : (h.candidateLabel ? 'change better' : 'learned better'), x, cy + 86)
    ctx.textAlign = 'right'
    ctx.fillText(up ? (h.candidateLabel ? 'change better' : 'learned better') : 'hand-written better', x + w, cy + 86)
    ctx.restore()
    return 132
  }

  function pair(x, y, w, a) {
    // The two measured values, keyed with the marks used everywhere else.
    ctx.save()
    ctx.globalAlpha = a
    const half = (w - 24) / 2
    const shown = h.shown.pair
    const cells = [['Hand-written', shown[0], false], [h.candidateLabel ?? 'Learned', shown[1], true]]
    cells.forEach(([name, text, learned], i) => {
      const cx = x + i * (half + 24)
      rr(ctx, cx, y, half, 128, 18)
      ctx.fillStyle = 'rgba(20,41,58,.9)'
      ctx.fill()
      if (learned) {
        ctx.beginPath(); ctx.arc(cx + 34, y + 36, 10, 0, Math.PI * 2); ctx.fillStyle = T.learned; ctx.fill()
      } else {
        ctx.strokeStyle = T.hand; ctx.lineWidth = 3; ctx.setLineDash([7, 5])
        ctx.beginPath(); ctx.moveTo(cx + 22, y + 36); ctx.lineTo(cx + 48, y + 36); ctx.stroke(); ctx.setLineDash([])
      }
      font(ctx, 28, 'label', 600)
      ctx.fillStyle = T.dim
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(name, cx + 60, y + 37)
      font(ctx, 62, 'number')
      ctx.fillStyle = T.chalk
      ctx.textBaseline = 'alphabetic'
      ctx.fillText(text, cx + 22, y + 108)
    })
    ctx.restore()
    return 128
  }

  function counts(x, y, w, a) {
    ctx.save()
    ctx.globalAlpha = a
    const n = stats.length || 1, cell = w / n
    stats.forEach(([big, label], i) => {
      const cx = x + i * cell
      if (i) {
        ctx.strokeStyle = T.rule; ctx.lineWidth = 2
        ctx.beginPath(); ctx.moveTo(cx - 8, y + 6); ctx.lineTo(cx - 8, y + 92); ctx.stroke()
      }
      fit(ctx, big, cell - 28, 60, 'number')
      ctx.fillStyle = T.chalk
      ctx.textAlign = 'left'
      ctx.textBaseline = 'alphabetic'
      ctx.fillText(big, cx + (i ? 12 : 0), y + 54)
      fit(ctx, label, cell - 28, 25, 'label', 600)
      ctx.fillStyle = T.dim
      ctx.fillText(label, cx + (i ? 12 : 0), y + 90)
    })
    ctx.restore()
    return 96
  }

  // The headline at type scale s. The number has its line to itself; its unit
  // sits beside it when that fits and wraps underneath when it does not, so a
  // unit of any length stays on the card. The interval line repeats a short
  // unit and leaves a long one to the line above.
  function headlineBox(w, s) {
    const big = delta(h.delta, h.unit), words = unit.trim()
    const px = fit(ctx, big, w, (wide ? 150 : 168) * s, 'number')
    const bw = ctx.measureText(big).width
    font(ctx, px * .36, 'label', 700)
    const inline = !words || bw + 16 + ctx.measureText(words).width <= w
    const under = inline ? undefined
      : block(ctx, words, 0, 0, w, Math.max(26, 34 * s), { kind: 'label', weight: 700, maxLines: 3, min: 22, measure: true })
    let interval
    if (h.ci95) {
      interval = `95% interval ${h.shown.interval.join(' to ')}`
      font(ctx, 30, 'label', 600)
      if (inline && ctx.measureText(interval + unit).width <= w) interval += unit
    }
    return { big, words, px, bw, inline, under, interval, height: 44 + px * .86 + (under ? px * .06 + under.height + 8 : 0) + 14 + (interval ? 44 : 0) }
  }

  function headline(x, y, w, a, box) {
    ctx.save()
    ctx.globalAlpha = a
    font(ctx, 30, 'label', 600)
    ctx.fillStyle = T.dim
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    const name = (h.metricName ?? h.metric) + (h.sampleNote ? ', ' + h.sampleNote : h.n ? ', n = ' + compact(h.n) : '')
    fit(ctx, name, w, 30, 'label', 600)
    ctx.fillText(name, x, y)
    font(ctx, box.px, 'number')
    ctx.fillStyle = T.chalk
    ctx.textBaseline = 'alphabetic'
    ctx.fillText(box.big, x, y + 44 + box.px * .78)
    let used = 44 + box.px * .86
    if (box.words && box.inline) {
      font(ctx, box.px * .36, 'label', 700)
      ctx.fillStyle = T.dim
      ctx.fillText(box.words, x + box.bw + 16, y + 44 + box.px * .78)
    } else if (box.under) {
      used += box.px * .06
      block(ctx, box.words, x, y + used, w, box.under.px, { kind: 'label', weight: 700, maxLines: 3, min: box.under.px, color: T.dim })
      used += box.under.height + 8
    }
    used += 14
    if (box.interval) {
      font(ctx, 30, 'label', 600)
      ctx.fillStyle = T.dim
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      ctx.fillText(box.interval, x, y + used + 4)
      used += 44
    }
    ctx.restore()
    return used
  }

  // The card is laid out once. Long questions and long units are given room
  // by stepping the display type down until the measurement and the counts
  // under it both fit.
  const x = S.x + (tall ? 0 : 8), top = S.y + (tall ? 0 : 10)
  const colW = wide ? S.w * .46 : S.w - (tall ? 0 : 16)
  const rx = wide ? S.x + S.w * .54 : x, rw = wide ? S.w * .46 - 8 : colW
  const chipH = wide ? 76 : 82
  const footY = S.y + S.h - (tall ? 0 : 8), countsY = footY - 96 - 44
  const question = { kind: 'display', maxLines: wide ? 5 : 4, leading: 1.02 }
  function layout(s) {
    const qPx = (wide ? 72 : tall ? 84 : 76) * s
    const q = block(ctx, r.question ?? '', 0, 0, colW - (wide || tall ? 0 : 60), qPx, { ...question, min: Math.min(44, qPx), measure: true })
    const afterChip = top + 52 + q.height + 34 + chipH + 44
    const box = headlineBox(rw, s)
    const start = wide ? top + 52 : afterChip
    const end = start + box.height + 26 + 132 + 34 + 128
    return { qPx, q, afterChip, box, start, end, fits: end + 30 <= (stats.length ? countsY - 24 : footY - 30) }
  }
  const L = [1, .92, .84, .76, .68, .6].map(layout).find(l => l.fits) ?? layout(.6)

  // What was expected against what happened, most recent attempts: as many
  // as stay whole and readable in the room left, all in one type size.
  const attempts = (r.iterations ?? []).slice(-2)
  const triesLimit = S.y + S.h - 96 - 44 - 60
  function triesBox() {
    const rows = list => list.flatMap(it => [['Expected', it.expected, T.dim], ['Observed', it.observed, T.chalk]])
    for (const [count, px] of [[2, 28], [2, 25], [1, 28], [1, 25], [2, 22], [1, 22], [1, 20]]) {
      if (attempts.length < count) continue
      const list = attempts.slice(-count)
      font(ctx, px, 'label', 600)
      const lines = rows(list).map(([, text]) => wrap(ctx, String(text ?? ''), colW - 130).length)
      const height = lines.reduce((sum, n) => sum + (n - 1) * px * 1.22 + px + 10, 0) + 16 * list.length
      if (lines.every(n => n <= 3) && L.afterChip + height <= triesLimit) return { rows: rows(list), px, pairs: list.length }
    }
    return undefined
  }
  const tries = wide && attempts.length ? triesBox() : undefined

  function draw(i) {
    const o = i / fps
    // The last frame is the finished card, so a still and the video agree.
    const t = frames === 1 ? 9 : o
    const a = (from, to) => ease.out(ramp(t, from, to))
    ground(ctx, W, H)
    // Left or top: what was asked, and how it came out.
    let y = top
    font(ctx, 30, 'label', 700)
    ctx.fillStyle = T.learned
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    const kicker = r.title ?? r.experiment ?? ''
    fit(ctx, kicker, colW - (tall || wide ? 0 : 170), 30, 'label', 700)
    ctx.fillStyle = T.dim
    ctx.fillText(kicker, x, y)
    y += 52
    const q = block(ctx, r.question ?? '', x, y, colW - (wide || tall ? 0 : 60), L.qPx, { ...question, min: Math.min(44, L.qPx) })
    y += q.height + 34
    ctx.save()
    ctx.globalAlpha = a(.25, .6)
    const words = h.verdictText ? { [verdict]: h.verdictText } : undefined
  const chipW = verdictChip(ctx, verdict, x, y, { h: chipH, maxWidth: colW, ...(words ? { words } : {}) })
    // What a reader must know before repeating the headline, beside the verdict.
    const room = colW - chipW - 28
    if (r.caveat && room >= 220) {
      const say = { kind: 'label', weight: 600, color: T.dim, maxLines: 3, min: 20 }
      const size = block(ctx, r.caveat, 0, 0, room, 26, { ...say, measure: true })
      block(ctx, r.caveat, x + chipW + 28, y + Math.max(0, (chipH - size.height) / 2), room, 26, say)
    }
    ctx.restore()
    y += chipH + 44
    if (tries) {
      ctx.save()
      ctx.globalAlpha = a(.8, 1.2)
      tries.rows.forEach(([key, text, colour], k) => {
        font(ctx, 26, 'label', 700)
        ctx.fillStyle = T.faint
        ctx.textAlign = 'left'
        ctx.textBaseline = 'top'
        ctx.fillText(key, x, y + 3)
        y += block(ctx, String(text ?? ''), x + 130, y, colW - 130, tries.px, { kind: 'label', weight: 600, color: colour, maxLines: 3, min: tries.px }).height + 10
        if (k % 2) y += 16
      })
      ctx.restore()
    }
    // Right or below: the measurement.
    let ry = L.start
    ry += headline(rx, ry, rw, a(.35, .7), L.box) + 26
    ry += strip(rx, ry, rw, a(.5, 1.1)) + 34
    ry += pair(rx, ry, rw, a(.7, 1.1)) + 30
    if (stats.length && (wide || countsY - 24 >= ry)) {
      ctx.strokeStyle = T.rule
      ctx.lineWidth = 2
      ctx.globalAlpha = a(.9, 1.3)
      ctx.beginPath(); ctx.moveTo(x, countsY - 24); ctx.lineTo(S.x + S.w - (tall ? 0 : 8), countsY - 24); ctx.stroke()
      ctx.globalAlpha = 1
      counts(x, countsY, S.w - (tall ? 0 : 16), a(.9, 1.3))
    }
    font(ctx, 24, 'label', 600)
    ctx.fillStyle = T.faint
    ctx.textAlign = 'left'
    ctx.textBaseline = 'bottom'
    const foot = [r.branch, 'same seeds and physical limits for both players'].filter(Boolean).join('   ')
    fit(ctx, foot, S.w - 16, 24, 'label', 600)
    ctx.fillText(foot, x, footY)
    if (frames > 1) curtain(ctx, W, H, i, frames, fps)
  }

  return { frames, draw, info: { verdict, scale: L.qPx / (wide ? 72 : tall ? 84 : 76), unitUnder: !!L.box.under, attempts: tries?.pairs ?? 0, fits: L.fits } }
}
