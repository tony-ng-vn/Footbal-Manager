// Additional falsification only. Read the same physical measurement helper as
// the original trials and the frozen reach code from this checkout.
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { measure } from './stock/research/phase1/reach/deliveries.ts'
import { runner } from './stock/research/contact/drills.ts'
const { passTime, meetingPoint, arrival, danger } = await import(pathToFileURL(resolve('src/small-match/perception/reach.ts')))
const paths = [], errors = []
for (let i = 0; i < 120; i++) {
  const swing = (i + .5) / 10
  const heading = (i * .863) % (2 * Math.PI)
  for (const phase of [0, .03, .25, .5, .97]) {
    const { stop, arrival: measured } = measure(swing, heading, phase ? 'sweep' : 'impact', phase)
    const past = passTime(stop + 1e-6, swing)
    const at = passTime(stop, swing)
    const hair = passTime(stop - 1e-6, swing)
    const near = Math.max(0, stop - .0005)
    const forecast = passTime(near, swing)
    const error = forecast === undefined ? null : Math.abs(forecast - measured(near))
    const result = { swing, heading, phase, stop, past, at, hair, error }
    paths.push(result)
    if (past !== undefined || error === null || error > .25) errors.push(result)
  }
}
const lane = []
for (const sign of [-1, 1]) for (const heading of [0, .53, -.4]) {
  const x = Math.cos(heading) * sign, y = Math.sin(heading) * sign
  const from = {x:-45*x,y:-45*y}
  const at = d => ({x:from.x+x*d,y:from.y+y*d})
  const {stop, arrival: measured} = measure(11, heading + (sign===1?0:Math.PI), 'sweep', .37)
  for (const metres of [38, 40, 50, 60, 70, 75, 80, 82.5, 85, 90]) {
    for (const speed of [-6, 0, 6]) {
      const aim = at(metres)
      const receiver = {...runner(aim.x,aim.y), vx:speed*x,vy:speed*y}
      const point = meetingPoint(from, aim, 11, receiver)
      const canBeatStop = .2 + arrival(receiver, at(stop)) <= measured(stop)
      if (point) {
        const d = Math.hypot(point.x-from.x,point.y-from.y)
        const time = measured(d)
        assert(time !== undefined && .2 + arrival(receiver,point) <= time)
        assert(Number.isFinite(passTime(d,11)))
        const marker = {...runner(point.x,point.y),team:1,age:0}
        assert.equal(danger([marker],from,point,7,11),1)
        lane.push({sign,heading,metres,speed,d,time,canBeatStop})
      } else lane.push({sign,heading,metres,speed,canBeatStop})
    }
  }
}
console.log(JSON.stringify({halfKnots:paths.length,overshoots:paths.filter(p=>p.past!==undefined).length,
  exactDeclined:paths.filter(p=>p.at===undefined).length, oneMicrometreBeforeDeclined:paths.filter(p=>p.hair===undefined).length,
  halfMmBeforeMaxError:Math.max(...paths.map(p=>p.error??0)), errors,
  lanes:lane.length, meetings:lane.filter(r=>r.d).length, earlyRejected:lane.filter(r=>!r.d&&r.canBeatStop),
  lateAccepted:lane.filter(r=>r.d&&!r.canBeatStop), examples:lane.filter(r=>r.sign===1&&r.heading===0&&r.speed===0)},null,2))
assert.equal(errors.length,0)
