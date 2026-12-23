// Research-only page: feed recorded Replays to the game's own 3D stage and
// draw them one frame per call. It imports viewer modules and changes none.
// Served by Vite from the repository root so /src resolves as in the game.
//
// One panel is a single shot. Two panels are a comparison of one seed on a
// shared match clock: side by side when the frame is wide, stacked when tall.
import { Mesh, MeshBasicMaterial, RingGeometry, DoubleSide, Vector3 } from 'three'
import { matchPlayers, skyAndRed } from '/src/body/match.ts'
import { fullPitch, smallPitch } from '/src/match-view/ground.ts'
import { displayRadius, stage } from '/src/match-view/stage.ts'
import { timeline } from '/src/match-view/timeline.ts'
import { broadcast, fixed } from '/src/match-view/camera.ts'
import { cameraTrack } from '/src/eleven-view/camera.ts'
import { T, kits, font, fit, block, chip, safe, curtain, clamp, clockText, watermark, ease, ramp, rr } from '../web/theme.js'

const out = document.getElementById('out')
let spec, panels, frames, layout

// Where each panel sits. A single shot fills the frame under a scrim; a
// comparison keeps its titles in a band so no type covers the play.
function arrange(W, H, n, footer) {
  if (n === 1) return { header: 0, rects: [{ x: 0, y: 0, w: W, h: H }] }
  const tall = H / W > 1.2, gap = 6
  if (tall) {
    // 9:16: platform chrome covers the top 196 px and the bottom 356 px.
    // Titles sit in the band below the top chrome; the two pictures share
    // the rest down to where imagery may still run, or stop short of the
    // bottom chrome when a footer line must stay readable.
    const header = 430, bottom = footer ? H - 410 : H - 250
    const h = Math.floor((bottom - header - gap) / 2)
    return { header, tall, footerY: header + 2 * h + gap, rects: [{ x: 0, y: header, w: W, h }, { x: 0, y: header + h + gap, w: W, h }] }
  }
  const header = Math.round(H * .17), foot = footer ? 74 : 0
  const w = Math.floor((W - gap) / 2)
  return { header, tall, footerY: H - foot, rects: [{ x: 0, y: header, w, h: H - header - foot }, { x: w + gap, y: header, w, h: H - header - foot }] }
}

async function panel(p, rect, s) {
  const { replay } = p
  const canvas = document.createElement('canvas')
  canvas.width = rect.w
  canvas.height = rect.h
  canvas.style.cssText = `position:absolute;left:-${rect.w + 10}px;top:0;width:${rect.w}px;height:${rect.h}px`
  document.body.append(canvas)
  const eleven = replay.meta.env === '11v11'
  const cast = await matchPlayers(eleven ? skyAndRed : undefined)
  const pitch = { ...(eleven ? fullPitch : smallPitch), ...replay.meta.pitch }
  const { renderer, world, ball } = stage(canvas, pitch, cast.group)
  renderer.setPixelRatio(1)
  renderer.setSize(rect.w, rect.h, false)
  const reel = timeline(replay)
  cast.prepare(replay.frames, false, { events: replay.events, radius: displayRadius, firstTick: s.firstTick ?? 0 })
  const aspect = rect.w / rect.h
  const view = p.camera ?? s.camera ?? 'Broadcast'
  // Behind goal looks at the end the play is heading for.
  const end = view === 'Behind goal' ? Math.sign(replay.frames.reduce((a, f) => a + f.ball.x, 0)) || 1 : 1
  const track = eleven
    ? cameraTrack(replay.frames, pitch, aspect, view, end, reel.cuts, rect.h)
    : view === 'Broadcast' ? broadcast(replay.frames, aspect, aspect < .94) : fixed(view, aspect, aspect < .94)
  // The 11v11 broadcast camera backs away on a narrow screen to keep the
  // pitch's width. A phone frame zooms back in on the same track by default.
  const zoom = p.zoom ?? s.zoom ?? (eleven && view === 'Broadcast' ? Math.max(1, 1.35 / aspect * .75) : 1)
  const shot = tick => {
    const camera = track(tick)
    if (camera.zoom !== zoom) { camera.zoom = zoom; camera.updateProjectionMatrix() }
    return camera
  }
  // A ring on the grass under a named player. It lives in the scene so the
  // player's own body hides the part of it that passes behind the legs.
  const rings = (p.focus ?? []).map(id => {
    const colour = p.role === 'learned' ? T.learned : '#ffffff'
    const mesh = new Mesh(new RingGeometry(eleven ? 1.0 : .62, eleven ? 1.16 : .74, 64),
      new MeshBasicMaterial({ color: colour, transparent: true, opacity: .92, depthWrite: false, side: DoubleSide,
        polygonOffset: true, polygonOffsetFactor: -4 }))
    mesh.rotation.x = -Math.PI / 2
    mesh.renderOrder = 2
    world.add(mesh)
    return { id, mesh }
  })
  const goals = replay.events.filter(e => e.kind === 'goal')
  return {
    ...p, rect, canvas, eleven, goals, kit: kits[replay.meta.env] ?? kits['3v3'],
    labels: p.teams ?? replay.meta.labels ?? [kit(replay)[0].name, kit(replay)[1].name],
    draw(tick) {
      const pose = reel.pose(tick)
      const camera = shot(tick)
      cast.update(pose, camera, rect.h, !eleven)
      ball.position.set(pose.ball.x, pose.ball.z + displayRadius, pose.ball.y)
      for (const r of rings) {
        const q = pose.players.find(x => x.id === r.id)
        r.mesh.visible = !!q
        if (q) r.mesh.position.set(q.x, .02, q.y)
      }
      renderer.render(world, camera)
      // Where the ball is on screen, so type can keep clear of it.
      const v = new Vector3(pose.ball.x, pose.ball.z + displayRadius, pose.ball.y).project(camera)
      this.ballAt = { x: (1 + v.x) / 2 * rect.w, y: (1 - v.y) / 2 * rect.h, px: ballPixels(camera, v, rect.h) }
      return pose
    },
    // The score a viewer should read at strip time t: a goal counts from the
    // instant its crossing is drawn, not from the next whole tick.
    score(t) {
      const fr = replay.frames, hz = replay.meta.hz
      const i = clamp(Math.floor(t * hz + 1e-6), 0, fr.length - 1)
      const crossed = goals.some(g => g.time > i / hz + 1e-9 && g.time <= t + 1e-6)
      return (crossed && fr[i + 1] ? fr[i + 1] : fr[i]).score
    },
    renderer,
  }
}
const kit = replay => kits[replay.meta.env] ?? kits['3v3']
// Rough on-screen ball diameter in pixels, from the projection's depth.
function ballPixels(camera, ndc, h) {
  if (!camera.isPerspectiveCamera) return 2 * displayRadius * h / (camera.top - camera.bottom)
  const p = camera.projectionMatrix.elements[5]
  const w = camera.projectionMatrix.elements[14] / (ndc.z + camera.projectionMatrix.elements[10])
  return Math.abs(2 * displayRadius * p * h / 2 / (w || 1))
}

async function init(s) {
  spec = s
  const { width: W, height: H } = s
  out.width = W; out.height = H; out.style.width = W + 'px'; out.style.height = H + 'px'
  await Promise.all(['700 40px "DIN Condensed"', '700 40px "DIN Alternate"', '600 40px "Avenir Next"', '500 40px "Avenir Next"',
    '600 40px "Avenir Next Condensed"', '700 40px "Avenir Next Condensed"'].map(f => document.fonts.load(f).catch(() => [])))
  const list = s.panels
  layout = arrange(W, H, list.length, !!s.footer)
  panels = []
  for (const [k, p] of list.entries()) panels.push(await panel(p, layout.rects[k], s))

  // Output frames -> strip seconds. Slow ranges stretch time; holds stop it.
  const holds = (s.holds ?? []).filter(h => h.at >= s.from - 1e-9 && h.at <= s.to + 1e-9).sort((a, b) => a.at - b.at)
  const marks = [...new Set([s.from, s.to, ...(s.slowmo ?? []).flatMap(r => [clamp(r.from, s.from, s.to), clamp(r.to, s.from, s.to)]),
    ...holds.map(h => h.at)])].sort((a, b) => a - b)
  const pieces = []
  let o = s.lead ?? .4
  const rateAt = mid => (s.slowmo ?? []).find(r => mid >= r.from && mid <= r.to)?.rate ?? 1
  for (let i = 0; i < marks.length; i++) {
    for (const h of holds.filter(h => Math.abs(h.at - marks[i]) < 1e-9))
      pieces.push({ a: h.at, b: h.at, rate: rateAt(h.at), hold: h, o0: o, o1: o += h.seconds })
    if (i === marks.length - 1) break
    const a = marks[i], b = marks[i + 1], rate = rateAt((a + b) / 2)
    pieces.push({ a, b, rate, o0: o, o1: o += (b - a) / rate })
  }
  const total = o + (s.tail ?? .6)
  frames = Math.round(total * s.fps)
  spec.at = seconds => {
    if (seconds < pieces[0].o0) return { t: s.from, rate: pieces[0].rate, before: true }
    const p = pieces.find(p => seconds < p.o1) ?? pieces.at(-1)
    if (p.hold) return { t: p.a, rate: 0, hold: p.hold, into: seconds - p.o0 }
    return { t: clamp(p.a + (seconds - p.o0) * p.rate, s.from, s.to), rate: p.rate, after: seconds >= p.o1 }
  }
  spec.hz = list[0].replay.meta.hz
  const gl = panels[0].renderer.getContext()
  return { frames, seconds: frames / s.fps, renderer: gl.getParameter(gl.VERSION), panels: panels.length,
    layout: layout.tall ? 'stacked' : panels.length > 1 ? 'side by side' : 'single' }
}

const roleColour = role => role === 'learned' ? T.learned : role === 'hand' ? T.hand : T.chalk
const roleInk = role => role === 'learned' ? T.learnedInk : T.night

// Kit dots and the score only: in a comparison the panel's own label says
// whose team is whose.
function compactScore(ctx, p, t, x, y, h) {
  const score = p.score(t), text = score[0] + ' – ' + score[1]
  font(ctx, h * .74, 'number')
  const ws = ctx.measureText(text).width
  const total = 16 + h * .4 + 12 + ws + 12 + h * .4 + 16
  const left = x - total, cy = y + h / 2
  ctx.fillStyle = 'rgba(8,18,24,.8)'
  rr(ctx, left, y, total, h, h / 2); ctx.fill()
  const dot = (team, cx) => { ctx.beginPath(); ctx.arc(cx, cy, h * .2, 0, Math.PI * 2); ctx.fillStyle = p.kit[team].shirt; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = T.chalk; ctx.stroke() }
  dot(0, left + 16 + h * .2)
  ctx.fillStyle = T.chalk; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(text, left + total / 2, cy + 2)
  dot(1, left + total - 16 - h * .2)
  return total
}

// The side's label, led by the kit dot of the team that differs between
// the two recordings, so the viewer knows which shirts to watch.
function labelChip(ctx, p, x, y, h, maxWidth) {
  const team = p.team
  const padX = h * .42, dotR = h * .2
  const lead = team === undefined ? 0 : dotR * 2 + 10
  const px = fit(ctx, p.label, maxWidth - 2 * padX - lead, h * .56, 'display', 700, h * .3)
  const w = ctx.measureText(p.label).width + 2 * padX + lead
  rr(ctx, x, y, w, h, h / 2)
  ctx.fillStyle = roleColour(p.role); ctx.fill()
  if (team !== undefined) {
    ctx.beginPath(); ctx.arc(x + padX + dotR - 4, y + h / 2, dotR, 0, Math.PI * 2)
    ctx.fillStyle = p.kit[team].shirt; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = roleInk(p.role); ctx.stroke()
  }
  ctx.fillStyle = roleInk(p.role); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
  ctx.fillText(p.label, x + padX + lead - 4, y + h / 2 + px * .09)
  return w
}

function scoreChip(ctx, p, t, x, y, h, align = 'left') {
  const score = p.score(t), labels = p.labels
  const text = score[0] + ' – ' + score[1]
  font(ctx, h * .5, 'label', 600)
  const wl = [ctx.measureText(labels[0]).width, ctx.measureText(labels[1]).width]
  font(ctx, h * .74, 'number')
  const ws = ctx.measureText(text).width
  const total = 18 + h * .4 + 10 + wl[0] + 16 + ws + 16 + wl[1] + 10 + h * .4 + 18
  let left = align === 'right' ? x - total : x
  ctx.fillStyle = 'rgba(8,18,24,.8)'
  rr(ctx, left, y, total, h, h / 2); ctx.fill()
  let cx = left + 18
  const cy = y + h / 2
  const dot = team => { ctx.beginPath(); ctx.arc(cx + h * .2, cy, h * .2, 0, Math.PI * 2); ctx.fillStyle = p.kit[team].shirt; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = T.chalk; ctx.stroke(); cx += h * .4 + 10 }
  const word = (text, w, kind, px) => { font(ctx, px, kind, kind === 'label' ? 600 : 700); ctx.fillStyle = T.chalk; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, cx, cy + 2); cx += w }
  dot(0); word(labels[0], wl[0] + 16, 'label', h * .5); word(text, ws + 16, 'number', h * .74); word(labels[1], wl[1] + 10, 'label', h * .5); dot(1)
  return total
}

// "GOAL" across a panel while its crossing is held, fading as play resumes.
function goalBanner(ctx, rect, p, now, i) {
  const hold = now.hold
  if (!hold || !hold.panels.includes(p.index)) return
  const k = ease.out(ramp(now.into, 0, .25)) * (1 - ramp(now.into, hold.seconds - .25, hold.seconds))
  if (k <= 0) return
  const compare = panels.length > 1
  const px = compare ? (layout.tall ? 58 : 54) : Math.round(Math.min(rect.w, rect.h * 1.6) * .085)
  ctx.save()
  ctx.globalAlpha = k
  font(ctx, px, 'display')
  const word = 'GOAL'
  const w = ctx.measureText(word).width
  // Never over the ball in the net or the scorer. In a comparison it sits in
  // the panel's top row between the label and the score; alone, in the half
  // of the picture the ball is not in.
  const low = (p.ballAt?.y ?? 0) < rect.h * .58
  const cx = rect.x + rect.w / 2
  const cy = compare ? rect.y + 22 + px * .62 : rect.y + rect.h * (low ? .8 : .27)
  ctx.fillStyle = p.role === 'learned' ? T.learned : 'rgba(8,18,24,.86)'
  rr(ctx, cx - w / 2 - px * .35, cy - px * .62, w + px * .7, px * 1.18, px * .2); ctx.fill()
  ctx.fillStyle = p.role === 'learned' ? T.learnedInk : T.chalk
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'
  ctx.fillText(word, cx, cy + px * .06)
  ctx.restore()
}

// A thin strip of the window: where we are, where the two paths split, and
// every goal on either side.
function timebar(ctx, x, y, w, now) {
  const s = spec, span = s.to - s.from
  const at = t => x + clamp((t - s.from) / span) * w
  ctx.fillStyle = 'rgba(243,246,241,.18)'
  rr(ctx, x, y, w, 6, 3); ctx.fill()
  ctx.fillStyle = T.chalk
  rr(ctx, x, y, Math.max(6, at(now.t) - x), 6, 3); ctx.fill()
  if (s.split !== undefined) {
    ctx.fillStyle = T.hazard
    ctx.fillRect(at(s.split) - 2, y - 7, 4, 20)
  }
  for (const p of panels) for (const g of p.goals) {
    if (g.time < s.from || g.time > s.to) continue
    ctx.beginPath(); ctx.arc(at(g.time), y + 3, 7, 0, Math.PI * 2)
    ctx.fillStyle = roleColour(p.role); ctx.fill()
    ctx.lineWidth = 2; ctx.strokeStyle = T.night; ctx.stroke()
  }
}

function header(ctx, now, i) {
  const { width: W, height: H } = spec
  const tall = layout.tall
  const S = safe(W, H)
  ctx.fillStyle = T.night
  ctx.fillRect(0, 0, W, layout.header)
  if (tall) ctx.fillRect(0, layout.rects[1].y + layout.rects[1].h, W, H)
  const g = ctx.createRadialGradient(W / 2, -H * .1, 0, W / 2, -H * .1, W)
  g.addColorStop(0, 'rgba(70,120,150,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, layout.header)
  const clockW = tall ? 0 : 330
  const x = S.x, w = S.w - clockW
  let y = tall ? S.y - 10 : Math.round(layout.header * .14)
  if (spec.title) y += block(ctx, spec.title, x, y, w, tall ? 62 : 50, { kind: 'display', maxLines: tall ? 2 : 1, leading: 1 }).height + (tall ? 12 : 10)
  if (spec.caption) y += block(ctx, spec.caption, x, y, w, tall ? 30 : 25, { weight: 600, maxLines: 2, color: '#d5e0e6', leading: 1.2 }).height
  // Same seed, same start: say when the two matches stopped being the same.
  const splitText = spec.split !== undefined ? (now.t >= spec.split ? 'Paths split at ' + clockText(spec.split + (spec.clockOffset ?? 0), true) : 'Same match so far')
    : spec.splitBefore !== undefined ? 'Same kickoff · paths split at ' + clockText(spec.splitBefore, true) : undefined
  // The shared clock, the speed, and how this moment was picked.
  const clock = clockText(now.t + (spec.clockOffset ?? 0), true)
  const chipH = tall ? 50 : 44
  if (tall) {
    const cy = layout.header - chipH - 22
    font(ctx, chipH * 1.04, 'number'); ctx.fillStyle = T.chalk; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'
    ctx.fillText(clock, S.x, cy + chipH / 2 + 3)
    let cx = S.x + ctx.measureText('00:00.0').width + 18
    if (spec.selection) cx += chip(ctx, spec.selection.toUpperCase(), cx, cy, { h: chipH, kind: 'display', px: chipH * .56, bg: selectionColour(spec.selection), fg: T.night }) + 12
    if (now.rate < 1 && now.rate > 0) cx += chip(ctx, Math.round(now.rate * 100) / 100 + '× speed', cx, cy, { h: chipH, bg: T.chalk, fg: T.night }) + 12
    if (splitText) { font(ctx, 26, 'label', 600); ctx.fillStyle = T.dim; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText(splitText, W - S.x, cy + chipH / 2 + 2) }
    timebar(ctx, S.x, layout.header - 12, S.w, now)
  } else {
    const right = W - S.x
    font(ctx, 60, 'number'); ctx.fillStyle = T.chalk; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'
    ctx.fillText(clock, right, Math.round(layout.header * .14) + 52)
    let cx = right
    const cy = Math.round(layout.header * .14) + 66
    if (now.rate < 1 && now.rate > 0) cx -= chip(ctx, Math.round(now.rate * 100) / 100 + '× speed', cx, cy, { h: 36, bg: T.chalk, fg: T.night, align: 'right' }) + 10
    if (spec.selection) chip(ctx, spec.selection.toUpperCase(), cx, cy, { h: 36, kind: 'display', px: 21, bg: selectionColour(spec.selection), fg: T.night, align: 'right' })
    if (splitText) { font(ctx, 22, 'label', 600); ctx.fillStyle = T.dim; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic'; ctx.fillText(splitText, right, layout.header - 28) }
    timebar(ctx, S.x, layout.header - 16, W - 2 * S.x, now)
  }
}
const selectionColour = s => /best/i.test(s) ? T.win : /fail|worse/i.test(s) ? T.loss : T.nil

// A thin ring around a ball that the camera shows only a few pixels wide,
// so it can be followed on a phone. Off for a close camera.
function ballMarker(ctx, p) {
  const mode = spec.ballMarker ?? 'auto', b = p.ballAt
  if (!b || mode === 'off' || (mode === 'auto' && b.px >= 11)) return
  const r = Math.max(11, b.px * 1.5)
  const x = p.rect.x + b.x, y = p.rect.y + b.y
  if (x < p.rect.x || x > p.rect.x + p.rect.w || y < p.rect.y || y > p.rect.y + p.rect.h) return
  ctx.save()
  ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(8,18,24,.45)'
  ctx.beginPath(); ctx.arc(x, y, r + 1, 0, Math.PI * 2); ctx.stroke()
  ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(255,255,255,.92)'
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
  ctx.restore()
}

function panelChrome(ctx, p, now, i) {
  const r = p.rect, tall = layout.tall, n = panels.length
  ballMarker(ctx, p)
  const pad = n === 1 ? 0 : 22
  const h = n === 1 ? 0 : tall ? 50 : 46
  if (n > 1) {
    // Label top-left, score top-right, each on a short scrim.
    const g = ctx.createLinearGradient(0, r.y, 0, r.y + h * 2.4)
    g.addColorStop(0, 'rgba(8,18,24,.55)'); g.addColorStop(1, 'rgba(8,18,24,0)')
    ctx.fillStyle = g; ctx.fillRect(r.x, r.y, r.w, h * 2.4)
    const maxLabel = r.w * .52
    labelChip(ctx, p, r.x + pad, r.y + pad, h, maxLabel)
    compactScore(ctx, p, now.t, r.x + r.w - pad, r.y + pad, h)
    if (p.note) {
      const nh = tall ? 40 : 36
      font(ctx, nh * .5, 'label', 600)
      chip(ctx, p.note, r.x + pad, r.y + r.h - pad - nh, { h: nh, px: nh * .5, bg: 'rgba(8,18,24,.8)', fg: T.chalk, weight: 600, maxWidth: r.w - 2 * pad })
    }
  }
  goalBanner(ctx, r, p, now, i)
  // The first instant the two recordings differ by a visible margin.
  if (n > 1 && spec.split !== undefined && p.index === 1) {
    const since = now.t - spec.split
    const showFor = 1.2 * Math.max(.33, now.rate || 1)
    if (since >= 0 && since < showFor) {
      const k = ease.out(ramp(since, 0, .12 * (now.rate || 1))) * (1 - ramp(since, showFor * .7, showFor))
      ctx.save(); ctx.globalAlpha = k
      const cx = tall ? spec.width / 2 : r.x - 3, cy = tall ? r.y - 3 : r.y + r.h * .5
      chip(ctx, 'PATHS SPLIT', cx, cy - 26, { h: 52, kind: 'display', px: 30, bg: T.hazard, fg: T.night, align: 'center' })
      ctx.restore()
    }
  }
}

function overlaySingle(ctx, now, i) {
  const { width: W, height: H } = spec
  const S = safe(W, H), tall = H / W > 1.5
  const p = panels[0]
  const g = ctx.createLinearGradient(0, 0, 0, H * .34)
  g.addColorStop(0, 'rgba(8,18,24,.82)')
  g.addColorStop(1, 'rgba(8,18,24,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H * .34)
  let y = S.y
  const headW = S.w - (tall ? 0 : 240)
  if (spec.title) y += block(ctx, spec.title, S.x, y, headW, tall ? 68 : 54, { kind: 'display', maxLines: 2, leading: 1.0 }).height + 10
  if (spec.caption) y += block(ctx, spec.caption, S.x, y, headW, tall ? 34 : 28, { weight: 600, maxLines: 2, color: '#d5e0e6' }).height + 18
  const h = tall ? 62 : 54
  const w = scoreChip(ctx, p, now.t, S.x, y, h)
  font(ctx, h * .56, 'number')
  const clock = clockText(now.t + (spec.clockOffset ?? 0), true)
  let cx = S.x + w + 14
  const cw = ctx.measureText('00:00.0').width + 36
  ctx.fillStyle = 'rgba(8,18,24,.78)'; rr(ctx, cx, y, cw, h, h / 2); ctx.fill()
  ctx.fillStyle = T.chalk; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(clock, cx + cw / 2, y + h / 2 + 2)
  cx += cw + 14
  const cyTop = tall ? y + h + 14 : y + (h - h * .86) / 2
  if (tall) cx = S.x
  if (p.label) cx += chip(ctx, p.label, cx, cyTop, { h: h * .86, kind: 'display', px: h * .52, bg: roleColour(p.role), fg: roleInk(p.role) }) + 14
  if (spec.selection) cx += chip(ctx, spec.selection.toUpperCase(), cx, cyTop, { h: h * .86, kind: 'display', px: h * .52, bg: selectionColour(spec.selection), fg: T.night }) + 14
  if (now.rate < 1 && now.rate > 0) chip(ctx, Math.round(now.rate * 100) / 100 + '× speed', cx, cyTop, { h: h * .86, bg: T.chalk, fg: T.night })
  goalBanner(ctx, p.rect, p, now, i)
}

// The skill number for this moment, in its own band so it never covers play.
function footer(ctx) {
  if (!spec.footer) return
  const { width: W, height: H } = spec
  const S = safe(W, H)
  if (panels.length === 1) {
    const h = H / W > 1.2 ? 46 : 40
    chip(ctx, spec.footer, W / 2, H - S.x * .6 - h, { h, px: h * .48, bg: 'rgba(8,18,24,.84)', fg: T.chalk, weight: 600, align: 'center', maxWidth: W - 2 * S.x })
    return
  }
  const tall = layout.tall
  ctx.fillStyle = T.night
  ctx.fillRect(0, layout.footerY, W, H - layout.footerY)
  const px = tall ? 30 : 24
  const y0 = layout.footerY + (tall ? 22 : 12)
  ctx.save()
  const m = block(ctx, spec.footer, S.x, y0, S.w, px, { weight: 600, maxLines: 2, color: T.chalk, leading: 1.2, measure: true })
  block(ctx, spec.footer, S.x, tall ? y0 : layout.footerY + (H - layout.footerY - m.height) / 2, S.w, px,
    { weight: 600, maxLines: 2, color: T.chalk, leading: 1.2, align: tall ? 'left' : 'center' })
  ctx.restore()
}

async function grab(i, type = 'image/png') {
  const now = spec.at(i / spec.fps)
  const ctx = out.getContext('2d', { alpha: false })
  // Render and copy each panel in one task: a WebGL buffer is only
  // guaranteed until the page yields.
  for (const [k, p] of panels.entries()) {
    p.index = k
    p.draw(now.t * spec.hz)
    ctx.drawImage(p.canvas, p.rect.x, p.rect.y)
  }
  if (panels.length > 1) header(ctx, now, i)
  for (const p of panels) panelChrome(ctx, p, now, i)
  if (panels.length === 1) overlaySingle(ctx, now, i)
  footer(ctx)
  curtain(ctx, spec.width, spec.height, i, frames, spec.fps)
  if (spec.sample) watermark(ctx, spec.width, spec.height)
  const blob = await new Promise(done => out.toBlob(done, type, .97))
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let text = ''
  for (let j = 0; j < bytes.length; j += 32768) text += String.fromCharCode.apply(null, bytes.subarray(j, j + 32768))
  return btoa(text)
}

window.__media = { init, grab }
