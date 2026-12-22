import { deliveries, fork, play, screen, degrees, delta, norm, hz } from './passage.mjs'
import { score } from './score.mjs'
const [seed, seconds, mode] = process.argv.slice(2)
const base = play({ seed: +seed, seconds: +seconds + 7, size: 11 })
const format = n => n == null ? '-' : n.toFixed(2)
for (const feed of deliveries(base, +seconds)) {
  const screened = screen(base, feed, { mode })
  if (!screened.ask) continue
  const { alt, reads } = fork(base, feed, screened, { mode }, undefined, undefined, true)
  const row = score(alt, feed)
  const target = screened.reads.at(-1).to
  const b = alt.events[feed.i + 1]
  console.log(feed.mate, target, screened.tick, format(screened.reads.at(-1).seconds), row.first?.kind,
    row.first?.id, row.second?.id, row.next?.id, reads.filter(r => r.why !== 'pass')[0]?.why)
  if (row.received && b?.c) {
    const { incident, afterStep, request } = b.c
    const aim = delta(b.position, screened.ask.aim)
    const recipient = alt.frames[row.tick].players.find(p => p.id === target)
    const mate = delta(b.position, recipient)
    console.log('  aim,actual,turn,error,mateError,range,mateRange,exit,cone',
      [degrees(incident, aim), row.angle, degrees(incident, {x: Math.cos(request.facing), y: Math.sin(request.facing)}),
        degrees(afterStep, aim), degrees(afterStep, mate), norm(aim), norm(mate), norm(afterStep), row.cone].map(format).join(' '))
  }
  if (process.env.FOCUS && feed.mate !== process.env.FOCUS) continue
  if (!process.env.FOCUS) continue
  for (const r of reads) {
    const { view: { self: p, ball: q }, intent: usual } = alt.watches[r.tick]
    const f = alt.frames[r.tick], i = f.players.findIndex(x => x.id === p.id), boot = f.boots[i]
    const v = Math.hypot(q.vx,q.vy)
    const along = a => ((a.x-q.x)*q.vx + (a.y-q.y)*q.vy)/v
    const across = a => ((a.y-q.y)*q.vx - (a.x-q.x)*q.vy)/v
    console.log('  ', r.tick, r.why, usual.action, [r.seconds, v, along(p), across(p), across(boot), across(f.intents[i].target),
      (p.vy*q.vx-p.vx*q.vy)/v, boot.swing, p.facing, f.intents[i].facing].map(format).join(' '))
  }
}
