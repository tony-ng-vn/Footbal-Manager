import { drill, request, rolling, runner, withRunners } from './drills.ts'
import { makeBrain } from '../../src/small-match/player.ts'
import { support } from '../../src/small-match/team.ts'

// Angles in degrees here for the experiment table. Everything passed to the
// engine is in metres, seconds and radians. Change ends without changing IDs.
export const full = { length:105, width:68, goalWidth:7.32, goalHeight:2.44 }
const rad = Math.PI/180

export function goalTrial({
  pitch = full, count = 2, seconds = 2, attack = 0, end = 1, reverse = false, keeper = true,
  range = 8, approach = 0, turn = 0, offset = 2, crossAt = .5, facing = 0,
} = {}) {
  const line = pitch.length/2
  const rotation = end < 0 ? Math.PI : 0
  const angle = rotation + approach*rad
  const ball = rolling(end*(line-range), 0)
  const behind = distance => ({ x:ball.position.x-distance*Math.cos(angle), y:-distance*Math.sin(angle) })
  const origin = behind(2.5)
  const passer = runner(origin.x,origin.y,angle,2,attack)
  const guard = runner(end*(line-1.8),end*offset,rotation+Math.PI+facing*rad,0,1-attack,1)
  guard.keeper = keeper
  const exercise = withRunners({
    players:[passer,guard], ball, seconds,
    command(p,t) {
      if (p.team === guard.team) {
        return request({ x:guard.x, y:t < crossAt ? guard.y : -end*2.5 }, guard.facing, 0, 'cover')
      }
      // Changing just the final yaw leaves the original run-up intact.
      return request(behind(.5), t < .4 ? angle : angle+turn*rad, t >= .4 && t < 1.2 ? 9 : 0)
    },
  },count)
  const { options,from } = drill(exercise)
  if (reverse) {
    from.players.reverse()
    from.boots.reverse()
  }
  const homeDirection = attack ? -end : end
  options.period = { pitch, homeDirection, circle:9.15, opening:attack, startTick:0, score:[0,0], players:exercise.players }
  // Let the existing controller decide when and how to play a restart.
  // Teammates continue with their own movement commands.
  const program = options.brains[0]
  const taking = makeBrain(support,{ pitch,homeDirection })
  const brain = () => {
    const run = program(), resume = taking()
    return sight => sight.restart?.taker === sight.self.id ? resume(sight) : run(sight)
  }
  options.brains = [brain,brain]
  return { options,from,guard:guard.id,passer:passer.id,end }
}
