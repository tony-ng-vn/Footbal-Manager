import { RADIUS, type Swing } from './physics/types.ts'

/** Orthographic projection looking along the swing. Screen Y points down. */
export function drawContact(canvas: HTMLCanvasElement, swing: Swing): void {
  const { clientWidth: w, clientHeight: h } = canvas
  const ctx = canvas.getContext('2d')
  if (!ctx || !w || !h) return
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(w * dpr)
  canvas.height = Math.round(h * dpr)
  ctx.scale(canvas.width / w, canvas.height / h)
  ctx.translate(w / 2, h / 2)

  const scale = Math.min(w, h) / .28 // 12 cm each way, plus space for the reticle
  const r = RADIUS * scale
  const miss = Math.hypot(swing.side, swing.height) >= RADIUS
  canvas.setAttribute('aria-label', `Swing offset in centimetres, right ${+(swing.side * 100).toFixed(1)}, up ${+(swing.height * 100).toFixed(1)}. ${miss ? 'Miss' : 'On ball'}.`)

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

  ctx.translate(swing.side * scale, -swing.height * scale)
  ctx.beginPath()
  ctx.arc(0, 0, 5, 0, 2 * Math.PI)
  ctx.fillStyle = miss ? '#ff5757' : '#c8fa64'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = '#101719'
  ctx.stroke()
}
