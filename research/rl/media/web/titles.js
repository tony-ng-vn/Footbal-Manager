// Opening and closing cards for a reel. The only decoration is the pitch's
// own geometry: a halfway line and centre circle chalked on as the card opens.
import { T, font, fit, block, safe, ground, curtain, clamp, ease, ramp } from './theme.js'
import { normalise, verdictChip } from './verdict.js'

function chalk(ctx, W, H, k, low = false) {
  // Centre circle and halfway line, drawn on with progress k.
  const cx = W / 2, cy = low ? H * .74 : H * .7, r = Math.min(W, H) * .3
  ctx.save()
  ctx.strokeStyle = 'rgba(243,246,241,.2)'
  ctx.lineWidth = Math.max(4, W * .005)
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ease.inOut(k))
  ctx.stroke()
  const half = W * .6 * ease.out(k)
  ctx.beginPath()
  ctx.moveTo(cx - half, cy)
  ctx.lineTo(cx + half, cy)
  ctx.stroke()
  ctx.fillStyle = 'rgba(243,246,241,.3)'
  ctx.beginPath()
  ctx.arc(cx, cy, ctx.lineWidth * 1.6, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
  return { cx, cy, r }
}

export function titleScene(ctx, spec) {
  const { width: W, height: H, fps } = spec
  const S = safe(W, H), tall = H / W > 1.5
  const frames = Math.max(1, Math.round((spec.seconds ?? 2) * fps))
  function draw(i) {
    // A settled card is drawn finished from its first frame, as a poster.
    const o = frames === 1 || spec.settled ? 9 : i / fps
    ground(ctx, W, H)
    const mark = chalk(ctx, W, H, ramp(o, 0, 1.1))
    // The learner's marker rolls in along the halfway line and stops on the spot.
    const k = ease.out(ramp(o, .15, 1.0))
    const bx = mark.cx - W * .6 * (1 - k)
    ctx.beginPath(); ctx.arc(bx, mark.cy, W * .022, 0, Math.PI * 2)
    ctx.fillStyle = T.learned; ctx.fill()
    ctx.lineWidth = W * .005; ctx.strokeStyle = T.chalk; ctx.stroke()
    let y = S.y + (tall ? 40 : 10)
    if (spec.kicker) {
      ctx.save()
      ctx.globalAlpha = ease.out(ramp(o, 0, .4))
      font(ctx, tall ? 36 : 30, 'label', 700)
      ctx.fillStyle = T.dim
      ctx.textAlign = 'left'
      ctx.textBaseline = 'top'
      ctx.fillText(spec.kicker, S.x, y)
      ctx.restore()
      y += tall ? 64 : 52
    }
    ctx.save()
    ctx.globalAlpha = ease.out(ramp(o, .05, .5))
    const t = block(ctx, spec.title ?? '', S.x, y + 16 * (1 - ease.out(ramp(o, .05, .5))), S.w - (tall ? 0 : 150), tall ? 132 : W > H ? 120 : 104,
      { kind: 'display', maxLines: tall ? 4 : 3, leading: .98, min: 60 })
    ctx.restore()
    y += t.height + (tall ? 36 : 26)
    if (spec.subtitle) {
      ctx.save()
      ctx.globalAlpha = ease.out(ramp(o, .35, .85))
      block(ctx, spec.subtitle, S.x, y, S.w * (tall ? 1 : .8), tall ? 44 : 36, { weight: 600, maxLines: 4, color: T.dim, leading: 1.26 })
      ctx.restore()
    }
    if (frames > 1) curtain(ctx, W, H, i, frames, fps, spec.settled ? { open: 0 } : undefined)
  }
  return { frames, draw }
}

export function endScene(ctx, spec) {
  const { width: W, height: H, fps } = spec
  const S = safe(W, H), tall = H / W > 1.5
  const frames = Math.max(1, Math.round((spec.seconds ?? 2) * fps))
  function draw(i) {
    // A settled card is drawn finished from its first frame, as a poster.
    const o = frames === 1 || spec.settled ? 9 : i / fps
    ground(ctx, W, H)
    chalk(ctx, W, H, 1, true)
    let y = S.y + (tall ? 60 : 16)
    const a = (from, to) => ease.out(ramp(o, from, to))
    if (spec.verdict) {
      ctx.save()
      ctx.globalAlpha = a(0, .35)
      verdictChip(ctx, normalise(spec.verdict), S.x, y, { h: tall ? 84 : 70, maxWidth: S.w })
      ctx.restore()
      y += (tall ? 84 : 70) + 36
    }
    ctx.save()
    ctx.globalAlpha = a(.05, .45)
    const t = block(ctx, spec.title ?? '', S.x, y, S.w - (tall ? 0 : 150), tall ? 112 : 92, { kind: 'display', maxLines: 4, leading: 1.0, min: 56 })
    ctx.restore()
    y += t.height + 32
    ;(spec.lines ?? []).forEach((line, k) => {
      ctx.save()
      ctx.globalAlpha = a(.25 + k * .12, .7 + k * .12)
      y += block(ctx, line, S.x, y, S.w * (tall ? 1 : .8), tall ? 40 : 32, { weight: 600, maxLines: 3, color: T.dim, leading: 1.26 }).height + 20
      ctx.restore()
    })
    if (spec.footer) {
      font(ctx, tall ? 30 : 26, 'label', 600)
      ctx.fillStyle = T.faint
      ctx.textAlign = 'left'
      ctx.textBaseline = 'bottom'
      fit(ctx, spec.footer, S.w, tall ? 30 : 26, 'label', 600)
      ctx.fillText(spec.footer, S.x, S.y + S.h)
    }
    if (frames > 1) curtain(ctx, W, H, i, frames, fps, spec.settled ? { open: 0 } : undefined)
  }
  return { frames, draw }
}
