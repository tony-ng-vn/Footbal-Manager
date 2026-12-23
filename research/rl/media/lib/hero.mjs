// Build and render specs for the 3D stage page (hero/hero.html). Shared by
// hero.mjs (one replay) and hero-compare.mjs (two replays of one seed), so
// both cut windows, hold goals and time slow motion the same way.
import { resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { createServer } from 'vite'
import { format, mediaDir, span } from './io.mjs'
import { divergence, goalSlowmo, roleOf } from './clipspec.mjs'
import { closeBrowser, renderStill, renderVideo } from './stage.mjs'

// GPU through Metal by default; SwiftShader when asked (portable, slower).
export const browserArgs = software => software
  ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist']

// The viewer's timeline counts ticks from zero. Cut a padded strip and shift
// its events, the way the 11v11 viewer does for its own strips. `first` is a
// match tick; the recording may itself start after kickoff.
export function strip(replay, first, last) {
  const { tick0 } = span(replay), hz = replay.meta.hz
  const shift = first / hz
  const local = list => (list ?? []).filter(e => e.time >= shift && e.time <= last / hz).map(e => ({ ...e, time: e.time - shift }))
  return { meta: replay.meta, seed: replay.seed, events: local(replay.events), frameHits: local(replay.frameHits),
    frames: replay.frames.slice(first - tick0, last - tick0 + 1).map((f, i) => ({ ...f, tick: i })) }
}

// Goals inside the window, one hold per crossing instant. Two recordings of
// one seed can share a goal before they split: that is one hold on both.
export function goalHolds(replays, from, to, seconds = 1.6) {
  const holds = []
  replays.forEach((r, k) => {
    for (const g of r.events.filter(e => e.kind === 'goal' && e.time > from && e.time <= to)) {
      const same = holds.find(h => Math.abs(h.at - g.time) < 1e-6)
      if (same) same.panels.push(k)
      else holds.push({ at: g.time, seconds, panels: [k], kind: 'goal' })
    }
  })
  return holds.sort((a, b) => a.at - b.at)
}

// replays: one or two recordings. sides: [{ label, role, focus, note, teams, camera }].
export function heroSpec({ replays, sides = [], width, height, fps = 30, from, to, slowmo, hold = 1.6, endAtGoal = false,
  camera, zoom, title, caption, selection, footer, software = false, lead, tail }) {
  if (replays.length === 2 && (replays[0].seed !== replays[1].seed || replays[0].meta.env !== replays[1].meta.env))
    throw new Error(`A comparison needs two recordings of one seed and format (got ${replays[0].meta.env} ${replays[0].seed} and ${replays[1].meta.env} ${replays[1].seed}).`)
  const held = replays.map(span)
  const start = Math.max(...held.map(h => h.start)), end = Math.min(...held.map(h => h.end))
  from = Math.max(start, from ?? start)
  to = Math.min(to ?? end, end)
  if (endAtGoal) {
    const goals = replays.flatMap(r => r.events.filter(e => e.kind === 'goal' && e.time > from && e.time <= to)).map(e => e.time)
    if (goals.length) to = Math.max(...goals)
  }
  if (!(to > from)) throw new RangeError(`Empty window ${from}..${to} (the recordings hold ${start}..${end} s).`)
  const hz = replays[0].meta.hz, pad = 3
  const first = Math.max(...held.map(h => h.tick0), Math.floor((from - pad) * hz))
  const last = Math.min(...held.map((h, k) => h.tick0 + replays[k].frames.length - 1), Math.ceil((to + pad) * hz))
  const shift = first / hz
  const slow = slowmo === 'goals' ? goalSlowmo(replays, from, to) : slowmo ?? []
  const split = replays.length === 2 ? divergence(replays[0], replays[1]) : undefined
  const holds = hold > 0 ? goalHolds(replays, from, to, hold) : []
  const known = replays[0].frames[0].players.map(p => p.id)
  const panels = replays.map((r, k) => {
    const side = sides[k] ?? {}
    const label = side.label ?? r.meta.label ?? (replays.length === 2 ? (k ? 'Learned' : 'Hand-written') : undefined)
    const focus = side.focus ?? r.meta.focus ?? []
    const unknown = focus.filter(id => !known.includes(id))
    if (unknown.length) throw new RangeError('No such player to focus: ' + unknown.join(', '))
    return { replay: strip(r, first, last), label, role: side.role ?? roleOf(label) ?? (k ? 'learned' : 'hand'), focus,
      note: side.note, teams: side.teams, camera: side.camera, zoom: side.zoom, team: side.team }
  })
  // A comparison draws left as the reference and right as the candidate
  // unless a side says otherwise.
  if (panels.length === 2) {
    if (panels[0].role === 'neutral') panels[0].role = panels[1].role === 'hand' ? 'learned' : 'hand'
    if (panels[1].role === 'neutral') panels[1].role = panels[0].role === 'learned' ? 'hand' : 'learned'
  }
  return {
    kind: 'hero', url: undefined, ...{ width, height }, fps, browserArgs: browserArgs(software),
    panels, from: from - shift, to: to - shift, clockOffset: shift, firstTick: first, camera, zoom,
    slowmo: slow.map(r => ({ from: r.from - shift, to: r.to - shift, rate: r.rate })),
    holds: holds.map(h => ({ ...h, at: h.at - shift })),
    split: split?.visible !== undefined && split.visible >= from && split.visible <= to ? split.visible - shift : undefined,
    // Before the window: from the recordings themselves, or a kickoff prefix the caller compared.
    splitBefore: split?.visible !== undefined && split.visible < from ? split.visible
      : split?.before !== undefined || split?.early ? replays[0].meta.splitBefore : undefined,
    divergence: split, title, caption: caption ?? replays.at(-1).meta.caption, selection, footer, lead, tail,
    sample: replays.some(r => r.meta.sample) || undefined,
    window: { from, to },
  }
}

// One Vite server per process: the page imports the game's own modules.
let server
export async function stageUrl() {
  if (!server) {
    const repo = resolve(mediaDir, '../../..')
    server = await createServer({ root: repo, configFile: false, logLevel: 'error', cacheDir: resolve(tmpdir(), 'rl-media-vite'),
      server: { host: '127.0.0.1', port: 0, open: false, hmr: false, watch: null, fs: { strict: false } } })
    await server.listen()
  }
  return server.resolvedUrls.local[0] + 'research/rl/media/hero/hero.html'
}
export async function closeStage() {
  await closeBrowser()
  const s = server
  server = undefined
  await s?.close()
}

export async function renderHero(spec, out, { crf = 18, stills } = {}) {
  const full = { ...spec, url: await stageUrl() }
  if (stills) {
    const done = []
    for (const at of stills) done.push(await renderStill(full, out.replace(/\.(mp4|png)$/, '') + '-' + at + '.png', Math.round(Number(at) * spec.fps)))
    return done
  }
  return renderVideo(full, out, { crf })
}

export { format }
