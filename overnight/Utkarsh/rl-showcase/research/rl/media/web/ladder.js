// Ladder climb: a rating against training, drawn on over time, with a rank
// table that reorders as the learner passes each fixed opponent. The rating
// is Elo unless the ladder names another measure. The picture follows the
// numbers: a flat or falling ladder is drawn flat or falling.
import { T, font, fit, block, chip, rr, safe, ground, curtain, clamp, lerp, ease, ramp, compact, signed, tapeReach } from './theme.js'
import { verdictOf, verdictChip } from './verdict.js'

// A round stride for axis ticks. An index axis (generations) only takes whole ones.
function niceStep(span, target, whole = false) {
  const raw = span / target, mag = 10 ** Math.floor(Math.log10(raw))
  const step = (whole ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]).map(m => m * mag).find(s => s >= raw) ?? 10 * mag
  return whole ? Math.max(1, Math.round(step)) : step
}

export function ladderScene(ctx, spec) {
  const { width: W, height: H, fps, ladder } = spec
  const S = safe(W, H)
  const tall = H / W > 1.5, wide = W / H > 1.3
  // `metric` names what the elo, lo and hi fields hold when that is not Elo.
  // The numbers are read the same way; the words and the scale follow the measure.
  const stated = typeof ladder.metric === 'string' ? ladder.metric.trim() : ''
  const metric = stated && !/^elo$/i.test(stated) ? stated : undefined
  const unit = metric ?? 'Elo'
  // One line through training. Where several entries share a step (a league
  // generation), the line takes the designated final, else the best of them,
  // and the others stay on the chart as dots.
  const trained = ladder.entries.filter(e => e.kind === 'checkpoint' || e.kind === 'final')
  const byStep = new Map()
  for (const e of trained) byStep.set(e.step, [...(byStep.get(e.step) ?? []), e])
  const climb = [...byStep.entries()].sort((a, b) => a[0] - b[0])
    .map(([, group]) => group.find(e => e.kind === 'final') ?? group.reduce((a, b) => b.elo > a.elo ? b : a))
  const others = trained.filter(e => !climb.includes(e))
  const fixed = ladder.entries.filter(e => e.kind === 'baseline' || e.kind === 'opponent')
  // Everything is read against the baseline entry: where it stands and how sure that is.
  let base = fixed.find(e => e.kind === 'baseline')
  if (!base) {
    const at = ladder.anchor?.elo ?? 1000
    fixed.push(base = { id: 'baseline', label: 'Hand-written', kind: 'baseline', elo: at, lo: at, hi: at })
  }
  const anchor = base.elo, baseLo = base.lo ?? base.elo, baseHi = base.hi ?? base.elo
  if (!climb.length) throw new Error('This ladder has no checkpoints to draw.')
  // Elo is read in whole points. Another measure keeps the decimals its range needs.
  const all = [...climb, ...fixed]
  const least = Math.min(...all.map(e => e.lo ?? e.elo), ...others.map(e => e.elo)), most = Math.max(...all.map(e => e.hi ?? e.elo), ...others.map(e => e.elo))
  const places = !metric || most - least >= 30 ? 0 : most - least >= 3 ? 1 : 2
  const plain = (v, d = places) => { const t = v.toFixed(d); return (Number(t) === 0 ? t.replace('-', '') : t).replace('-', '−') }
  const gap = v => signed(Number(v.toFixed(places)), places)
  // Past a handful of opponents, names on every line would collide: keep the
  // baseline and the extremes named, and mark the rest as rungs on a rail.
  const dense = fixed.length > 6
  // The policy that was kept is the entry marked final. Training may have
  // gone on past it: those later checkpoints stay on the chart, fainter, but
  // the ball, the number, the verdict and the table row all rest on the final.
  const last = climb.at(-1), first = climb[0]
  const final = [...climb].reverse().find(e => e.kind === 'final') ?? last
  const tail = final !== last
  const peak = climb.reduce((a, b) => b.elo > a.elo ? b : a)
  // Ahead only when the final interval clears the baseline's own. An Elo baseline is a fixed point.
  const outcome = verdictOf(final.elo - anchor, [(final.lo ?? final.elo) - baseHi, (final.hi ?? final.elo) - baseLo])
  const notable = metric ? (most - least) * .025 : 5

  // Time: axes arrive, the line climbs at a constant rate in training
  // steps, then the result holds.
  const intro = .9, hold = spec.hold ?? 3.2
  const run = spec.seconds ?? (climb.length === 1 ? 1.4 : clamp(climb.length * .62, 4.5, 8.5))
  const frames = Math.round((intro + run + hold) * fps)
  const x0 = first.step, x1 = Math.max(last.step, x0 + 1)
  // An index axis counts generations or iterations; the other kind counts training steps.
  const whole = climb.every(c => Number.isInteger(c.step)) && x1 - x0 <= 500
  const progress = o => { const u = clamp((o - intro) / run); return .8 * u + .2 * ease.inOut(u) }
  // The line read at any step, between the two checkpoints around it.
  function lineAt(step) {
    let i = climb.findIndex(c => c.step >= step)
    if (i <= 0) i = Math.min(1, climb.length - 1)
    const a = climb[Math.max(0, i - 1)], b = climb[i]
    const u = b.step > a.step ? clamp((step - a.step) / (b.step - a.step)) : 1
    return { step, elo: lerp(a.elo, b.elo, u), lo: lerp(a.lo ?? a.elo, b.lo ?? b.elo, u), hi: lerp(a.hi ?? a.elo, b.hi ?? b.elo, u),
      passed: u >= 1 ? i : i - 1, label: (u > .5 ? b : a).label, near: (u > .5 ? b : a).step }
  }
  // The line is drawn as far as `sweep`. The ball rides its tip and stops at the final entry.
  function learner(p) {
    const sweep = lerp(x0, x1, p)
    return { ...lineAt(Math.min(sweep, final.step)), sweep, parked: tail && sweep >= final.step }
  }

  // Rank per frame, then a short moving average so a row slides past its neighbour.
  const rows = [...fixed.map(e => ({ ...e })), { id: '__learner', label: ladder.learnerLabel ?? 'Learned policy', kind: 'learner' }]
  const ranks = rows.map(() => new Float32Array(frames))
  for (let i = 0; i < frames; i++) {
    const now = learner(progress(i / fps))
    const elos = rows.map(r => r.kind === 'learner' ? now.elo : r.elo)
    const order = rows.map((_, k) => k).sort((a, b) => elos[b] - elos[a] || a - b)
    order.forEach((k, rank) => { ranks[k][i] = rank })
  }
  const window = Math.round(.4 * fps)
  const slide = ranks.map(r => {
    const out = new Float32Array(frames)
    let sum = 0
    for (let i = 0; i < frames; i++) {
      sum += r[i]
      if (i >= window) sum -= r[i - window]
      out[i] = sum / Math.min(i + 1, window)
    }
    return out
  })

  // Layout.
  const titlePx = tall ? 70 : wide ? 54 : 56
  const col = wide ? { x: S.x, w: S.w * .37 } : { x: S.x, w: S.w }
  const heading = ladder.title ?? (metric ? 'Training ladder' : 'Elo ladder')
  const xName = ladder.xLabel || 'Training steps'
  const titleBox = block(ctx, heading, 0, 0, col.w - (tall ? 0 : wide ? 0 : 140), titlePx, { kind: 'display', maxLines: 2, leading: 1.0, measure: true })
  const subY = S.y + titleBox.height + 10
  const subPx = tall ? 32 : 26
  // Beside the number: how far it stands from the baseline. "+7 Elo vs
  // hand-written" is one line. A longer measure takes its own line, or two,
  // above "vs hand-written", and the chart starts lower to make the room.
  const big = tall ? 150 : wide ? 128 : 104, line = tall ? 40 : 30
  font(ctx, big, 'number')
  const numW = Math.max(ctx.measureText('0000').width, ...climb.map(c => ctx.measureText(plain(c.elo)).width))
  const readX = col.x + numW + 26, readW = col.x + col.w - readX
  const against = 'vs hand-written'
  const moved = climb.map(c => `${gap(c.elo - anchor)} ${unit}`).reduce((a, b) => b.length > a.length ? b : a)
  font(ctx, line, 'label', 700)
  const head = { split: ctx.measureText(`${moved} ${against}`).width > readW * 1.12, px: line, height: line }
  if (head.split) {
    // The measure keeps to one line while that costs it under a quarter of its size.
    const px = fit(ctx, moved, readW, line, 'label', 700, line * .78)
    const own = ctx.measureText(moved).width <= readW ? { px, height: px }
      : block(ctx, moved, 0, 0, readW, line, { kind: 'label', weight: 700, maxLines: 2, min: line * .7, leading: 1.08, measure: true })
    Object.assign(head, { px: own.px, height: own.height + own.px * 1.14 })
  }
  const readY = subY + subPx + (tall ? 30 : 18), readH = (tall ? 190 : wide ? 170 : 132) + head.height - line
  // A long table shows its top rows, the learner wherever it stands, and how
  // many rows are not shown.
  const slots = Math.min(rows.length, tall ? 8 : wide ? 12 : 5), windowed = rows.length > slots, top = slots - 2
  const rowH = clamp((tall ? 400 : wide ? 560 : 270) / slots, 40, tall ? 80 : 62)
  const tableH = slots * rowH
  const rail = dense ? 40 : 0
  const plot = wide
    ? { x: S.x + S.w * .43 + 70, y: S.y + 34, w: S.w * .57 - 70 - 16 - rail, h: S.h - 34 - 76 }
    : { x: S.x + 78, y: readY + readH + 26, w: S.w - 78 - 14 - rail, h: 0 }
  const tableY = wide ? readY + readH + 24 : (tall ? S.y + S.h + 40 : S.y + S.h) - tableH
  if (!wide) plot.h = tableY - 86 - plot.y
  const table = { x: col.x, y: tableY, w: col.w, h: tableH }

  // Scales. A minimum span keeps rating noise from looking like a mountain:
  // 200 Elo, or a tenth of the size of another measure.
  let lo = least, hi = most
  const narrow = metric ? Math.max(Math.abs(lo), Math.abs(hi)) * .1 || 1 : 200
  if (hi - lo < narrow) { const mid = (hi + lo) / 2; lo = mid - narrow / 2; hi = mid + narrow / 2 }
  const pad = (hi - lo) * .08
  // A count or a rate is drawn from zero when zero is near, so the height of
  // the line reads as its size. Elo has no zero worth drawing.
  lo = metric && least >= 0 && least < (hi - lo) * .5 ? 0 : lo - pad
  hi += pad
  const stepY = niceStep(hi - lo, 5)
  const tickPlaces = [0, 1, 2].find(d => Math.abs(stepY * 10 ** d - Math.round(stepY * 10 ** d)) < 1e-9) ?? 3
  const X = step => plot.x + (step - x0) / (x1 - x0) * plot.w
  const Y = elo => plot.y + plot.h - (elo - lo) / (hi - lo) * plot.h
  // Ticks on an index axis sit on the checkpoints themselves while those are
  // few and far enough apart to label, else on a round whole stride.
  const stepX = niceStep(x1 - x0, wide || !tall ? 5 : 4, whole)
  const own = climb.map(c => c.step)
  const apart = Math.min(...own.slice(1).map((v, k) => X(v) - X(own[k])))
  const ticksX = whole && own.length <= 7 && !(apart < (tall ? 84 : 68)) ? own
    : Array.from({ length: Math.floor((x1 + 1e-6 - Math.ceil(x0 / stepX) * stepX) / stepX) + 1 }, (_, k) => Math.ceil(x0 / stepX) * stepX + k * stepX)

  function axes(a) {
    ctx.save()
    ctx.globalAlpha = a
    ctx.lineWidth = 1.5
    ctx.strokeStyle = T.rule
    font(ctx, tall ? 26 : 22, 'label', 600)
    ctx.fillStyle = T.dim
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'right'
    for (let v = Math.ceil(lo / stepY) * stepY; v <= hi; v += stepY) {
      ctx.beginPath(); ctx.moveTo(plot.x, Y(v)); ctx.lineTo(plot.x + plot.w, Y(v)); ctx.stroke()
      ctx.fillText(plain(v, tickPlaces), plot.x - 14, Y(v) + 1)
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    for (const v of ticksX) {
      const x = X(v)
      ctx.beginPath(); ctx.moveTo(x, plot.y + plot.h); ctx.lineTo(x, plot.y + plot.h + 8); ctx.stroke()
      ctx.textAlign = x > plot.x + plot.w - 30 ? 'right' : x < plot.x + 30 ? 'left' : 'center'
      ctx.fillText(compact(v), x > plot.x + plot.w - 30 ? plot.x + plot.w : x, plot.y + plot.h + 14)
    }
    ctx.textAlign = 'left'
    ctx.fillStyle = T.faint
    fit(ctx, xName, plot.w, tall ? 26 : 22, 'label', 600)
    ctx.fillText(xName, plot.x, plot.y + plot.h + (tall ? 48 : 42))
    ctx.textAlign = 'left'
    ctx.textBaseline = 'bottom'
    const axisName = metric ? metric[0].toUpperCase() + metric.slice(1) : 'Elo'
    fit(ctx, axisName, plot.w + 60, tall ? 26 : 22, 'label', 600)
    ctx.fillText(axisName, plot.x - 60, plot.y - 10)
    ctx.restore()
  }

  // Reference lines carry their own name. Each name takes the first spot
  // along its line that is clear of the curve, of the other names and of
  // the other lines: right end, left end, then in between, above the line
  // or below it. With no clear spot it takes the one that covers least of
  // the learner's band, never the line or a dot. A name with no such spot is
  // left out; the line and the table still say where that entry stands.
  const refs = fixed.map(e => ({ ...e })).sort((a, b) => b.elo - a.elo)
  const refPx = tall ? 27 : 22
  const opponents = refs.filter(r => r.kind !== 'baseline')
  const named = (dense ? [refs.find(r => r.kind === 'baseline'), opponents[0], opponents.at(-1)] : [refs.find(r => r.kind === 'baseline'), ...opponents]).filter(Boolean)
  const lined = dense ? named : refs
  const placed = []
  for (const r of refs) r.y = Y(r.elo)
  // How much of the learner's band, and how many dots, pass through this box.
  const band = climb.map(c => ({ x: X(c.step), top: Y(c.hi ?? c.elo), bottom: Y(c.lo ?? c.elo), y: Y(c.elo) }))
  function overlap(box) {
    let hits = 0, line = 0
    for (let i = 0; i < band.length; i++) {
      const a = band[i], b = band[i + 1] ?? a
      if (Math.max(a.x, b.x) < box.x || Math.min(a.x, b.x) > box.x + box.w) continue
      for (let k = 0; k <= 4; k++) {
        const x = lerp(a.x, b.x, k / 4)
        if (x < box.x || x > box.x + box.w) continue
        if (lerp(a.top, b.top, k / 4) - 6 < box.y + box.h && lerp(a.bottom, b.bottom, k / 4) + 6 > box.y) hits++
        // Covering the line itself is worse than covering its band.
        const y = lerp(a.y, b.y, k / 4)
        if (y > box.y - 8 && y < box.y + box.h + 8) line++
      }
    }
    return { band: hits, line, dots: others.filter(c => { const x = X(c.step), y = Y(c.elo); return x > box.x && x < box.x + box.w && y > box.y && y < box.y + box.h }).length }
  }
  const crossed = box => { const o = overlap(box); return o.band + 4 * o.line + o.dots }
  font(ctx, refPx, 'label', 700)
  for (const r of named) {
    r.text = r.label + '  ' + plain(r.elo)
    r.w = Math.min(ctx.measureText(r.text).width, plot.w * .7)
    const h = refPx * 1.2
    let least, soft
    for (const at of [1, 0, .5, .25, .75]) {
      for (const textY of [r.y - refPx * .66, r.y + refPx * .72]) {
        const box = { x: plot.x + 10 + (plot.w - r.w - 16) * at - 8, y: textY - h / 2, w: r.w + 16, h }
        if (box.y < plot.y - refPx * .4 || box.y + box.h > plot.y + plot.h) continue
        // Sample tape crosses the top right corner: keep names out from under it.
        if (spec.sample && (W - (box.x + box.w)) + box.y < tapeReach(W, H) + 10) continue
        if (placed.some(q => q.box.x < box.x + box.w + 12 && q.box.x + q.box.w + 12 > box.x && Math.abs(q.textY - textY) < refPx * 1.25)) continue
        if (lined.some(q => q !== r && q.y > box.y - 2 && q.y < box.y + box.h + 2)) continue
        const o = overlap(box), hits = o.band + 4 * o.line + o.dots
        if (!least || hits < least.hits) least = { box, textY, hits }
        if (!o.line && !o.dots && (!soft || o.band < soft.hits)) soft = { box, textY, hits: o.band }
      }
    }
    // The baseline is always named, over the line itself where nothing else is left.
    const spot = r.kind === 'baseline' ? least : soft
    if (spot) {
      Object.assign(r, { box: spot.box, textY: spot.textY, show: true })
      placed.push(r)
    }
  }
  // With a rail, an opponent whose name found no room is left to its rung: a full line nobody can read is noise.
  for (const r of refs) r.line = lined.includes(r) && (!dense || r.show || r.kind === 'baseline')
  // Where training went on past the final entry, that point keeps a tag to
  // the end of the scene, in the spot beside the ball that covers least.
  let frozen
  if (tail) {
    const h = tall ? 40 : 34, text = 'Frozen policy'
    font(ctx, h * .62, 'label', 700)
    const w = ctx.measureText(text).width + 2 * h * .42
    const bx = X(final.step), by = Y(final.elo)
    const over = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y
    for (const [ax, centred] of [[26, 0], [-26 - w, 0], [-w / 2, 1]]) for (const dy of [-h - 22, 22]) {
      const box = { x: clamp(bx + ax, plot.x, plot.x + plot.w - w), y: clamp(by + dy, plot.y, plot.y + plot.h - h), w, h }
      if (over(box, { x: bx - 20, y: by - 20, w: 40, h: 40 })) continue
      const hits = crossed(box) + 3 * centred + 6 * placed.filter(q => over(box, q.box)).length + 3 * lined.filter(q => q.y > box.y && q.y < box.y + box.h).length
      if (!frozen || hits < frozen.hits) frozen = { ...box, hits, text }
    }
    frozen ??= { x: clamp(bx - w / 2, plot.x, plot.x + plot.w - w), y: clamp(by - h - 30, plot.y, plot.y + plot.h - h), w, h, hits: 0, text }
  }
  function references(a, now) {
    ctx.save()
    for (const r of refs) {
      const base = r.kind === 'baseline'
      const passed = now.elo > r.elo
      if (r.line) {
        ctx.globalAlpha = a * (base ? 1 : .9)
        ctx.strokeStyle = base ? T.hand : T.faint
        ctx.lineWidth = base ? 3 : 2
        ctx.setLineDash(base ? [12, 8] : [])
        ctx.beginPath(); ctx.moveTo(plot.x, r.y); ctx.lineTo(plot.x + plot.w, r.y); ctx.stroke()
        ctx.setLineDash([])
      }
      if (dense && !base) {
        // A rung on the rail for every opponent, lit once the learner is past it.
        ctx.globalAlpha = a
        ctx.strokeStyle = passed ? T.learned : T.dim
        ctx.lineWidth = 3
        ctx.lineCap = 'round'
        ctx.beginPath(); ctx.moveTo(plot.x + plot.w + 14, r.y); ctx.lineTo(plot.x + plot.w + rail - 2, r.y); ctx.stroke()
      }
    }
    if (dense) {
      ctx.globalAlpha = a
      font(ctx, tall ? 26 : 22, 'label', 600)
      ctx.fillStyle = T.faint
      ctx.textAlign = 'right'
      ctx.textBaseline = 'top'
      ctx.fillText(opponents.length + ' opponents', plot.x + plot.w + rail, plot.y + plot.h + (tall ? 48 : 42))
      ctx.strokeStyle = T.rule
      ctx.lineWidth = 2
      for (const x of [plot.x + plot.w + 14, plot.x + plot.w + rail - 2]) {
        ctx.beginPath(); ctx.moveTo(x, plot.y); ctx.lineTo(x, plot.y + plot.h); ctx.stroke()
      }
    }
    ctx.restore()
  }

  // Names go on after the curve, so the plate under each stays whole.
  function names(a, now) {
    ctx.save()
    for (const r of refs) {
      const base = r.kind === 'baseline'
      const passed = now.elo > r.elo
      if (!r.show) continue
      ctx.globalAlpha = a
      font(ctx, refPx, 'label', base ? 700 : 600)
      fit(ctx, r.text, r.w, refPx, 'label', base ? 700 : 600)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      const tx = r.box.x + 8
      ctx.fillStyle = 'rgba(13,27,38,.82)'
      rr(ctx, r.box.x, r.box.y, r.box.w, r.box.h, 6)
      ctx.fill()
      ctx.fillStyle = base ? T.chalk : passed ? T.dim : T.chalk
      ctx.fillText(r.text, tx, r.textY + 1)
    }
    ctx.restore()
  }

  const spacing = plot.w / Math.max(1, climb.length - 1)
  const cap = clamp(spacing * .3, 2.5, 7), dot = clamp(spacing * .32, 4, 8)
  function curve(p, now) {
    const upTo = now.sweep
    const point = c => ({ step: c.step, x: X(c.step), y: Y(c.elo), lo: Y(c.lo ?? c.elo), hi: Y(c.hi ?? c.elo) })
    const pts = climb.filter(c => c.step <= upTo + 1e-9).map(point)
    const tip = point(lineAt(upTo))
    if (!pts.length || tip.x > pts.at(-1).x + .01) pts.push(tip)
    const head = { x: X(now.step), y: Y(now.elo), lo: Y(now.lo), hi: Y(now.hi) }
    ctx.save()
    ctx.beginPath()
    ctx.rect(plot.x - 20, plot.y - 20, plot.w + 40, plot.h + 40)
    ctx.clip()
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    // Up to the final entry the line is solid; past it, what training did
    // next is drawn fainter and dashed.
    const kept = pts.filter(q => q.step <= final.step + 1e-9), later = pts.filter(q => q.step >= final.step - 1e-9)
    for (const [part, band, stroke, width, dash] of [[kept, .16, T.learned, 6, []], [later, .07, 'rgba(255,77,148,.5)', 4, [3, 11]]]) {
      if (part.length < 2 && part !== kept) continue
      ctx.beginPath()
      part.forEach((q, i) => i ? ctx.lineTo(q.x, q.hi) : ctx.moveTo(q.x, q.hi))
      for (let i = part.length - 1; i >= 0; i--) ctx.lineTo(part[i].x, part[i].lo)
      ctx.closePath()
      ctx.fillStyle = `rgba(255,77,148,${band})`
      ctx.fill()
      ctx.strokeStyle = stroke
      ctx.lineWidth = width
      ctx.setLineDash(dash)
      ctx.beginPath()
      part.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y))
      ctx.stroke()
      ctx.setLineDash([])
    }
    // Entries that share a step with the line's own: measured, not on the line.
    for (const c of others) {
      if (c.step > upTo + 1e-9) continue
      ctx.beginPath()
      ctx.arc(X(c.step), Y(c.elo), Math.max(3, dot * .7), 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255,77,148,.38)'
      ctx.fill()
    }
    // Measured checkpoints, with their intervals. Close-packed points get
    // smaller marks so neighbours stay apart.
    for (const c of climb) {
      if (c.step > upTo + 1e-9) break
      const x = X(c.step), after = c.step > final.step
      ctx.globalAlpha = after ? .5 : 1
      ctx.strokeStyle = 'rgba(255,77,148,.7)'
      ctx.lineWidth = cap < 5 ? 1.5 : 2.5
      ctx.beginPath()
      ctx.moveTo(x, Y(c.hi ?? c.elo)); ctx.lineTo(x, Y(c.lo ?? c.elo))
      ctx.moveTo(x - cap, Y(c.hi ?? c.elo)); ctx.lineTo(x + cap, Y(c.hi ?? c.elo))
      ctx.moveTo(x - cap, Y(c.lo ?? c.elo)); ctx.lineTo(x + cap, Y(c.lo ?? c.elo))
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, Y(c.elo), dot, 0, Math.PI * 2)
      ctx.fillStyle = T.learned
      ctx.fill()
      ctx.lineWidth = dot < 6 ? 2 : 3
      ctx.strokeStyle = T.night
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    // The climber: a match ball at the head of the line.
    const glow = ctx.createRadialGradient(head.x, head.y, 4, head.x, head.y, 46)
    glow.addColorStop(0, 'rgba(255,77,148,.55)')
    glow.addColorStop(1, 'rgba(255,77,148,0)')
    ctx.fillStyle = glow
    ctx.beginPath(); ctx.arc(head.x, head.y, 46, 0, Math.PI * 2); ctx.fill()
    ctx.beginPath(); ctx.arc(head.x, head.y, 15, 0, Math.PI * 2)
    ctx.fillStyle = '#fff'; ctx.fill()
    ctx.lineWidth = 4; ctx.strokeStyle = '#0b161d'; ctx.stroke()
    ctx.beginPath(); ctx.arc(head.x, head.y, 4.6, 0, Math.PI * 2)
    ctx.fillStyle = '#0b161d'; ctx.fill()
    ctx.restore()
    return head
  }

  // "1.2M training steps" for a count, "Generation 12" for an index. In a
  // sentence the label drops an aside in brackets, and its capital unless it
  // opens with an acronym.
  const said = xName.replace(/\s*\([^)]*\)\s*$/, '') || xName
  const lower = text => /^[A-Z]{2,}\b/.test(text) ? text : text[0].toLowerCase() + text.slice(1)
  const where = step => /s$/.test(said)
    ? compact(whole ? Math.round(step) : Math.round(step / (x1 - x0) * 100) / 100 * (x1 - x0)) + ' ' + lower(said)
    : said + ' ' + compact(whole ? Math.round(step) : Math.round(step * 10) / 10)
  // What an entry's `games` count: games, unless the ladder says otherwise. A
  // ladder in another measure has to say, since its trials may not be games.
  const counted = ladder.gamesLabel ?? (metric ? undefined : 'games')
  function readout(now, o, done) {
    const x = col.x, y = readY
    font(ctx, big, 'number')
    ctx.fillStyle = T.chalk
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    const value = plain(done ? final.elo : now.elo)
    ctx.fillText(value, x, y + big * .8)
    const rx = readX, rw = readW
    const moved = `${gap((done ? final.elo : now.elo) - anchor)} ${unit}`
    ctx.textBaseline = 'top'
    if (head.split) {
      const own = block(ctx, moved, rx, y + 6, rw, head.px, { kind: 'label', weight: 700, maxLines: 2, min: head.px, leading: 1.08 })
      font(ctx, head.px, 'label', 700)
      ctx.fillStyle = T.chalk
      ctx.textBaseline = 'top'
      ctx.fillText(against, rx, y + 6 + own.height + head.px * .14)
    } else {
      const text = `${moved} ${against}`
      fit(ctx, text, rw, line, 'label', 700)
      ctx.fillStyle = T.chalk
      ctx.fillText(text, rx, y + 6)
    }
    // Next line: where the ball is during the climb, the interval once it
    // stops. Against a fixed baseline the interval is of the difference;
    // against a measured one it is the final entry's own.
    const fixedBase = baseHi - baseLo < 1e-9
    const ends = [final.lo ?? final.elo, final.hi ?? final.elo]
    let note = fixedBase ? `95% interval ${gap(ends[0] - anchor)} to ${gap(ends[1] - anchor)}` : `95% interval ${plain(ends[0])} to ${plain(ends[1])}`
    if (final.games && counted) note += `, ${compact(final.games)} ${counted}`
    if (peak.id !== final.id && peak.elo - final.elo > notable)
      note += `. Peak ${plain(peak.elo)} at ${/s$/.test(said) ? compact(peak.step) : lower(said) + ' ' + compact(peak.step)}`
    // On an index axis the line names the checkpoint the chip names, never a generation in between.
    const at = done ? note : where(whole ? now.near : now.step)
    // The wide layout has a narrow column and room under it: a long note
    // takes a second line there instead of shrinking.
    const noteY = y + 6 + head.height + line * .2
    let extra = 0
    font(ctx, line * .78, 'label', 600)
    if (wide && ctx.measureText(at).width > rw) {
      extra = block(ctx, at, rx, noteY, rw, line * .78, { kind: 'label', weight: 600, color: T.dim, maxLines: 2, min: line * .5, leading: 1.16 }).height - line * .78
    } else {
      fit(ctx, at, rw, line * .78, 'label', 600, line * .5)
      ctx.fillStyle = T.dim
      ctx.textBaseline = 'top'
      ctx.fillText(at, rx, noteY)
    }
    if (done) {
      const k = ease.back(ramp(o, intro + run + .1, intro + run + .6))
      ctx.save()
      ctx.globalAlpha = clamp(k)
      verdictChip(ctx, outcome, rx, noteY + line * 1.1 + Math.max(0, extra), { h: tall ? 62 : 46, maxWidth: rw,
        words: { win: 'Ahead of the baseline', nil: 'No clear difference', loss: 'Behind the baseline' } })
      ctx.restore()
    }
  }

  function rankTable(i, now, a) {
    const o = i / fps
    ctx.save()
    ctx.globalAlpha = a
    const px = rowH * .5
    // The learner's row is drawn last on an opaque plate, so a row it is
    // passing slides underneath instead of printing through.
    const mine = slide[rows.length - 1][i]
    // While the learner stands below the shown rows it holds the last slot,
    // and the line above it counts the rows left out.
    const pinned = Math.min(mine, top + 1), cut = top - .5 + clamp(top + 1 - mine)
    if (windowed) {
      const y = table.y + clamp(2 * top + 1 - pinned, top, top + 1) * rowH
      font(ctx, px * .78, 'label', 600)
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = T.faint
      ctx.fillText(`+ ${rows.length - top - 1} more not shown`, table.x + px * 1.5 + 42, y + rowH / 2 + 1)
    }
    rows.forEach((r, k) => {
      const me = r.kind === 'learner', base = r.kind === 'baseline'
      const slot = !windowed ? slide[k][i] : me ? pinned : slide[k][i]
      const visible = !windowed || me ? 1 : clamp(cut + .5 - slide[k][i])
      if (visible <= 0) return
      ctx.globalAlpha = a * visible
      const y = table.y + slot * rowH
      const elo = me ? now.elo : r.elo
      if (me) {
        rr(ctx, table.x - 12, y + 3, table.w + 24, rowH - 6, 12)
        ctx.fillStyle = '#3a2038'
        ctx.fill()
        ctx.strokeStyle = T.learned
        ctx.lineWidth = 2.5
        ctx.stroke()
      }
      const cy = y + rowH / 2
      font(ctx, px, 'number')
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'
      ctx.fillStyle = me ? T.chalk : T.faint
      ctx.fillText(String(Math.round(ranks[k][i]) + 1), table.x + 4, cy + 2)
      // Key: the same mark the chart uses for this entry.
      const kx = table.x + px * 1.5
      if (me) {
        ctx.beginPath(); ctx.arc(kx + 14, cy, 9, 0, Math.PI * 2); ctx.fillStyle = T.learned; ctx.fill()
      } else {
        ctx.strokeStyle = base ? T.hand : T.faint
        ctx.lineWidth = base ? 3 : 2
        ctx.setLineDash(base ? [7, 5] : [])
        ctx.beginPath(); ctx.moveTo(kx, cy); ctx.lineTo(kx + 28, cy); ctx.stroke()
        ctx.setLineDash([])
      }
      const half = me ? (now.hi - now.lo) / 2 : ((r.hi ?? r.elo) - (r.lo ?? r.elo)) / 2
      font(ctx, px * .72, 'label', 600)
      const pm = half > .5 * 10 ** -places ? '±' + plain(half) : ''
      const pmW = ctx.measureText('±000').width
      ctx.textAlign = 'right'
      ctx.fillStyle = T.faint
      ctx.fillText(pm, table.x + table.w - 4, cy + 2)
      font(ctx, px, 'number')
      ctx.fillStyle = T.chalk
      ctx.fillText(plain(elo), table.x + table.w - pmW - 14, cy + 2)
      const eloW = ctx.measureText('0000').width
      const labelX = kx + 42, labelW = table.x + table.w - pmW - 14 - eloW - 16 - labelX
      const label = base && !/baseline/i.test(r.label) ? r.label + ' (baseline)' : r.label
      fit(ctx, label, labelW, px * .9, 'label', me || base ? 700 : 600)
      ctx.textAlign = 'left'
      ctx.fillStyle = me || base ? T.chalk : T.dim
      ctx.fillText(label, labelX, cy + 1)
    })
    ctx.restore()
  }

  function draw(i) {
    const o = i / fps
    const p = progress(o), now = learner(p), done = o >= intro + run
    ground(ctx, W, H)
    block(ctx, heading, col.x, S.y, col.w - (tall || wide ? 0 : 140), titlePx, { kind: 'display', maxLines: 2, leading: 1.0 })
    font(ctx, subPx, 'body', 600)
    ctx.fillStyle = T.dim
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    const sub = others.length ? (tail ? 'Best entry at each point. Dots: the others. Faint: after the freeze.' : 'Best entry at each point of training. Dots are the others.')
      : tail ? 'The faint part came after the policy was frozen.'
      : metric ? 'Measured at each checkpoint as training goes on'
      : 'Rating against the hand-written player as training goes on'
    fit(ctx, sub, col.w, subPx, 'body', 600)
    ctx.fillText(sub, col.x, subY)
    readout(now, o, done)
    axes(ease.out(ramp(o, .05, .5)))
    references(ease.out(ramp(o, .25, .8)), now)
    if (o >= intro * .8) {
      const head = curve(p, now)
      if (now.parked) {
        // The ball has reached the policy that was kept and stays there.
        chip(ctx, frozen.text, frozen.x, frozen.y, { h: frozen.h, bg: T.learned, fg: '#2a0716' })
      } else if (!done && now.label) {
        // Which checkpoint the ball is at, kept inside the plot.
        const h = tall ? 40 : 34
        const right = head.x < plot.x + plot.w * .72
        chip(ctx, now.label, head.x + (right ? 26 : -26), clamp(head.y - h - 22, plot.y, plot.y + plot.h - h),
          { h, bg: T.learned, fg: '#2a0716', align: right ? 'left' : 'right', maxWidth: plot.w * .86 })
      }
    }
    names(ease.out(ramp(o, .25, .8)), now)
    rankTable(i, now, ease.out(ramp(o, .35, .9)))
    curtain(ctx, W, H, i, frames, fps)
  }

  return { frames, draw, info: { verdict: outcome, unit, final: final.elo, anchor, checkpoints: climb.length, others: others.length,
    opponents: fixed.length - 1, rowsShown: slots, rowsTotal: rows.length, finalStep: final.step, lastStep: last.step } }
}
