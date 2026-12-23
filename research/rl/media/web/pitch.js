// A top-down board in metres. One view maps pitch coordinates to pixels for
// a whole-pitch board (3v3) or a following window (11v11).
import { T, clamp, font, rr } from './theme.js'

// The replay contract carries length, width and goal width. The remaining
// markings follow the two pitches the simulator plays on.
export function markings(pitch) {
  if (pitch.length > 80) return { ...pitch, boxDepth: 16.5, boxWidth: 40.32, goalArea: 5.5, goalAreaWidth: 18.32,
    spot: 11, arc: 9.15, circle: 9.15, corner: 1, goalDepth: 2.2, lanes: 16, line: .14, margin: { x: 4, y: 3 } }
  return { ...pitch, boxDepth: 5, boxWidth: 10, goalArea: 1.8, goalAreaWidth: pitch.goalWidth + 1.7,
    spot: 4, arc: 2.3, circle: 3, corner: .53, goalDepth: 1.25, lanes: 8, line: .085, margin: { x: 2.1, y: 1 } }
}

// Choose the orientation and scale that make the players largest in `rect`.
// `minScale` (px per metre) switches to a following window when the whole
// pitch would make the players too small to read on a phone.
// `minScale` makes a following view of a pitch too big to read whole. `fit`
// closes in further when the play is small enough to hold at a larger scale:
// half-extents in metres along the pitch, and the largest scale to go to.
export function makeView(rect, pitch, { minScale = 0, portrait, fit } = {}) {
  const m = markings(pitch)
  const spanX = m.length + 2 * m.margin.x, spanY = m.width + 2 * m.margin.y
  const land = Math.min(rect.w / spanX, rect.h / spanY), port = Math.min(rect.w / spanY, rect.h / spanX)
  portrait ??= port > land * 1.02
  const whole = portrait ? port : land
  const closer = fit ? Math.min((portrait ? rect.h : rect.w) / (2 * fit.x), (portrait ? rect.w : rect.h) / (2 * fit.y), fit.most) : 0
  const s = Math.max(whole, minScale, closer)
  const follow = s > whole * 1.001
  // Shrink the frame to the drawn pitch so nothing floats in empty space.
  const w = Math.min(rect.w, (portrait ? spanY : spanX) * s), h = Math.min(rect.h, (portrait ? spanX : spanY) * s)
  const box = { x: rect.x + (rect.w - w) / 2, y: rect.y + (rect.h - h) / 2, w, h }
  const view = {
    rect: box, s, portrait, follow, m, cx: 0, cy: 0,
    halfW: (portrait ? h : w) / s / 2, halfH: (portrait ? w : h) / s / 2, // metres along pitch x and y
    px(x, y) {
      const dx = (x - view.cx) * s, dy = (y - view.cy) * s
      return portrait ? [box.x + w / 2 + dy, box.y + h / 2 - dx] : [box.x + w / 2 + dx, box.y + h / 2 + dy]
    },
    dir(angle) { // screen unit vector for a pitch bearing
      const c = Math.cos(angle), n = Math.sin(angle)
      return portrait ? [n, -c] : [c, n]
    },
    centre(c) { view.cx = c.x; view.cy = c.y },
  }
  return view
}

function metres(ctx, view) {
  const { rect, s, portrait } = view
  ctx.translate(rect.x + rect.w / 2, rect.y + rect.h / 2)
  if (portrait) ctx.rotate(-Math.PI / 2)
  ctx.scale(s, s)
  ctx.translate(-view.cx, -view.cy)
}

export function drawPitch(ctx, view, radius = 22) {
  const { rect, m, s } = view
  const x = m.length / 2, y = m.width / 2
  ctx.save()
  rr(ctx, rect.x, rect.y, rect.w, rect.h, radius)
  ctx.clip()
  ctx.fillStyle = T.apron
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
  metres(ctx, view)
  const lane = m.length / m.lanes
  for (let i = 0; i < m.lanes; i++) {
    ctx.fillStyle = i % 2 ? T.turfB : T.turfA
    ctx.fillRect(-x + i * lane, -y, lane + .02, m.width)
  }
  ctx.strokeStyle = 'rgba(243,246,241,.86)'
  ctx.lineWidth = Math.max(m.line, 2.2 / s)
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.rect(-x, -y, m.length, m.width)
  ctx.moveTo(0, -y)
  ctx.lineTo(0, y)
  ctx.moveTo(m.circle, 0)
  ctx.arc(0, 0, m.circle, 0, Math.PI * 2)
  const a = Math.acos(clamp((m.boxDepth - m.spot) / m.arc, -1, 1))
  for (const side of [-1, 1]) {
    ctx.rect(side * x, -m.boxWidth / 2, -side * m.boxDepth, m.boxWidth)
    ctx.rect(side * x, -m.goalAreaWidth / 2, -side * m.goalArea, m.goalAreaWidth)
    const sx = side * (x - m.spot), start = side < 0 ? -a : Math.PI - a
    ctx.moveTo(sx + Math.cos(start) * m.arc, Math.sin(start) * m.arc)
    ctx.arc(sx, 0, m.arc, start, start + 2 * a)
    for (const edge of [-1, 1]) {
      const start = side < 0 ? (edge < 0 ? 0 : -Math.PI / 2) : (edge < 0 ? Math.PI / 2 : Math.PI)
      ctx.moveTo(side * x + Math.cos(start) * m.corner, edge * y + Math.sin(start) * m.corner)
      ctx.arc(side * x, edge * y, m.corner, start, start + Math.PI / 2)
    }
  }
  ctx.stroke()
  ctx.fillStyle = 'rgba(243,246,241,.86)'
  for (const side of [-1, 0, 1]) {
    ctx.beginPath()
    ctx.arc(side * (x - m.spot), 0, Math.max(m.line * 1.3, 3 / s), 0, Math.PI * 2)
    ctx.fill()
  }
  // Goals: a net behind each line, so a crossing is visible from above.
  for (const side of [-1, 1]) {
    const gx = side * x, gw = m.goalWidth / 2, d = side * m.goalDepth
    ctx.fillStyle = 'rgba(8,18,24,.42)'
    ctx.fillRect(Math.min(gx, gx + d), -gw, m.goalDepth, m.goalWidth)
    ctx.strokeStyle = 'rgba(233,239,230,.5)'
    ctx.lineWidth = Math.max(.03, 1 / s)
    ctx.beginPath()
    const step = m.goalDepth / 3
    for (let k = 1; k <= 3; k++) { ctx.moveTo(gx + side * k * step, -gw); ctx.lineTo(gx + side * k * step, gw) }
    const rows = Math.round(m.goalWidth / step)
    for (let k = 1; k < rows; k++) { ctx.moveTo(gx, -gw + k * m.goalWidth / rows); ctx.lineTo(gx + d, -gw + k * m.goalWidth / rows) }
    ctx.stroke()
    ctx.strokeStyle = T.net
    ctx.lineWidth = Math.max(m.line * 1.5, 3.2 / s)
    ctx.beginPath()
    ctx.moveTo(gx, -gw); ctx.lineTo(gx + d, -gw); ctx.lineTo(gx + d, gw); ctx.lineTo(gx, gw)
    ctx.stroke()
  }
  ctx.restore()
  // Edge shade so the board sits in the night ground instead of on top of it.
  ctx.save()
  rr(ctx, rect.x, rect.y, rect.w, rect.h, radius)
  ctx.clip()
  const g = ctx.createLinearGradient(0, rect.y, 0, rect.y + rect.h)
  g.addColorStop(0, 'rgba(255,255,255,.07)')
  g.addColorStop(.4, 'rgba(255,255,255,0)')
  g.addColorStop(1, 'rgba(0,0,0,.2)')
  ctx.fillStyle = g
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h)
  ctx.restore()
}

export function clipTo(ctx, view, radius = 22) {
  const { rect } = view
  rr(ctx, rect.x, rect.y, rect.w, rect.h, radius)
  ctx.clip()
}

// Marker radius in pixels: enlarged like a magnet on a tactics board, since
// a true 0.32 m body would vanish on a phone.
export const markerRadius = view => clamp((view.m.length > 80 ? 1.08 : .95) * view.s, 13.5, 36)

export function drawPlayer(ctx, view, p, kit, { alpha = 1, ghost = false, radius = markerRadius(view) } = {}) {
  const [X, Y] = view.px(p.x, p.y)
  const r = radius
  const [dx, dy] = view.dir(p.facing)
  const nx = -dy, ny = dx
  ctx.save()
  ctx.globalAlpha = alpha
  if (ghost) {
    ctx.setLineDash([r * .5, r * .35])
    ctx.lineWidth = Math.max(2, r * .14)
    ctx.strokeStyle = T.chalk
    ctx.beginPath()
    ctx.arc(X, Y, r, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()
    return [X, Y]
  }
  ctx.fillStyle = 'rgba(5,16,11,.34)'
  ctx.beginPath()
  ctx.ellipse(X + r * .16, Y + r * .26, r * 1.04, r * 1.0, 0, 0, Math.PI * 2)
  ctx.fill()
  const fill = p.keeper ? kit.keeper : kit.shirt
  const ring = Math.max(2, r * .15)
  // Facing tick: a nose on the marker, drawn first so the disc overlaps it.
  ctx.beginPath()
  ctx.moveTo(X + dx * r * 1.52, Y + dy * r * 1.52)
  ctx.lineTo(X + dx * r * .7 + nx * r * .56, Y + dy * r * .7 + ny * r * .56)
  ctx.lineTo(X + dx * r * .7 - nx * r * .56, Y + dy * r * .7 - ny * r * .56)
  ctx.closePath()
  ctx.fillStyle = T.chalk
  ctx.fill()
  ctx.beginPath()
  ctx.arc(X, Y, r, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
  ctx.lineWidth = ring
  ctx.strokeStyle = T.chalk
  ctx.stroke()
  const light = luminance(fill) > .45
  ctx.fillStyle = p.keeper ? (light ? '#14202b' : '#ffffff') : kit.print
  font(ctx, Math.round(r * 1.18), 'number')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(String(p.number), X, Y + r * .07)
  ctx.restore()
  return [X, Y]
}

function luminance(hex) {
  const n = parseInt(hex.slice(1), 16)
  return (.2126 * (n >> 16 & 255) + .7152 * (n >> 8 & 255) + .0722 * (n & 255)) / 255
}

export const ballRadius = view => clamp(.44 * view.s, 8, 16)

// Height cue: the shadow stays on the turf, the ball lifts and grows.
export function drawBall(ctx, view, ball, trail = []) {
  const r = ballRadius(view)
  const lift = b => Math.min(b.z, 12) * view.s * .55
  if (trail.length > 1) {
    ctx.save()
    ctx.lineCap = 'round'
    for (let i = trail.length - 1; i > 0; i--) {
      const a = trail[i], b = trail[i - 1]
      const [ax, ay] = view.px(a.x, a.y), [bx, by] = view.px(b.x, b.y)
      const k = 1 - i / trail.length
      ctx.strokeStyle = `rgba(243,246,241,${(.5 * k * k).toFixed(3)})`
      ctx.lineWidth = r * (.5 + 1.1 * k)
      ctx.beginPath()
      ctx.moveTo(ax, ay - lift(a))
      ctx.lineTo(bx, by - lift(b))
      ctx.stroke()
    }
    ctx.restore()
  }
  const [X, Y] = view.px(ball.x, ball.y)
  const up = lift(ball), grow = 1 + Math.min(ball.z, 12) * .09
  ctx.save()
  ctx.fillStyle = `rgba(4,14,9,${clamp(.45 - ball.z * .03, .16, .45)})`
  ctx.beginPath()
  ctx.ellipse(X + r * .2, Y + r * .3, r * (1 + ball.z * .05), r * (.92 + ball.z * .05), 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.arc(X, Y - up, r * grow, 0, Math.PI * 2)
  ctx.fillStyle = '#ffffff'
  ctx.fill()
  ctx.lineWidth = Math.max(2, r * .26)
  ctx.strokeStyle = '#0b161d'
  ctx.stroke()
  ctx.fillStyle = '#0b161d'
  ctx.beginPath()
  ctx.arc(X, Y - up, r * grow * .3, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  return [X, Y - up]
}

// The whole pitch in a corner when the main view is following the ball.
export function drawMinimap(ctx, view, pose, envKits, box) {
  const m = view.m, turned = view.portrait
  // Same way up as the main view, so the window reads as a crop of it.
  const s = turned ? Math.min(box.w / m.width, box.h / m.length) : Math.min(box.w / m.length, box.h / m.width)
  const w = (turned ? m.width : m.length) * s, h = (turned ? m.length : m.width) * s
  const x0 = box.x, y0 = box.y + box.h - h
  const at = (x, y) => turned ? [x0 + w / 2 + y * s, y0 + h / 2 - x * s] : [x0 + w / 2 + x * s, y0 + h / 2 + y * s]
  ctx.save()
  rr(ctx, x0 - 6, y0 - 6, w + 12, h + 12, 8)
  ctx.fillStyle = 'rgba(8,18,24,.72)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(243,246,241,.55)'
  ctx.lineWidth = 1.5
  ctx.strokeRect(x0, y0, w, h)
  ctx.beginPath()
  if (turned) { ctx.moveTo(x0, y0 + h / 2); ctx.lineTo(x0 + w, y0 + h / 2) }
  else { ctx.moveTo(x0 + w / 2, y0); ctx.lineTo(x0 + w / 2, y0 + h) }
  ctx.stroke()
  for (const p of pose.players) {
    const [X, Y] = at(p.x, p.y)
    ctx.fillStyle = envKits[p.team].shirt
    ctx.beginPath()
    ctx.arc(X, Y, 3.4, 0, Math.PI * 2)
    ctx.fill()
  }
  const [bx, by] = at(pose.ball.x, pose.ball.y)
  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(bx, by, 3, 0, Math.PI * 2)
  ctx.fill()
  const a = at(view.cx - view.halfW, view.cy - view.halfH), b = at(view.cx + view.halfW, view.cy + view.halfH)
  ctx.strokeStyle = T.chalk
  ctx.lineWidth = 2
  ctx.strokeRect(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.abs(b[0] - a[0]), Math.abs(b[1] - a[1]))
  ctx.restore()
}
