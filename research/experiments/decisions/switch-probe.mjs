import { hz } from './audit.mjs'

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const status = f => f.reason ?? f.status

// Price exactly the original kick at the later observation. Swap only the
// indicated parts of the actor's own forecast. No new sightings are supplied.
function compare(x, predicted, original) {
  const { belief, ball, boot, estimate, receiver, rivals, options, field, forecastRelease, passPath } = x
  function risk(body, motion) {
    const f = forecastRelease(body ? predicted.runner : belief.self, motion ? predicted.seen : ball,
      original, options, body ? predicted.boot : boot, structuredClone(motion ? predicted.state : estimate))
    if (f.status !== 'known') return status(f)
    return passPath(f.launch, receiver, rivals, field, f.delay)?.risk ?? 'out'
  }
  const actual = risk(false, false)
  if (!predicted || ball.age || ball.motionUnknown) return { actual }
  return {
    actual, body: risk(true, false), ball: risk(false, true), both: risk(true, true),
    playerError: distance(predicted.runner, belief.self), bootError: distance(predicted.boot, boot),
    ballError: distance(predicted.seen, ball),
    velocityError: Math.hypot(predicted.seen.vx - ball.vx, predicted.seen.vy - ball.vy)
  }
}

// Hold the initial ball flight fixed. Advance each set of private sightings
// from its own timestamp to the original predicted release.
export function race(initial, x, elapsed) {
  const { launch, delay } = initial.forecast
  const remaining = delay - elapsed
  if (remaining < 0) return
  const risk = (receiver, rivals) => x.passPath(launch,
    receiver ? x.receiver : initial.receiver, rivals ? x.rivals : initial.rivals,
    x.field, rivals ? remaining : delay, receiver ? remaining : delay)?.risk ?? 'out'
  return { initial: risk(false, false), receiver: risk(true, false),
    rivals: risk(false, true), both: risk(true, true) }
}

export function probe(id, route, original, reference) {
  const { tick, target } = route
  let done = false, lastReset, current, checked, initial
  const path = [], rankings = []
  const active = belief => !done && belief.tick >= tick && belief.self.id === id
  return {
    reference, rankings,
    before(at, events) {
      if (at > tick && events.some(e => e.player !== id || !['control', 'touch'].includes(e.kind))) done = true
    },
    start(belief, receiver) {
      if (active(belief) && belief.tick === tick && receiver?.id === target) return path
    },
    observe(x) {
      if (!active(x.belief) || x.receiver.id !== target) return
      if (x.recheck || x.belief.tick === tick) this.sample?.({
        at: x.belief.tick, recheck: !!x.recheck, receiver: x.receiver, rivals: x.rivals,
        forecast: x.forecast, field: x.field, aim: x.kick.aim
      })
      if (x.belief.tick === tick && !x.recheck) {
        this.delay = x.forecast.delay
        initial = structuredClone({ forecast: x.forecast, receiver: x.receiver, rivals: x.rivals })
      }
      if (x.recheck) checked = { tick: x.belief.tick, status: status(x.forecast) }
      else current = x
    },
    reset(belief, why) {
      if (active(belief) && belief.tick > tick) lastReset = { tick: belief.tick, ...why }
    },
    choose(d, facts) {
      if (!active(d.belief)) return
      const at = d.belief.tick
      const index = d.candidates.findIndex(c => c.kick.route?.id === target)
      const best = d.candidates[d.win]
      const offered = d.candidates[index]
      const prior = d.prior?.kick.route?.id
      const same = prior === target
      const state = current?.belief.tick === at ? current : undefined
      rankings.push({
        at, prior, reset: lastReset, checked: checked?.tick === at ? checked.status : undefined,
        winner: best.kick.route?.id ?? best.kick.action, pressure: facts.pressure,
        status: facts.routes.find(r => r.id === target)?.status ?? 'unlisted',
        risk: offered?.kick.route.risk, gap: offered && best.utility - offered.utility,
        race: state && index !== d.win ? race(initial, state, (at - tick) / hz) : undefined,
        comparison: state && index !== d.win ? compare(state, path[at - tick], original) : undefined
      })
      lastReset = undefined
      if (!same || !offered) done = true
      if (index === d.win) return
      if (!reference || done) { done = true; return }
      this.changedAt ??= at
      return index
    }
  }
}
