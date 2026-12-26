import assert from 'node:assert/strict'
import { execution, hz, load, windowEvents } from './audit.mjs'

const live = e => ['touch', 'strike', 'control'].includes(e.kind)
const rounded = n => Math.round(n * 1e6) / 1e6

export function measure(row, seconds) {
  const { d, self, tick } = row
  const events = windowEvents(row, seconds)
  const stop = events.find(e => !live(e))
  const before = stop ? events.slice(0, events.indexOf(stop)) : events
  const contested = before.some((e, i) => i && before[i - 1].time === e.time && before[i - 1].player !== e.player)
  const play = before.filter(e => e.kind !== 'touch')
  const review = play.some((e, i) => e.time === stop?.time ||
    (i && play[i - 1].time === e.time && play[i - 1].player !== e.player))
  const side = e => e.player === self.id ? 'actor' : e.team === self.team ? 'teammate' : 'opponent'
  const fact = e => e ? {
    side: side(e), player: e.player, kind: e.kind, action: e.action,
    seconds: rounded(e.time - tick / hz),
    metres: rounded(d.direction * (e.position.x - d.belief.ball.x))
  } : null

  // Keep the execution audit separate. A deflection can interrupt a delivery
  // without resolving who controls or strikes the ball next.
  const start = play.findIndex(e => side(e) !== 'actor' || e.kind === 'strike')
  const first = play[start]
  const strike = first && side(first) === 'actor' ? first : null
  const next = strike ? play[start + 1] : first
  const opponent = play.find(e => side(e) === 'opponent')
  const team = start < 0 ? [] : play.slice(start, opponent ? play.indexOf(opponent) : play.length)
  let carryStrikes = 0
  for (const e of team) {
    if (side(e) !== 'actor') break
    if (e.kind === 'control') continue
    if (e.action !== 'carry') break
    carryStrikes++
  }
  return {
    execution: execution(row, seconds), contested, review,
    stop: stop ? { kind: stop.kind, seconds: rounded(stop.time - tick / hz) } : null,
    strike: fact(strike), next: fact(next),
    result: review ? 'review' : next ? side(next) : stop ? 'stoppage' : 'unresolved',
    lastTeam: fact(team.at(-1)), opponent: fact(opponent),
    opponentControl: fact(play.find(e => side(e) === 'opponent' && e.kind === 'control')),
    teammate: fact(team.find(e => side(e) === 'teammate')),
    carryStrikes
  }
}

function median(xs) {
  if (!xs.length) return null
  const sorted = xs.toSorted((a, b) => a - b)
  const i = Math.floor(sorted.length / 2)
  return { n: xs.length, value: rounded((sorted[i] + sorted[sorted.length - 1 - i]) / 2) }
}

const own = x => ['actor', 'teammate'].includes(x.result)
function summary(rows) {
  const valid = rows.filter(x => !x.review)
  return {
    n: rows.length, contested: rows.filter(x => x.contested).length,
    next: Object.fromEntries(Object.entries(Object.groupBy(rows, x => x.result)).map(([k, v]) => [k, v.length])),
    exposed: valid.filter(x => x.opponent).length, opponentControl: valid.filter(x => x.opponentControl).length,
    ownThenOpponent: valid.filter(x => own(x) && x.opponent).length,
    teammateBeforeOpponent: valid.filter(x => x.teammate).length,
    repeatedCarries: valid.filter(x => x.carryStrikes >= 2).length,
    repeatedWithoutGain: valid.filter(x => x.carryStrikes >= 2 && x.lastTeam.metres <= 0).length,
    strikeSeconds: median(valid.filter(x => x.strike).map(x => x.strike.seconds)),
    nextSeconds: median(valid.filter(x => x.next).map(x => x.next.seconds)),
    nextOwnMetres: median(valid.filter(own).map(x => x.next.metres)),
    lastTeamMetres: median(valid.filter(x => x.lastTeam).map(x => x.lastTeam.metres))
  }
}

function compare(pairs) {
  const valid = pairs.filter(p => !p.pass.review && !p.carry.review)
  const matched = valid.filter(p => own(p.pass) && own(p.carry))
  const split = test => Object.fromEntries(Object.entries(Object.groupBy(valid, p =>
    test(p.pass) ? test(p.carry) ? 'both' : 'passOnly' : test(p.carry) ? 'carryOnly' : 'neither'
  )).map(([k, v]) => [k, v.length]))
  return {
    pass: summary(pairs.map(p => p.pass)), carry: summary(pairs.map(p => p.carry)),
    ownNext: split(own), exposure: split(x => x.opponent), controlAgainst: split(x => x.opponentControl),
    teammate: split(x => x.teammate), ownNextPassMinusCarryMetres: median(matched.map(p =>
      p.pass.next.metres - p.carry.next.metres)),
    ownNextPassMinusCarrySeconds: median(matched.map(p => p.pass.next.seconds - p.carry.next.seconds))
  }
}

if (import.meta.main) {
  const { primary, challenges } = load(process.argv[2])
  const cases = Object.groupBy(primary, r => r.opening + '/' + r.id)
  const report = {}
  for (const seconds of [4, 6]) {
    const pairs = Object.entries(cases).map(([id, rows]) => {
      assert.equal(rows.length, 2)
      const [a, b] = rows.map(r => r.branch.plan.kick.action)
      assert.deepEqual([a, b].sort(), ['carry', 'pass'])
      return { id, original: a, reconsidering: !!rows[0].d.active,
        [a]: measure(rows[0], seconds), [b]: measure(rows[1], seconds) }
    })
    const extra = challenges.map(r => ({ id: r.opening + '/' + r.id, ...measure(r, seconds) }))
    report[seconds] = { summary: compare(pairs), lowerPass: summary(extra), pairs, extra }
  }
  console.log(JSON.stringify(report, null, 2))
}
