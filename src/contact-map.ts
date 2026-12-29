import { RADIUS, type Swing } from './physics/types.ts'

export function createContactMap(canvas: HTMLCanvasElement, current: () => Swing) {
  // Sliders mutate the same swing and presets replace it. Keep only the values we painted.
  let painted: { side: number, height: number, w: number, h: number, dpr: number } | undefined

  function draw() {
    const { side, height } = current()
    const { clientWidth: w, clientHeight: h } = canvas
    const dpr = window.devicePixelRatio || 1
    const ctx = canvas.getContext('2d')
    const available = ctx && w && h && !ctx.isContextLost?.()
    if (available && painted && painted.side === side && painted.height === height &&
        painted.w === w && painted.h === h && painted.dpr === dpr && !resets.takeRecords().length) return

    painted = undefined
    const miss = Math.hypot(side, height) >= RADIUS
    canvas.setAttribute('aria-label', `Swing offset in centimetres, right ${+(side * 100).toFixed(1)}, up ${+(height * 100).toFixed(1)}. ${miss ? 'Miss' : 'On ball'}.`)
    if (!available) return

    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    resets.takeRecords() // Ignore our own dimension writes.
    paint(ctx, w, h, side, height, miss)
    painted = { side, height, w, h, dpr }
  }

  function repaint() {
    painted = undefined
    draw()
  }
  // Even assigning the same width clears the bitmap without a layout resize.
  const resets = new MutationObserver(repaint)
  resets.observe(canvas, { attributeFilter: ['width', 'height'] })
  canvas.addEventListener('contextlost', () => { painted = undefined })
  canvas.addEventListener('contextrestored', repaint)
  new ResizeObserver(draw).observe(canvas)
  function watchDensity() {
    matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change', () => {
      watchDensity()
      draw()
    }, { once: true })
  }
  watchDensity()
  return draw
}

/** Orthographic projection looking along the swing. Screen Y points down. */
function paint(ctx: CanvasRenderingContext2D, w: number, h: number, side: number, height: number, miss: boolean) {
  ctx.scale(ctx.canvas.width / w, ctx.canvas.height / h)
  ctx.translate(w / 2, h / 2)

  const scale = Math.min(w, h) / .28 // 12 cm each way, plus space for the reticle
  const r = RADIUS * scale

  // Draw panels in units of ball radius, then shade the entire sphere.
  ctx.save()
  ctx.scale(r, r)
  ctx.beginPath()
  ctx.arc(0, 0, 1, 0, 2 * Math.PI)
  ctx.clip()
  ctx.fillStyle = '#f4f7f4'
  ctx.fill()
  ctx.fillStyle = '#364249'
  ctx.strokeStyle = '#a0abae'
  ctx.lineWidth = .014
  const turn = Math.PI * 2 / 5
  ctx.beginPath()
  for (let i = 0; i < 5; i++) ctx.lineTo(.38 * Math.sin(turn * i), -.38 * Math.cos(turn * i))
  ctx.fill()
  for (let i = 0; i < 5; i++) {
    ctx.beginPath()
    ctx.moveTo(0, -.38)
    ctx.lineTo(0, -.76)
    ctx.moveTo(.27, -.88)
    ctx.lineTo(.59, -.81)
    ctx.lineTo(.75, -.53)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, -.74)
    ctx.lineTo(.27, -.88)
    ctx.lineTo(.21, -1.02)
    ctx.lineTo(-.21, -1.02)
    ctx.lineTo(-.27, -.88)
    ctx.fill()
    ctx.rotate(turn)
  }
  const shade = ctx.createRadialGradient(-.32, -.36, .06, 0, 0, 1)
  shade.addColorStop(0, '#ffffff42')
  shade.addColorStop(.56, '#ffffff00')
  shade.addColorStop(1, '#15202568')
  ctx.fillStyle = shade
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()

  ctx.strokeStyle = '#139aae'
  ctx.setLineDash([4, 3])
  ctx.beginPath()
  ctx.moveTo(-r - 8, 0)
  ctx.lineTo(r + 8, 0)
  ctx.moveTo(0, -r - 8)
  ctx.lineTo(0, r + 8)
  ctx.stroke()
  ctx.setLineDash([])
  if (w / 2 - r >= 55) {
    ctx.fillStyle = '#a3b1b7'
    ctx.font = '10px system-ui'
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'right'
    ctx.fillText('−11 cm', -r - 14, 0)
    ctx.textAlign = 'left'
    ctx.fillText('+11 cm', r + 14, 0)
  }

  ctx.translate(side * scale, -height * scale)
  ctx.beginPath()
  ctx.arc(0, 0, 5, 0, 2 * Math.PI)
  ctx.fillStyle = miss ? '#ff5757' : '#c8fa64'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = '#101719'
  ctx.stroke()
}
