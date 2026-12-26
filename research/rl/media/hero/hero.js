// Research-only page: feed a recorded Replay to the game's own 3D stage and
// draw it one frame per call. It imports viewer modules and changes none.
// Served by Vite from the repository root so /src resolves as in the game.
import { matchPlayers, skyAndRed } from '/src/body/match.ts'
import { fullPitch, smallPitch } from '/src/match-view/ground.ts'
import { displayRadius, stage } from '/src/match-view/stage.ts'
import { periods } from './period.js'
import { timeline } from '/src/match-view/timeline.ts'
import { broadcast, fixed } from '/src/match-view/camera.ts'
import { cameraTrack } from '/src/eleven-view/camera.ts'
import { T, kits, font, fit, block, chip, safe, curtain, clamp, clockText, watermark } from '../web/theme.js'

const gl = document.getElementById('gl'), out = document.getElementById('out')
let spec, draw3d, frames, labels, kit

async function init(s) {
  spec = s
  const { width: W, height: H, replay } = s
  for (const c of [gl, out]) { c.width = W; c.height = H; c.style.width = W + 'px'; c.style.height = H + 'px' }
  await Promise.all(['700 40px "DIN Condensed"', '700 40px "DIN Alternate"', '600 40px "Avenir Next"',
    '600 40px "Avenir Next Condensed"', '700 40px "Avenir Next Condensed"'].map(f => document.fonts.load(f).catch(() => [])))
  const eleven = replay.meta.env === '11v11'
  kit = kits[replay.meta.env] ?? kits['3v3']
  labels = replay.meta.labels ?? [kit[0].name, kit[1].name]
  const cast = await matchPlayers(eleven ? skyAndRed : undefined)
  const pitch = { ...(eleven ? fullPitch : smallPitch), ...replay.meta.pitch }
  const { renderer, world, ball } = stage(gl, pitch, cast.group)
  renderer.setPixelRatio(1)
  renderer.setSize(W, H, false)
  const aspect = W / H
  const strips = periods(replay)
  let current, reel, shot
  draw3d = tick => {
    const strip = strips[1] && tick >= strips[1].first - 1e-9 ? strips[1] : strips[0]
    if (strip !== current) {
      current = strip
      reel = timeline(strip)
      cast.prepare(strip.frames, false, { events: strip.events, radius: displayRadius, firstTick: (s.firstTick ?? 0) + strip.first })
      shot = eleven
        ? cameraTrack(strip.frames, pitch, aspect, s.camera ?? 'Broadcast', 1, reel.cuts, H)
        : (s.camera ?? 'Broadcast') === 'Broadcast' ? broadcast(strip.frames, aspect, aspect < .94) : fixed(s.camera, aspect, aspect < .94)
    }
    tick = clamp(tick - strip.first, 0, reel.end)
    const pose = reel.pose(tick)
    const camera = shot(tick)
    cast.update(pose, camera, H, !eleven)
    ball.position.set(pose.ball.x, pose.ball.z + displayRadius, pose.ball.y)
    renderer.render(world, camera)
    return pose
  }
  // Output frames -> recording ticks, with optional slow ranges (in ticks).
  const hz = replay.meta.hz
  const pieces = []
  let o = s.lead ?? .4
  const marks = [...new Set([s.from, s.to, ...(s.slowmo ?? []).flatMap(r => [clamp(r.from, s.from, s.to), clamp(r.to, s.from, s.to)])])].sort((a, b) => a - b)
  for (let i = 0; i < marks.length - 1; i++) {
    const a = marks[i], b = marks[i + 1], mid = (a + b) / 2
    const rate = (s.slowmo ?? []).find(r => mid >= r.from && mid <= r.to)?.rate ?? 1
    pieces.push({ a, b, rate, o0: o, o1: o += (b - a) / rate })
  }
  const total = o + (s.tail ?? .6)
  frames = Math.round(total * s.fps)
  spec.at = seconds => {
    const p = pieces.find(p => seconds < p.o1) ?? pieces.at(-1)
    return { t: clamp(p.a + (seconds - p.o0) * p.rate, s.from, s.to), rate: seconds < p.o0 ? 1 : p.rate }
  }
  spec.hz = hz
  return { frames, seconds: frames / s.fps, renderer: renderer.getContext().getParameter(renderer.getContext().VERSION) }
}

function overlay(ctx, now, pose, i) {
  const { width: W, height: H } = spec
  const S = safe(W, H), tall = H / W > 1.5
  // A scrim keeps type readable over stands and sky without boxing it in.
  const g = ctx.createLinearGradient(0, 0, 0, H * .34)
  g.addColorStop(0, 'rgba(8,18,24,.82)')
  g.addColorStop(1, 'rgba(8,18,24,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H * .34)
  let y = S.y
  const headW = S.w - (tall ? 0 : 240)
  if (spec.title) y += block(ctx, spec.title, S.x, y, headW, tall ? 68 : 54, { kind: 'display', maxLines: 2, leading: 1.0 }).height + 10
  if (spec.caption) y += block(ctx, spec.caption, S.x, y, headW, tall ? 34 : 28, { weight: 600, maxLines: 2, color: '#d5e0e6' }).height + 18
  // Score: read from the recording at this tick, with goals counted as they cross.
  const frame = spec.replay.frames[Math.min(spec.replay.frames.length - 1, Math.floor(now.t * spec.hz))]
  const score = frame.score
  const h = tall ? 62 : 54
  const sx = S.x, sy = y
  const text = score[0] + ' – ' + score[1]
  font(ctx, h * .5, 'label', 600)
  const wl = [ctx.measureText(labels[0]).width, ctx.measureText(labels[1]).width]
  font(ctx, h * .74, 'number')
  const ws = ctx.measureText(text).width
  const clockW = (font(ctx, h * .56, 'number'), ctx.measureText('0:00.0').width)
  const total = h * .5 + 12 + wl[0] + 16 + ws + 16 + wl[1] + 12 + h * .5 + 28 + clockW + 36
  const left = sx
  ctx.fillStyle = 'rgba(8,18,24,.78)'
  ctx.beginPath(); ctx.roundRect(left, sy, total, h, h / 2); ctx.fill()
  let x = left + 18
  const cy = sy + h / 2
  const dot = team => { ctx.beginPath(); ctx.arc(x + h * .2, cy, h * .2, 0, Math.PI * 2); ctx.fillStyle = kit[team].shirt; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = T.chalk; ctx.stroke(); x += h * .4 + 10 }
  const word = (t, w, kind, px, colour = T.chalk) => { font(ctx, px, kind, kind === 'label' ? 600 : 700); ctx.fillStyle = colour; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(t, x, cy + 2); x += w }
  dot(0); word(labels[0], wl[0] + 16, 'label', h * .5); word(text, ws + 16, 'number', h * .74); word(labels[1], wl[1] + 10, 'label', h * .5); dot(1)
  x += 14
  word(clockText(now.t + (spec.clockOffset ?? 0), true), clockW, 'number', h * .56, T.dim)
  let cx = tall ? S.x : left + total + 16
  const cyTop = tall ? sy + h + 14 : sy + (h - h * .86) / 2
  if (spec.label) cx += chip(ctx, spec.label, cx, cyTop, { h: h * .86, kind: 'display', px: h * .52,
    bg: spec.role === 'learned' ? T.learned : spec.role === 'hand' ? T.hand : T.chalk, fg: spec.role === 'learned' ? '#2a0716' : T.night }) + 14
  if (now.rate < 1) chip(ctx, Math.round(now.rate * 100) / 100 + '× speed', cx, cyTop, { h: h * .86, bg: T.chalk, fg: T.night })
  curtain(ctx, W, H, i, frames, spec.fps)
  if (spec.sample) watermark(ctx, W, H)
}

async function grab(i, type = 'image/png') {
  const now = spec.at(i / spec.fps)
  // Render and copy in one task: the WebGL buffer is only guaranteed until
  // the page yields.
  const pose = draw3d(now.t * spec.hz)
  const ctx = out.getContext('2d', { alpha: false })
  ctx.drawImage(gl, 0, 0)
  overlay(ctx, now, pose, i)
  const blob = await new Promise(done => out.toBlob(done, type, .97))
  const bytes = new Uint8Array(await blob.arrayBuffer())
  let text = ''
  for (let j = 0; j < bytes.length; j += 32768) text += String.fromCharCode.apply(null, bytes.subarray(j, j + 32768))
  return btoa(text)
}

window.__media = { init, grab }
