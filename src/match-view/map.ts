import { grassColour } from '../grass.ts'
import { RADIUS as displayRadius } from '../physics/types.ts'
import type { Point } from '../small-match/model.ts'
import { paint, smallPitch as field } from './pitch.ts'
import type { Pose } from './timeline.ts'
import type { Viewport } from './view.ts'
export { mount } from './view.ts'

// WebGL can be blocked on managed devices. Still expose the same match, player
// selection and event controls using the same pitch texture and coordinates.
export function scene(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('This browser could not draw the pitch.')
  const c = ctx
  const { turfWidth, turfDepth } = field
  const map = paint(field, grassColour(turfWidth, turfDepth))
  let scale = 1, portrait = false, width = 0, height = 0
  function fit(viewport: Viewport) {
    width = viewport.width
    height = viewport.height
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    if (portrait !== viewport.portrait) c.clearRect(0, 0, width, height)
    portrait = viewport.portrait
    scale = Math.min((portrait ? height : width) / (field.length + 4), (portrait ? width : height) / (field.width + 2))
  }
  function project(p: Point) {
    return { x: width / 2 + (portrait ? p.y : p.x) * scale, y: height / 2 + (portrait ? -p.x : p.y) * scale }
  }
  function draw(pose: Pose) {
    c.save()
    c.translate(width / 2, height / 2)
    if (portrait) c.rotate(-Math.PI / 2)
    c.scale(scale, scale)
    c.drawImage(map, -turfWidth / 2, -turfDepth / 2, turfWidth, turfDepth)
    c.strokeStyle = 'white'
    c.lineWidth = .1
    for (const side of [-1, 1]) c.strokeRect(side * field.length / 2, -field.goalWidth / 2, side * 1.25, field.goalWidth)
    for (const p of pose.players) {
      c.fillStyle = p.team ? '#2459ff' : '#ffc21c'
      c.beginPath()
      c.arc(p.x, p.y, .39, 0, Math.PI * 2)
      c.fill()
      c.stroke()
    }
    c.fillStyle = 'white'
    c.beginPath()
    c.arc(pose.ball.x, pose.ball.y, displayRadius, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }
  return { fit, draw, project, flat: true }
}
