import { TICK_HZ, type Player } from '../types.ts'
import { skyAndRed } from '../body/match.ts'
import type { Command, Fixture } from '../eleven/match.ts'
import type { Archive } from '../eleven/recording.ts'
import type { MatchEvent, Point } from '../small-match/model.ts'
import type { presentation } from './presentation.ts'

const delay = (t: number) => Math.floor(t).toString().padStart(2, '0')
export const stamp = (tick: number) => delay(tick / TICK_HZ / 60) + ':' + delay(tick / TICK_HZ % 60)
export const fine = (tick: number) => stamp(tick) + '.' + delay(tick % TICK_HZ * (100 / TICK_HZ))

type Inspector = {
  config: Fixture
  archive: Archive
  live: ReturnType<typeof presentation>
  drawn: ReturnType<ReturnType<typeof presentation>['draw']>
  go: (tick: number) => void
  goal?: MatchEvent
  scope?: Document | ShadowRoot
  showMarks?: boolean
}

// Both views use the same decision sample and the same player picker order.
export function showInspector({ config, archive, live, drawn, go, goal, scope = document, showMarks = true }: Inspector) {
  const $ = (id: string) => scope.getElementById(id)!
  const set = (id: string, text: string) => { if ($(id).textContent !== text) $(id).textContent = text }
  const inspector = $('inspect'), choose = $('player') as HTMLSelectElement
  const overlay = scope.querySelector<SVGSVGElement>('#overlay')!

  function label(tag: keyof HTMLElementTagNameMap, text: string, className = '') {
    const node = document.createElement(tag)
    node.className = className
    node.textContent = text
    return node
  }

  type Decision = ReturnType<Archive['inspect']>

  function inspectTime(text: string, tick: number, name: string) {
    const button = label('button', text + fine(tick), name)
    button.onclick = () => {
      inspector.scrollTop = 0
      go(tick)
    }
    return button
  }

  function instruction({ key, before, after }: Command) {
    const distance = Math.abs(after - before)
    if (key === 'support') return after > before ? `Drop ${distance} m deeper to offer a short pass.`
      : `Offer the short pass ${distance} m higher upfield.`
    return after > before ? `Push the line up ${distance} m.` : `Drop the line ${distance} m.`
  }

  function sightings(seen: Decision['tracks'], lost: Decision['tracks']) {
    const list = label('div', '', 'sightings')
    list.append(label('b', 'In sight now / ' + seen.length))
    for (const [i, team] of config.teams.entries()) {
      const numbers = seen.filter(t => t.team === i).map(t => t.number).sort((a, b) => a - b)
      if (numbers.length) list.append(label('div', team.short + ' ' + numbers.join(', '), 'in-sight'))
    }
    if (lost.length) {
      const memory = label('div', '', 'last-seen')
      for (const q of lost.sort((a, b) => a.age - b.age))
        memory.append(label('span', config.teams[q.team].short + ' ' + q.number + ' (' + q.age.toFixed(2) + ' s)'))
      list.append(label('b', 'Last seen / ' + lost.length), memory)
    }
    return list
  }

  const { absolute, picture } = drawn
  const i = choose.selectedIndex
  // At a goal the result tick can show the next kickoff. Read the last
  // decision in play, anchoring every sighting to that same moment.
  const mind = archive.inspect(goal ? absolute - 1 : absolute, i)
  const { players } = mind.tick === absolute ? picture : archive.frame(mind.tick)
  const p = players[i]
  const team = config.teams[p.team]
  const role = team.plan.roles.find(r => r.number === p.number)!
  const seen = mind.tracks.filter(t => t.age === 0)
  const lost = mind.tracks.filter(t => t.age > 0)
  const track = mind.ball
  // A fresh ball update can also be an announced restart spot.
  const ball = !track ? 'Ball position unknown.' : track.age
    ? 'Last ball update ' + track.age.toFixed(2) + ' s ago.' : 'Ball position known now.'
  set('role', team.name + ' / ' + role.duty.replace('-', ' ') + ' / ' + fine(mind.tick))
  const glance = mind.gaze === undefined ? undefined : mind.gaze - p.facing
  const yaw = glance === undefined ? undefined :
    Math.round(Math.atan2(Math.sin(glance), Math.cos(glance)) * 180 / Math.PI)
  const attempt = mind.swing > 0 ? ' Requested swing ' + mind.swing.toFixed(1) + ' m/s.' : ''
  const actual = archive.lastTouch(p.id, goal?.time ?? mind.tick / TICK_HZ)
  const recent = label('div', '', 'recent')
  if (!actual) recent.append('No recorded touch yet.')
  else {
    const centis = Math.round(actual.time * 100)
    const when = stamp(centis * TICK_HZ / 100) + '.' + delay(centis % 100)
    recent.append('Last ' + actual.kind + ' at ' + when + '.')
    if (actual.speed !== undefined) recent.append(' Ball left at ' + actual.speed.toFixed(1) + ' m/s.')
    if (actual.decisionTick !== undefined && actual.decisionTick < mind.tick)
      recent.append(inspectTime('View ' + actual.action + ' request at ', actual.decisionTick, 'request-time'))
  }
  const intent = label('div', '', 'intent')
  intent.append(label('strong', mind.action[0].toUpperCase() + mind.action.slice(1)))
  const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y).toFixed(1) + ' m'
  intent.append(label('span', 'Move ' + distance(p, mind.target), 'move'))
  if (mind.aim && track) intent.append(label('span', 'Aim ' + distance(track, mind.aim), 'aim'))
  const look = label('p', '')
  look.append(label('span', ball, 'ball'))
  if (yaw !== undefined) look.append(yaw === 0 ? ' Looking straight ahead.'
    : ' Looking ' + Math.abs(yaw) + ' deg ' + (yaw < 0 ? 'left' : 'right') + ' of the body.')
  const readout = $('readout')
  readout.replaceChildren(intent)
  if (mind.chosenAt !== undefined && mind.chosenAt < mind.tick && mind.swing)
    readout.append(inspectTime('Aim chosen at ', mind.chosenAt, 'aim-time'))
  readout.append(label('p', mind.reason + attempt), look, sightings(seen, lost), recent)
  const last = archive.changes.findLast(c => c.team === p.team && c.tick <= mind.tick)
  const notes = last ? [
    stamp(last.tick) + ' / ' + instruction(last) + ' ' + last.evidence,
    mind.tick < last.cooldownUntil ? 'Next change available at ' + stamp(last.cooldownUntil) + '.'
      : 'The coach can adjust again.',
  ] : ['Opening instructions in effect.']
  $('coach').replaceChildren(label('strong', 'From the touchline'), ...notes.map(text => label('p', text)))
  if (showMarks && (mind.tick === absolute || goal)) markDecision(p, mind, seen, players)
  else overlay.replaceChildren()

  function markDecision(p: Player, mind: Decision, seen: Decision['tracks'], players: Player[]) {
    const track = mind.ball
    const start = live.project(p)
    const dot = (point: Point, r: number, attrs = 'fill="none"') =>
      `<circle cx="${point.x}" cy="${point.y}" r="${r}" ${attrs}/>`
    function route(from: Point, target: Point, style: string) {
      const to = live.project(target)
      if (Math.hypot(to.x - from.x, to.y - from.y) < 4) return ''
      return `<g class="${style}"><path d="M${from.x} ${from.y}L${to.x} ${to.y}"/>${dot(to, 3)}</g>`
    }
    // Use the scene only to anchor shirts seen on this exact trace. It
    // cannot supply a missing ball or a remembered player's current position.
    const observed = seen.map(t => {
      const index = players.findIndex(q => q.id === t.id)
      return dot(live.project(players[index], 2.15), 3, `fill="${skyAndRed[t.team].outfield.shirt}" data-player="${index}"`)
    }).join('')
    const kit = skyAndRed[p.team].outfield
    const area = overlay.viewBox.baseVal
    const targetAbove = live.project(mind.aim ?? mind.target).y < start.y - 10
    const below = start.y - area.y < 34 || (targetAbove && area.y + area.height - start.y >= 34)
    const y = start.y + (below ? 23 : -23)
    overlay.innerHTML = `<g class="selection">${dot(start, 11)}</g>
      <g class="observed">${observed}</g>
      ${route(start, mind.target, 'move')}
      ${mind.aim && track ? route(live.project(track), mind.aim, 'aim') : ''}
      ${track?.age === 0 ? `<g class="ball">${dot(live.project(track), 4)}</g>` : ''}
      <g class="shirt" transform="translate(${start.x} ${y})">
        <rect x="-12" y="-9" width="24" height="18" rx="5" fill="${kit.shirt}"/>
        <text y="4" text-anchor="middle" fill="${kit.print}">${p.number}</text>
      </g>`
  }
}
