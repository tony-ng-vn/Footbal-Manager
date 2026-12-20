// Bake detached, measured 20 Hz frames. No simulator or network at view time.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { fixed, full, track } from './attention.ts'
import { opening, play, type Panel } from './drill.ts'
import { learned, randomActor } from './frozen.ts'
import { bearing, deg, normal, type Track } from './perception.ts'
import { receive } from './players.ts'
import { TICK_HZ } from '../../src/types.ts'
import type { Point } from '../../src/small-match/model.ts'

const examples: [number, Panel, boolean, number, string, string][] = [
  [368, 'standard', false, .6, 'The empty shoulder',
    'The first look finds nobody. Watch #7 check the other side, then meet the ball with #3 out of sight.'],
  [368, 'standard', true, .2, 'The same pass, opposite pressure',
    'Only the defender changes sides. This time the first look finds #3 and the receiver skips the second turn.'],
  [343, 'standard', false, .6, 'A costly extra look',
    'The passer starts close to the ball. The learned player gets a touch and initial control, then fails the retention check.'],
  [1889, 'cut', false, 1.3, 'Cutting across',
    'The defender cuts into the passing lane. Watch which boot touches the pass first.'],
  [12, 'slowGaze', false, .6, 'A peripheral glimpse',
    'With slower gaze, #7 picks up the defender at the edge of vision while the ball stays in view.'],
  [84, 'fast', false, .8, 'Too little time',
    'On this short, fast pass, #7 looks away near impact. Check how long the ball takes to settle.'],
]

const round = (x: number) => Math.round(1000 * x) / 1000
const xy = (p: Point) => [round(p.x), round(p.y)]
function observation(t?: Track) {
  if (!t) return null
  return [...xy(t.seen), ...xy(t), t.age, round(t.uncertainty), t.seen.zone]
}

const clips = examples.map(([i, panel, reflected, cue, title, note]) => {
  const seed = 47_200_000 + i
  const start = opening(seed, panel)
  if (reflected) {
    start.defender.y = 2 * start.receiver.y - start.defender.y
    start.defender.facing = bearing(start.defender, start.ball.position)
  }
  const actors = { learned: learned(), track, fixed, random: randomActor(i), full }
  const arms = Object.fromEntries(Object.entries(actors).map(([key, actor]) => {
    const { frames, outcome } = play(start, actor, { record: true })
    const { kick, touch, rival, control, received, retained, intercepted, firstSpeed, scans } = outcome
    // Compare the last movement request before contact with the same player's
    // centred target. This is a requested offset, never a measured boot error.
    const before = touch === null ? undefined : frames.findLast(f => f.tick / TICK_HZ < touch)
    let bias = null
    if (before?.intent.action === 'receive') {
      const p = receive(before.mind, start.receiver, false, { offset: 0 }).target
      const q = before.intent.target
      bias = Math.round(1000 * Math.sign(q.y - p.y) * Math.hypot(q.x - p.x, q.y - p.y))
    }
    return [key, { kick, touch, rival, control, received, retained, intercepted, firstSpeed, scans, bias,
      frames: frames.map(({ players, boots, mind, ball, look, intent }) => [
        xy(players[0]), xy(players[1]), xy(players[2]), xy(ball), xy(boots[1]),
        round(mind.self.facing), round(mind.gaze), look, observation(mind.defender),
        observation(mind.ball), observation(mind.passer), xy(intent.target),
      ]),
    }]
  }))
  assert.equal(new Set(Object.values(arms).map(a => a.kick)).size, 1)
  return { seed, panel, reflected, cue, title, note, arms }
})
const report = (name: string) => JSON.parse(readFileSync(new URL('results/' + name + '.json', import.meta.url), 'utf8'))
const { arms, n } = report('standard')
const transfer = ['standard', 'cut', 'follow', 'fast', 'slowGaze', 'sprint'].map(key => report(key).vsTrack)
const lens = { focus: normal.focus / deg, edge: normal.edge / deg }
const sensor = report('sensor').reports.map((r: { vsTrack: unknown }) => r.vsTrack)
const timing = report('challenge').timing
const approach = [timing.short.vsTrack, timing.long.vsTrack]
const data = JSON.stringify({ clips, arms, n, transfer, sensor, approach, sides: report('probe').direction,
  hz: TICK_HZ, lens })
assert.ok(!data.includes('<'))
const file = new URL('viewer.html', import.meta.url)
const html = readFileSync(file, 'utf8')
const slot = /(<script id="records" type="application\/json">\n)[\s\S]*?(\n<\/script>)/
assert.ok(slot.test(html), 'Missing data slot')
const built = html.replace(slot, (_, open, close) => open + data + close)
if (process.argv.includes('--check')) assert.ok(html === built, 'Replay or measurements changed')
else writeFileSync(file, built)
console.log(clips.length, 'paired examples,', Buffer.byteLength(built), 'bytes')
