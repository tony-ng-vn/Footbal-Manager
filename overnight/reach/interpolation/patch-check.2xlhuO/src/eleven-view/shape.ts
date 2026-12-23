import type { Frame, Player } from '../types.ts'
import type { Point } from '../small-match/model.ts'
import { skyAndRed } from '../body/match.ts'

// At full pitch scale a shirt is only a few pixels across. Leave each
// athlete visible and label the same interpolated pose the camera sees.
export function shirt(layer: HTMLElement, p: Pick<Player, 'team' | 'keeper' | 'number' | 'id'>,
  name: string, select: () => void) {
  const kit = skyAndRed[p.team][p.keeper ? 'keeper' : 'outfield']
  const button = document.createElement('button')
  button.value = p.id
  button.textContent = String(p.number)
  button.setAttribute('aria-label', 'Inspect ' + name)
  button.style.backgroundColor = kit.shirt
  button.style.color = kit.print
  button.onclick = select
  layer.append(button)
  return button
}

// Separate nearby labels in screen pixels. Solve from the current picture
// on every draw so seeking backwards gives exactly the same placement.
function clear(a: Point, b: Point, gap: number, share = 1) {
  const dx = a.x - b.x, dy = a.y - b.y
  if (dx * dx + dy * dy >= gap * gap) return
  const d = Math.hypot(dx, dy)
  const x = d ? dx * (gap / d - 1) : gap, y = d ? dy * (gap / d - 1) : 0
  a.x += share * x
  a.y += share * y
  if (share < 1) {
    b.x -= (1 - share) * x
    b.y -= (1 - share) * y
  }
}

export function labelShape(pose: Frame, project: (p: Point) => Point, labels: HTMLButtonElement[], ring: HTMLElement) {
  const width = window.innerWidth, height = window.innerHeight
  const scale = Math.min(1, Math.max(.7, Math.min(width, height) / 660))
  const step = 19 * scale
  const ball = project(pose.ball)
  const players = pose.players.map(p => project(p))
  const placed = players.map((p, i) => {
    // Close to a challenge, label outwards from the ball. Farther away
    // keep the teams on opposite sides of their shirts.
    const dx = p.x - ball.x, dy = p.y - ball.y
    const d = Math.hypot(dx, dy)
    const weight = Math.min(1, Math.max(0, 2 - d / step))
    const push = weight * step / (d || 1)
    return { x: p.x + dx * push, y: p.y + dy * push + (pose.players[i].team ? 1 : -1) * step * (1 - weight) }
  })
  for (let pass = 0; pass < 4; pass++) {
    for (const [i, p] of placed.entries()) {
      for (let j = 0; j < i; j++) clear(p, placed[j], step, .5)
      for (const q of players) clear(p, q, step * .7)
      clear(p, ball, step)
      p.x = Math.max(step / 2, Math.min(width - step / 2, p.x))
      p.y = Math.max(step / 2, Math.min(height - step / 2, p.y))
    }
  }
  const move = (node: HTMLElement, p: Point) => {
    node.style.transform = `translate(${p.x}px,${p.y}px) scale(${scale})`
  }
  move(ring, ball)
  placed.forEach((p, i) => {
    // A later pair can displace an earlier label. Keep the ball clear.
    clear(p, ball, step)
    move(labels[i], p)
  })
}
