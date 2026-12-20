const $ = id => document.getElementById(id)
const node = (tag, value = '', style = '') => {
  const item = document.createElement(tag)
  item.textContent = value
  if (style) item.className = style
  return item
}
const player = id => id ? id.replace('home-', 'Home ').replace('away-', 'Away ') : 'unknown teammate'
const ms = value => value == null ? 'None' : Number(value.toFixed(3)).toLocaleString('en-US', { maximumFractionDigits: 3 }) + ' ms'
const action = kick => kick ? kick.action === 'pass' ? 'Pass to ' + player(kick.receiver) :
  kick.action === 'carry' ? 'Carry' : 'Shoot' : 'No choice'
const issued = (a, time) => a.choices.find(c => c.tick === time)
const request = a => a.requests.find(c => c.action === 'pass')
const target = a => a.impact?.powered ? issued(a, a.impact.origin)?.receiver : null
const stop = { pass: 'No direct reception', other: 'Another player intervened', whistle: 'Play stopped',
  shared: 'Simultaneous contact', differentKick: 'A different kick', timeout: 'Time ran out' }
let group = 'earlier'

function path(row, title, { arm, observed: result, lastCommand }) {
  const item = node('div', '', 'path')
  const head = node('div', '', 'path-head')
  const body = node('div', '', 'path-body')
  const info = node('div', '', 'metrics')
  const line = node('div', '', 'route')
  line.setAttribute('aria-hidden', 'true')
  const choice = arm.choices[0]
  head.append(node('strong', title), node('small', result.direct ? 'Received by ' + player(result.direct) : stop[arm.stop]))
  function entry(label, t, type) {
    const cell = node('div')
    cell.append(node('small', label), node('strong', ms(t)))
    info.append(cell)
    if (t != null) {
      const marker = node('i', '', type)
      marker.style.setProperty('--position', t / 3000)
      marker.title = label + ' / ' + ms(t)
      line.append(marker)
    }
  }
  entry(action(choice), choice ? (choice.tick - row.tick) * 50 : null, 'choice')
  entry(result.request == null ? 'Pass request' : 'Ask for ' + player(issued(arm, request(arm)?.origin)?.receiver),
    result.request == null ? null : result.request * 1000, 'request')
  entry(result.strike == null ? 'Pass strike' : 'Kick to ' + player(target(arm)),
    result.strike == null ? null : result.strike * 1000, 'strike')
  body.append(info, line)
  item.append(head, body)
  $('paths').append(item)

  const detail = node('article')
  detail.append(node('h3', title))
  for (const pick of arm.choices) {
    detail.append(node('p', ms(50 * (pick.tick - row.tick)) + ' / ' + action(pick) +
      ' / Aim (' + pick.aim.x.toFixed(2) + ', ' + pick.aim.y.toFixed(2) + ') m / ' + pick.swing.toFixed(2) + ' m/s'))
    const candidates = pick.candidates.map(player)
    detail.append(node('small', candidates.length ? 'Eligible teammates / ' + candidates.join(', ') : 'No eligible teammate.'))
  }
  if (!choice) detail.append(node('p', 'No new kick choice.'))
  const { action: kind, target: aim, facing, swing } = lastCommand
  detail.append(node('p', 'Last live command at ' + ms(50 * (arm.last - row.tick)) + ' / ' + kind +
    ' / Move to (' + aim.x.toFixed(2) + ', ' + aim.y.toFixed(2) + ') m / Face ' + facing.toFixed(3) +
    ' rad / Swing ' + swing.toFixed(2) + ' m/s.'))
  $('decisions').append(detail)
}
