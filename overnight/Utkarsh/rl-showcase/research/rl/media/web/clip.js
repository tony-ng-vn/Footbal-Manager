// Tactical clip: one recorded match, or two recordings of the same seed side
// by side on a shared clock. Everything drawn here is read from the replay.
import { T, kits, font, fit, block, chip, rr, safe, ground, curtain, clamp, lerp, ease, ramp, clockText } from './theme.js'
import { prepare, sample, ballTrail, playerTrail, followTrack, playReach } from './replay.js'
import { makeView, drawPitch, drawPlayer, drawBall, drawMinimap, clipTo, markerRadius, ballRadius } from './pitch.js'

const roleColour = role => role === 'learned' ? T.learned : role === 'hand' ? T.hand : T.chalk
const roleInk = role => role === 'learned' ? '#2a0716' : T.night

// Output seconds -> match seconds. Slow motion stretches a range; a goal or
// the split between two recordings freezes the shared clock for a beat.
function timeline(spec, reps) {
  const { from, to } = spec
  const lead = spec.lead ?? .5, tail = spec.tail ?? .8
  const holds = []
  const goalHold = spec.goalHold ?? 1.3
  if (goalHold > 0) for (const [panel, rp] of reps.entries()) for (const g of rp.goals) {
    if (g.time <= from || g.time >= to) continue
    const same = holds.find(h => Math.abs(h.at - g.time) < .02)
    if (same) same.goals.push({ panel, team: g.team, player: g.player })
    else holds.push({ at: g.time, seconds: goalHold, goals: [{ panel, team: g.team, player: g.player }] })
  }
  const split = spec.divergence?.before ?? spec.divergence?.visible
  if (reps.length === 2 && spec.divergence?.before === undefined && split > from + .05 && split < to && (spec.splitHold ?? .9) > 0)
    holds.push({ at: split, seconds: spec.splitHold ?? .9, split: true })
  holds.sort((a, b) => a.at - b.at)
  const slow = (spec.slowmo ?? []).filter(s => s.to > from && s.from < to)
  const marks = [...new Set([from, to, ...holds.map(h => h.at), ...slow.flatMap(s => [clamp(s.from, from, to), clamp(s.to, from, to)])])]
    .sort((a, b) => a - b)
  const pieces = [{ hold: true, at: from, o0: 0, o1: lead, rate: 1 }]
  let out = lead
  for (let i = 0; i < marks.length - 1; i++) {
    const a = marks[i], b = marks[i + 1], mid = (a + b) / 2
    const rate = slow.find(s => mid >= s.from && mid <= s.to)?.rate ?? 1
    pieces.push({ a, b, rate, o0: out, o1: out += (b - a) / rate })
    for (const h of holds) if (h.at === b) pieces.push({ hold: true, at: b, o0: out, o1: out += h.seconds, rate, why: h })
  }
  pieces.push({ hold: true, at: to, o0: out, o1: out += tail, rate: 1 })
  return {
    total: out, holds,
    at(o) {
      const p = pieces.find(p => o < p.o1) ?? pieces.at(-1)
      return p.hold ? { t: p.at, rate: p.rate, hold: p.why, progress: (o - p.o0) / (p.o1 - p.o0), frozen: true }
        : { t: p.a + (o - p.o0) * p.rate, rate: p.rate }
    },
    // Output time at which a match moment is first shown.
    outputAt(t) {
      const p = pieces.find(p => !p.hold && t <= p.b) ?? pieces.at(-1)
      return p.hold ? p.o0 : p.o0 + (clamp(t, p.a, p.b) - p.a) / p.rate
    },
  }
}

export function clipScene(ctx, spec) {
  const { width: W, height: H, fps } = spec
  const S = safe(W, H)
  const tall = H / W > 1.5
  const reps = spec.panels.map(p => prepare(p.replay))
  const env = reps[0].meta.env, pitch = reps[0].meta.pitch, kit = kits[env] ?? kits['3v3']
  const compare = reps.length === 2
  const tl = timeline(spec, reps)
  const frames = Math.max(1, Math.round(tl.total * fps))
  const focus = new Set(spec.focus ?? [])

  // Header: what this is, then what to look for.
  const titlePx = tall ? 70 : W > H ? 56 : 58, captionPx = tall ? 36 : 29
  const head = { x: S.x, y: S.y, w: S.w - (tall ? 0 : 150) }
  const titleBox = spec.title ? block(ctx, spec.title, 0, 0, head.w, titlePx, { kind: 'display', maxLines: 2, leading: 1.0, measure: true }) : { height: 0 }
  const captionBox = spec.caption ? block(ctx, spec.caption, 0, 0, head.w, captionPx, { weight: 600, maxLines: tall ? 3 : 2, measure: true }) : { height: 0 }
  const headH = titleBox.height + (spec.caption ? captionBox.height + (spec.title ? 12 : 0) : 0)

  // Panels: pick rows or columns by whichever draws the players larger.
  const barH = tall ? 62 : 54, seamH = compare ? (tall ? 104 : 88) : 0, gap = 12
  const region = { x: tall ? 24 : S.x, y: S.y + headH + (headH ? 20 : 0), w: tall ? W - 48 : S.w }
  region.h = (tall ? S.soft : S.y + S.h) - region.y
  const minScale = spec.zoom ?? (env === '11v11' ? (compare ? 12.5 : 15.5) : 0)
  // A full match is read at that scale. Where the pitch is nearly empty (a
  // drill: a forward, a keeper), the view closes in until it just holds
  // every player and the ball in play for the whole clip, both sides alike.
  let closeIn
  if (minScale && spec.zoom === undefined) {
    const far = reps.map(rp => playReach(rp, spec.from, spec.to))
    closeIn = { x: Math.max(...far.map(r => r.x)) + 4, y: Math.max(...far.map(r => r.y)) + 4, most: minScale * 2.6 }
  }
  function arrange(mode) {
    const panels = []
    let seam
    if (!compare) panels.push({ x: region.x, y: region.y, w: region.w, h: region.h })
    else if (mode === 'rows') {
      const h = (region.h - seamH - 2 * gap) / 2
      panels.push({ x: region.x, y: region.y, w: region.w, h }, { x: region.x, y: region.y + h + seamH + 2 * gap, w: region.w, h })
      seam = { x: S.x, y: region.y + h + gap, w: S.w, h: seamH }
    } else {
      const w = (region.w - gap * 2) / 2, h = region.h - seamH - gap
      panels.push({ x: region.x, y: region.y, w, h }, { x: region.x + w + gap * 2, y: region.y, w, h })
      seam = { x: S.x, y: region.y + h + gap, w: S.w, h: seamH }
    }
    const narrow = panels[0].w < 700
    const bar = narrow && compare ? barH * 2 + 6 : barH
    const views = panels.map(p => makeView({ x: p.x, y: p.y + bar + 8, w: p.w, h: p.h - bar - 8 }, pitch, { minScale, fit: closeIn }))
    return { mode, panels, seam, views, bar, narrow, scale: views[0].s }
  }
  let L = arrange('rows')
  if (compare) {
    const cols = arrange('cols')
    // A following view draws at one scale either way. On a wide frame two
    // columns then show far more of the pitch than two letterbox strips.
    const tie = Math.abs(cols.scale - L.scale) <= L.scale * .04
    if (cols.scale > L.scale * 1.04 || (tie && W > H * 1.3)) L = cols
  }
  // Pull each bar down onto its board when the board is shorter than its slot.
  const bars = L.panels.map((p, i) => {
    const v = L.views[i]
    const x = Math.max(p.x, Math.min(v.rect.x, S.x)), w = Math.min(p.x + p.w, Math.max(v.rect.x + v.rect.w, S.x + S.w)) - x
    return { x: L.narrow ? p.x : x, y: v.rect.y - 8 - L.bar, w: L.narrow ? p.w : w, h: L.bar }
  })
  if (compare && L.mode === 'rows') {
    // Close the slack so the two boards hug the seam.
    const top = L.views[0].rect, bottom = bars[1]
    const mid = (top.y + top.h + bottom.y) / 2
    L.seam.y = mid - seamH / 2
  }
  const tracks = L.views.map((v, i) => v.follow ? followTrack(reps[i], v.halfW, v.halfH, pitch, v.m.margin) : undefined)
  // `before`: the recordings were already apart when they start, so the
  // fork is drawn open from the left edge and no split time is claimed.
  const apart = spec.divergence?.before
  const split = apart ?? spec.divergence?.visible
  const focusIndex = reps.map(rp => rp.roster.map((p, k) => focus.has(p.id) ? k : -1).filter(k => k >= 0))

  function scoreboard(bar, pose, rp, panel, clock, o) {
    const labels = rp.meta.labels ?? [kit[0].name, kit[1].name]
    const two = L.narrow && compare
    const rowH = two ? barH : bar.h
    let left = bar.x, right = bar.x + bar.w
    if (panel.label) {
      const w = chip(ctx, panel.label, left, bar.y + (rowH - rowH * .84) / 2, { h: rowH * .84, bg: roleColour(panel.role),
        fg: roleInk(panel.role), kind: 'display', weight: 700, px: rowH * .6, maxWidth: two ? bar.w : bar.w * .42 })
      left += w + 16
    }
    const y = two ? bar.y + barH + 6 : bar.y
    if (two) left = bar.x
    if (clock !== undefined) {
      font(ctx, rowH * .62, 'number')
      ctx.textAlign = 'right'
      ctx.textBaseline = 'middle'
      ctx.fillStyle = T.chalk
      const text = clockText(clock, true)
      ctx.fillText(text, right, y + rowH / 2 + 2)
      right -= ctx.measureText('0:00.0').width + 22
    }
    const scorePx = rowH * .78, dot = rowH * .3
    font(ctx, scorePx, 'number')
    const scoreText = pose.score[0] + ' – ' + pose.score[1]
    const scoreW = ctx.measureText(scoreText).width
    const room = right - left - scoreW - 4 * dot - 44
    let px = rowH * .5
    font(ctx, px, 'label', 600)
    const widest = Math.max(ctx.measureText(labels[0]).width, ctx.measureText(labels[1]).width)
    if (widest * 2 > room) px = px * room / (widest * 2)
    const showLabels = px >= rowH * .3
    font(ctx, px, 'label', 600)
    const wl = showLabels ? [ctx.measureText(labels[0]).width, ctx.measureText(labels[1]).width] : [0, 0]
    const total = wl[0] + wl[1] + scoreW + 4 * dot + (showLabels ? 44 : 28)
    let x = panel.label && !two ? right - total : left + (right - left - total) / 2
    const cy = y + rowH / 2
    const swatch = team => {
      ctx.beginPath()
      ctx.arc(x + dot, cy, dot, 0, Math.PI * 2)
      ctx.fillStyle = kit[team].shirt
      ctx.fill()
      ctx.lineWidth = 2.5
      ctx.strokeStyle = T.chalk
      ctx.stroke()
      x += 2 * dot
    }
    const word = (text, w) => {
      if (!showLabels) return
      font(ctx, px, 'label', 600)
      ctx.fillStyle = T.chalk
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText(text, x, cy + 1)
      x += w
    }
    swatch(0)
    x += showLabels ? 10 : 6
    word(labels[0], wl[0])
    x += showLabels ? 12 : 8
    // A goal lifts the score for a moment.
    const last = rp.goals.findLast(g => g.time <= pose.t + 1e-6)
    const since = last ? o - tl.outputAt(last.time) : 9
    const pop = since < 1.2 ? 1 + .22 * (1 - ease.out(since / 1.2)) : 1
    font(ctx, scorePx * pop, 'number')
    ctx.fillStyle = since < 1.2 && last ? kit[last.team].shirt : T.chalk
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(scoreText, x + scoreW / 2, cy + 3)
    x += scoreW + (showLabels ? 12 : 8)
    word(labels[1], wl[1])
    x += showLabels ? 10 : 6
    swatch(1)
  }

  function plays(view, rp, pose) {
    const t = pose.t
    for (const play of rp.plays) {
      if (t < play.t0 || t > play.t1 + 1) continue
      const done = t >= play.t1
      const fade = done ? 1 - (t - play.t1) / 1 : 1
      const end = done && play.to ? play.to : pose.ball
      const [ax, ay] = view.px(play.from.x, play.from.y), [bx, by] = view.px(end.x, end.y)
      const shot = play.kind === 'shoot'
      const lost = done && play.outcome === 'lost'
      ctx.save()
      ctx.globalAlpha = clamp(fade) * (shot ? .95 : .7)
      ctx.strokeStyle = lost ? T.loss : shot ? '#ffffff' : T.chalk
      ctx.lineWidth = Math.max(2.5, view.s * (shot ? .2 : .13))
      ctx.lineCap = 'round'
      if (lost) ctx.setLineDash([ctx.lineWidth * 2.4, ctx.lineWidth * 2.4])
      ctx.beginPath()
      ctx.moveTo(ax, ay)
      ctx.lineTo(bx, by)
      ctx.stroke()
      ctx.setLineDash([])
      const len = Math.hypot(bx - ax, by - ay)
      if (done && len > 24) {
        const ux = (bx - ax) / len, uy = (by - ay) / len, a = Math.max(10, view.s * .5)
        if (lost) {
          ctx.beginPath()
          ctx.moveTo(bx - a * .7, by - a * .7); ctx.lineTo(bx + a * .7, by + a * .7)
          ctx.moveTo(bx + a * .7, by - a * .7); ctx.lineTo(bx - a * .7, by + a * .7)
          ctx.stroke()
        } else {
          ctx.fillStyle = ctx.strokeStyle
          ctx.beginPath()
          ctx.moveTo(bx, by)
          ctx.lineTo(bx - ux * a * 1.5 - uy * a * .7, by - uy * a * 1.5 + ux * a * .7)
          ctx.lineTo(bx - ux * a * 1.5 + uy * a * .7, by - uy * a * 1.5 - ux * a * .7)
          ctx.closePath()
          ctx.fill()
        }
      }
      ctx.restore()
    }
  }

  // Shot speed, above the markers so a crowd cannot hide it.
  function shotTags(view, rp, pose) {
    const t = pose.t
    for (const play of rp.plays) {
      if (play.kind !== 'shoot' || !play.speed || t < play.t0 || t > play.t0 + 1.6) continue
      const [ax, ay] = view.px(play.from.x, play.from.y)
      ctx.save()
      ctx.globalAlpha = clamp(Math.min((t - play.t0) / .12, (play.t0 + 1.6 - t) / .3))
      const h = clamp(view.s * 1.3, 32, 46), r = markerRadius(view)
      const above = ay - r * 2.3 - h
      const ty = above < view.rect.y + 6 ? ay + r * 2.3 : above
      chip(ctx, 'Shot ' + Math.round(play.speed * 3.6) + ' km/h', clamp(ax, view.rect.x + 100, view.rect.x + view.rect.w - 100), ty,
        { h, bg: 'rgba(8,18,24,.9)', fg: T.chalk, align: 'center', weight: 600 })
      ctx.restore()
    }
  }

  function focusMarks(view, rp, pose, indices, o) {
    const r = markerRadius(view)
    for (const k of indices) {
      const p = pose.players[k]
      const [X, Y] = view.px(p.x, p.y)
      // Where the player has just been.
      const trail = playerTrail(rp, k, pose.t)
      ctx.save()
      ctx.lineCap = 'round'
      for (let i = trail.length - 1; i > 0; i--) {
        const [ax, ay] = view.px(trail[i].x, trail[i].y), [bx, by] = view.px(trail[i - 1].x, trail[i - 1].y)
        const f = 1 - i / trail.length
        ctx.strokeStyle = `rgba(255,77,148,${(.75 * f).toFixed(3)})`
        ctx.lineWidth = r * (.25 + .45 * f)
        ctx.beginPath()
        ctx.moveTo(ax, ay)
        ctx.lineTo(bx, by)
        ctx.stroke()
      }
      const glow = ctx.createRadialGradient(X, Y, r * .6, X, Y, r * 3.4)
      glow.addColorStop(0, 'rgba(255,255,255,.26)')
      glow.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(X, Y, r * 3.4, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
  }

  function gazeWedges(view, pose, indices) {
    const show = spec.gaze === 'all' ? pose.players.map((_, k) => k) : spec.gaze === 'off' ? [] : indices
    for (const k of show) {
      const p = pose.players[k]
      if (p.gaze === undefined) continue
      const [X, Y] = view.px(p.x, p.y)
      const [dx, dy] = view.dir(p.gaze)
      const angle = Math.atan2(dy, dx), reach = view.s * (view.m.length > 80 ? 14 : 7), half = .5
      const g = ctx.createRadialGradient(X, Y, 0, X, Y, reach)
      const tint = focus.has(p.id) ? '255,77,148' : '243,246,241'
      g.addColorStop(0, `rgba(${tint},.42)`)
      g.addColorStop(1, `rgba(${tint},0)`)
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(X, Y)
      ctx.arc(X, Y, reach, angle - half, angle + half)
      ctx.closePath()
      ctx.fill()
    }
  }

  function focusRings(view, pose, indices, o) {
    const r = markerRadius(view)
    for (const k of indices) {
      const p = pose.players[k]
      const [X, Y] = view.px(p.x, p.y)
      ctx.save()
      ctx.strokeStyle = T.learned
      ctx.lineWidth = Math.max(3.5, r * .24)
      ctx.setLineDash([r * .95, r * .5])
      ctx.lineDashOffset = -o * r * 2.2
      ctx.beginPath()
      ctx.arc(X, Y, r * 1.78, 0, Math.PI * 2)
      ctx.stroke()
      ctx.restore()
      const h = clamp(r * 1.5, 28, 40)
      const text = '#' + p.number + (p.action ? ' ' + p.action : '')
      const ty = Y - r * 1.78 - h - 8 < view.rect.y + 4 ? Y + r * 1.78 + 8 : Y - r * 1.78 - h - 8
      chip(ctx, text, clamp(X, view.rect.x + 70, view.rect.x + view.rect.w - 70), ty, { h, bg: T.learned, fg: '#2a0716', align: 'center' })
    }
  }

  // The whole pitch, inset in the corner of a following view.
  const insetBox = view => {
    const w = clamp(view.rect.w * .2, 120, 210), h = view.portrait ? w * 1.5 : w * .66
    return { x: view.rect.x + 20, y: view.rect.y + view.rect.h - h - 20, w, h }
  }
  function goalBanner(view, rp, hold, panelIndex, progress, ballY) {
    const mine = hold?.goals?.filter(g => g.panel === panelIndex) ?? []
    if (!mine.length) return
    const g = mine[0]
    const labels = rp.meta.labels ?? [kit[0].name, kit[1].name]
    const { rect } = view
    const k = ease.back(ramp(progress, 0, .28)) * (1 - ramp(progress, .9, 1))
    // Sit in the half of the board away from the ball, so the finish stays visible.
    const cx = rect.x + rect.w / 2, cy = rect.y + rect.h * (ballY > rect.y + rect.h / 2 ? .24 : .76)
    const full = clamp(rect.h * .2, 86, 150), h = full * (0.6 + .4 * k)
    ctx.save()
    ctx.globalAlpha = clamp(k)
    ctx.fillStyle = 'rgba(8,18,24,.9)'
    let w = Math.min(rect.w - 40, h * 4.6), x0 = cx - w / 2
    // In the lower half it moves aside for the inset rather than covering it.
    const inset = view.follow && insetBox(view)
    if (inset && cy + full / 2 > inset.y - 8 && cx - Math.min(rect.w - 40, full * 4.6) / 2 < inset.x + inset.w + 24) {
      const room = rect.x + rect.w - 20 - (inset.x + inset.w + 24)
      w = Math.min(w, room)
      x0 = inset.x + inset.w + 24 + (Math.min(Math.min(rect.w - 40, full * 4.6), room) - w) / 2
    }
    rr(ctx, x0, cy - h / 2, w, h, h / 2)
    ctx.fill()
    ctx.strokeStyle = kit[g.team].shirt
    ctx.lineWidth = 5
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x0 + h / 2, cy, h * .24, 0, Math.PI * 2)
    ctx.fillStyle = kit[g.team].shirt
    ctx.fill()
    ctx.fillStyle = T.chalk
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    font(ctx, h * .66, 'display')
    const word = 'GOAL'
    const gw = ctx.measureText(word).width
    ctx.fillText(word, x0 + h * .86, cy + h * .06)
    const scorer = rp.roster.find(p => p.id === g.player)
    const who = labels[g.team] + (scorer ? ' #' + scorer.number : '')
    fit(ctx, who, w - h * .86 - gw - h * .6, h * .34, 'label', 600)
    ctx.fillStyle = T.dim
    ctx.fillText(who, x0 + h * .86 + gw + h * .22, cy + h * .04)
    ctx.restore()
  }

  function seam(rect, now, o) {
    const { from, to } = spec
    const cy = rect.y + rect.h / 2
    ctx.textBaseline = 'middle'
    font(ctx, rect.h * .5, 'number')
    ctx.fillStyle = T.chalk
    ctx.textAlign = 'left'
    ctx.fillText(clockText(now.t, true), rect.x, cy + 2)
    const x0 = rect.x + ctx.measureText('0:00.0').width + 34
    // Right: slow-motion state, or the shared seed when playing at speed.
    let x1 = rect.x + rect.w
    if (now.rate < 1) x1 -= chip(ctx, Math.round(now.rate * 100) / 100 + '× speed', x1, cy - rect.h * .23,
      { h: rect.h * .46, bg: T.chalk, fg: T.night, align: 'right' }) + 26
    else if (spec.seed !== undefined) {
      font(ctx, rect.h * .28, 'label', 600)
      ctx.fillStyle = T.dim
      ctx.textAlign = 'right'
      const text = 'same seed ' + spec.seed
      ctx.fillText(text, x1, cy + 1)
      x1 -= ctx.measureText(text).width + 30
    }
    const at = t => lerp(x0, x1, clamp((t - from) / (to - from)))
    const xd = split === undefined || split === null ? undefined : at(split)
    const spread = rect.h * .17, blend = 30
    const colours = spec.panels.map(p => roleColour(p.role))
    function fork(alpha, upTo) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(x0 - 8, rect.y, upTo - x0 + 8, rect.h)
      ctx.clip()
      ctx.globalAlpha = alpha
      ctx.lineCap = 'round'
      ctx.lineWidth = 7
      if (xd === undefined) {
        ctx.strokeStyle = T.chalk
        ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(x1, cy); ctx.stroke()
      } else {
        for (const [i, sign] of [[0, -1], [1, 1]]) {
          ctx.strokeStyle = colours[i]
          ctx.beginPath()
          ctx.moveTo(xd, cy)
          ctx.bezierCurveTo(xd + blend * .5, cy, xd + blend * .5, cy + sign * spread, Math.min(x1, xd + blend), cy + sign * spread)
          ctx.lineTo(x1, cy + sign * spread)
          ctx.stroke()
        }
        if (xd > x0) {
          ctx.strokeStyle = T.chalk
          ctx.beginPath(); ctx.moveTo(x0, cy); ctx.lineTo(xd, cy); ctx.stroke()
        }
      }
      ctx.restore()
    }
    fork(.28, x1 + 8)
    const xp = at(now.t)
    fork(1, xp)
    const splitNow = xd !== undefined && now.t >= split
    for (const [i, sign] of splitNow ? [[0, -1], [1, 1]] : [[0, 0]]) {
      const k = splitNow ? ease.inOut(clamp((xp - xd) / blend)) : 0
      ctx.beginPath()
      ctx.arc(xp, cy + sign * spread * k, 10, 0, Math.PI * 2)
      ctx.fillStyle = splitNow ? colours[i] : T.chalk
      ctx.fill()
      ctx.lineWidth = 3
      ctx.strokeStyle = T.night
      ctx.stroke()
    }
    if (xd === undefined) {
      font(ctx, rect.h * .27, 'label', 600)
      ctx.fillStyle = T.dim
      ctx.textAlign = 'left'
      const close = spec.divergence?.exact !== undefined || spec.divergence?.early
      ctx.fillText(close ? 'less than half a metre apart' : 'identical in this clip', x0, rect.y + rect.h * .14)
    } else {
      const holding = now.hold?.split
      const text = apart !== undefined ? 'already apart before ' + clockText(apart, true)
        : split <= from ? 'already split at ' + clockText(split, true) : now.t < split ? (spec.divergence.early ? 'under half a metre apart so far' : 'identical so far') : 'paths split at ' + clockText(split, true)
      font(ctx, rect.h * (holding ? .32 : .27), 'label', holding ? 700 : 600)
      const w = ctx.measureText(text).width
      const tx = clamp(xd - w / 2, x0, x1 - w)
      ctx.fillStyle = holding ? T.chalk : T.dim
      ctx.textAlign = 'left'
      // Keep the words clear of the branch that passes under them.
      ctx.fillText(text, tx, rect.y + rect.h * .14)
      if (holding) {
        const pulse = now.progress
        ctx.strokeStyle = `rgba(243,246,241,${(1 - pulse).toFixed(3)})`
        ctx.lineWidth = 3
        ctx.beginPath()
        ctx.arc(xd, cy, 10 + 34 * ease.out(pulse), 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }

  function splitMark(view, pose, now) {
    if (!now.hold?.split) return
    const who = spec.divergence.player
    const target = who === undefined || who === null || who < 0 ? pose.ball : pose.players[who]
    if (!target) return
    const [X, Y] = view.px(target.x, target.y)
    const r = markerRadius(view), k = now.progress
    ctx.save()
    ctx.strokeStyle = T.chalk
    ctx.lineWidth = 4
    ctx.globalAlpha = clamp(1.2 - k)
    ctx.beginPath()
    ctx.arc(X, Y, r * (4.2 - 2.2 * ease.out(k)), 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
  }

  function draw(i) {
    const o = i / fps
    const now = tl.at(o)
    ground(ctx, W, H)
    let y = head.y
    if (spec.title) y += block(ctx, spec.title, head.x, y, head.w, titlePx, { kind: 'display', maxLines: 2, leading: 1.0 }).height + 12
    if (spec.caption) block(ctx, spec.caption, head.x, y, head.w, captionPx, { weight: 600, maxLines: tall ? 3 : 2, color: T.dim })
    const poses = reps.map(rp => sample(rp, now.t))
    L.views.forEach((view, k) => {
      const rp = reps[k], pose = poses[k], panel = spec.panels[k]
      if (tracks[k]) view.centre(tracks[k](now.t))
      scoreboard(bars[k], pose, rp, panel, compare ? undefined : now.t, o)
      drawPitch(ctx, view)
      ctx.save()
      clipTo(ctx, view)
      focusMarks(view, rp, pose, focusIndex[k], o)
      gazeWedges(view, pose, focusIndex[k])
      plays(view, rp, pose)
      // The other recording's ball and focus players, as outlines.
      if (spec.ghost && compare && split !== undefined && now.t > split) {
        const other = poses[1 - k]
        for (const j of focusIndex[1 - k]) drawPlayer(ctx, view, other.players[j], kit[other.players[j].team], { ghost: true, alpha: .6 })
        const [gx, gy] = view.px(other.ball.x, other.ball.y)
        ctx.save()
        ctx.globalAlpha = .7
        ctx.setLineDash([5, 5])
        ctx.strokeStyle = T.chalk
        ctx.lineWidth = 2.5
        ctx.beginPath()
        ctx.arc(gx, gy, ballRadius(view), 0, Math.PI * 2)
        ctx.stroke()
        ctx.restore()
      }
      // Far players first so nearer markers overlap downwards.
      const order = pose.players.map((p, j) => j).sort((a, b) => view.px(pose.players[a].x, pose.players[a].y)[1] - view.px(pose.players[b].x, pose.players[b].y)[1])
      for (const j of order) drawPlayer(ctx, view, pose.players[j], kit[pose.players[j].team])
      drawBall(ctx, view, pose.ball, ballTrail(rp, now.t))
      focusRings(view, pose, focusIndex[k], o)
      shotTags(view, rp, pose)
      splitMark(view, pose, now)
      if (view.follow) {
        drawMinimap(ctx, view, pose, kit, insetBox(view))
      }
      if (now.hold?.goals) goalBanner(view, rp, now.hold, k, now.progress, view.px(pose.ball.x, pose.ball.y)[1])
      ctx.restore()
    })
    if (compare) seam(L.seam, now, o)
    else if (now.rate < 1) {
      const v = L.views[0].rect
      chip(ctx, Math.round(now.rate * 100) / 100 + '× speed', v.x + v.w - 14, v.y + 14, { h: 44, bg: T.chalk, fg: T.night, align: 'right' })
    }
    curtain(ctx, W, H, i, frames, fps)
  }

  return { frames, draw, info: { layout: L.mode, scale: Math.round(L.scale * 10) / 10, follow: L.views[0].follow, matchSeconds: spec.to - spec.from } }
}
