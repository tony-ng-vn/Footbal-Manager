import { field, type Belief, type Intent, type Point, type Team } from '../../../src/small-match/model.ts'
import { support } from '../../../src/small-match/team.ts'
import { distance } from '../evaluation/events.ts'

export const ownGoal = (team: Team) => ({ x: (team ? 1 : -1) * field.length / 2, y: 0 })
export const pressureRadius = 1.5
export type Cover = 'covered' | 'elsewhere' | 'unseen'

export function inLane(ball: Point, goal: Point, mate: Point) {
  const dx = goal.x - ball.x, dy = goal.y - ball.y
  const x = mate.x - ball.x, y = mate.y - ball.y
  const along = x * dx + y * dy
  return along > 0 && along < dx * dx + dy * dy &&
    Math.abs(x * dy - y * dx) <= distance(ball, goal) * field.goalWidth / 2
}

// The existing brain has already chosen a pursuer. Never replace an approach
// with a kick aim, an incoming reception or a teammate's support run.
export function opportunity(view: Belief, plan: Intent): { cover: Cover, screen: Intent } | undefined {
  const { self, others, ball, restart } = view
  if (plan.action !== 'chase' || plan.aim || restart || !ball || ball.age !== 0) return
  if (!others.some(p => p.team !== self.team && p.age === 0 && distance(p, ball) <= pressureRadius)) return
  const screen = support(view)
  if (screen.action !== 'cover') return

  const goal = ownGoal(self.team)
  let cover: Cover = 'unseen'
  for (const mate of others) {
    if (mate.team !== self.team || mate.age !== 0) continue
    cover = 'elsewhere'
    if (inLane(ball, goal, mate)) {
      cover = 'covered'
      break
    }
  }
  return { cover, screen }
}
