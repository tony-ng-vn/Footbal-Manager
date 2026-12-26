// Shared input handling for the media CLIs. Research only: nothing here is
// imported by gameplay, and nothing here changes a simulation.
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'
import { execFileSync } from 'node:child_process'
import { tidy } from './text.mjs'

export const mediaDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
// Bump when a change to the drawing code should invalidate cached outputs.
export const rendererVersion = 5

// The worktree that renders can be deleted. Final media lives in the main
// checkout's ignored artifacts folder, found through the shared git directory.
export function showcaseRoot() {
  if (process.env.RL_SHOWCASE_DIR) return resolve(process.env.RL_SHOWCASE_DIR)
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'],
      { cwd: mediaDir, encoding: 'utf8' }).trim()
    return resolve(dirname(common), 'artifacts/rl-showcase')
  } catch {
    return resolve(mediaDir, '../../../artifacts/rl-showcase')
  }
}

export const formats = {
  '9x16': { width: 1080, height: 1920 },
  '16x9': { width: 1920, height: 1080 },
  '1x1': { width: 1080, height: 1080 },
  '4x5': { width: 1080, height: 1350 },
}
export function format(name = '9x16') {
  const key = String(name).replace(':', 'x')
  const custom = key.match(/^(\d{3,4})x(\d{3,4})$/)
  if (custom) return { width: Number(custom[1]), height: Number(custom[2]) }
  if (!formats[key]) throw new RangeError(`Unknown format ${name}. Use one of ${Object.keys(formats).join(', ')} or WIDTHxHEIGHT.`)
  return formats[key]
}

export function readJson(path) {
  const raw = readFileSync(path)
  const text = raw[0] === 0x1f && raw[1] === 0x8b ? gunzipSync(raw).toString('utf8') : raw.toString('utf8')
  return JSON.parse(text)
}

export function writeJson(path, data, pretty = false) {
  mkdirSync(dirname(path), { recursive: true })
  const text = JSON.stringify(data, null, pretty ? 2 : undefined)
  writeFileSync(path, path.endsWith('.gz') ? gzipSync(text) : text)
}

const kitNames = { '3v3': ['Amber', 'Cobalt'], '11v11': ['Sky', 'Red'] }

// A replay without meta is a raw simulator output: infer the environment from
// the roster, and name the teams after their kits instead of inventing roles.
export function withMeta(replay, extra = {}) {
  const first = replay.frames?.[0]
  if (!first) throw new Error('This replay has no frames.')
  const env = replay.meta?.env ?? extra.env ?? (first.players.length > 10 ? '11v11' : '3v3')
  const pitch = replay.meta?.pitch ?? extra.pitch ?? (replay.config?.pitch
    ? { length: replay.config.pitch.length, width: replay.config.pitch.width, goalWidth: replay.config.pitch.goalWidth }
    : env === '11v11' ? { length: 105, width: 68, goalWidth: 7.32 } : { length: 32, width: 22, goalWidth: 4 })
  const meta = { hz: replay.hz ?? 20, labels: kitNames[env], ...extra, ...replay.meta, env, pitch }
  meta.labels = meta.labels.map(tidy)
  return { ...replay, meta }
}

export { tidy }

// A recording may hold only a window of its match. Its frames carry the
// match tick, so the first frame says where the window starts.
export function span(replay) {
  const hz = replay.meta?.hz ?? 20, tick0 = replay.frames[0].tick ?? 0
  return { hz, tick0, start: tick0 / hz, end: (tick0 + replay.frames.length - 1) / hz }
}

export function loadReplay(path, extra) {
  return withMeta(readJson(path), extra)
}

// Send the page only what it draws. An expanded 11v11 minute is 12 MB of
// intents and boots; the drawing needs about a tenth of that.
const round = (v, n = 3) => Math.round(v * 10 ** n) / 10 ** n
function motion(f) {
  return {
    ball: { x: round(f.ball.x), y: round(f.ball.y), z: round(f.ball.z ?? 0) },
    players: f.players.map(p => [round(p.x), round(p.y), round(p.facing)]),
  }
}
export function slim(replay, from = -Infinity, to = Infinity, pad = 3) {
  const hz = replay.meta.hz
  const tick0 = replay.frames[0].tick ?? 0
  const lo = Math.max(0, Math.floor((from - pad) * hz) - tick0)
  const hi = Math.min(replay.frames.length - 1, Math.ceil((to + pad) * hz) - tick0)
  const frames = []
  for (let i = lo; i <= hi; i++) {
    const f = replay.frames[i]
    const gaze = f.gaze ?? (f.beliefs?.some(b => b?.gaze !== undefined)
      ? f.players.map(p => f.beliefs.find(b => b.self.id === p.id)?.gaze ?? null) : undefined)
    frames.push({
      tick: f.tick ?? tick0 + i, score: f.score, control: f.control, restart: f.restart?.kind,
      ...motion(f), halfEnd: f.halfEnd && motion(f.halfEnd),
      actions: f.intents?.map(d => d.action),
      gaze: gaze?.map(g => g === null || g === undefined ? null : round(g)),
    })
  }
  const roster = replay.frames[0].players.map(({ id, team, number, keeper }) => ({ id, team, number, keeper: !!keeper }))
  const t0 = frames[0].tick / hz, t1 = frames.at(-1).tick / hz
  const inWindow = e => e.time >= t0 - 1e-9 && e.time <= t1 + 1e-9
  const events = replay.events.filter(inWindow).map(e => ({
    time: e.time, kind: e.kind, team: e.team, player: e.player, action: e.action, restart: e.restart, speed: e.speed,
    position: { x: round(e.position.x), y: round(e.position.y) },
  }))
  return { meta: replay.meta, seed: replay.seed, roster, frames, events, frameHits: replay.frameHits?.filter(inWindow),
    duration: (replay.frames.length - 1) / hz, start: tick0 / hz }
}

export function hash(...parts) {
  const h = createHash('sha256')
  for (const part of parts) h.update(typeof part === "string" || Buffer.isBuffer(part) ? part : JSON.stringify(part ?? null)).update('\0')
  return h.digest('hex').slice(0, 20)
}
export const fileHash = path => createHash('sha256').update(readFileSync(path)).digest('hex').slice(0, 20)

// One manifest per output folder. An output is current when its file exists
// and the hash of everything that shaped it is unchanged.
export function manifest(dir) {
  const path = resolve(dir, 'manifest.json')
  const read = () => existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
  return {
    fresh(name, key) { return existsSync(resolve(dir, name)) && read()[name]?.key === key },
    record(name, key, info = {}) {
      const all = read()
      all[name] = { key, ...info }
      mkdirSync(dir, { recursive: true })
      writeFileSync(path + '.tmp', JSON.stringify(all, null, 2))
      renameSync(path + '.tmp', path)
    },
    all: read,
  }
}

// "16-17.2@0.3,40-41@0.5" in match seconds.
export function parseSlowmo(text) {
  if (!text) return []
  return String(text).split(',').filter(Boolean).map(part => {
    const m = part.trim().match(/^([\d.]+)-([\d.]+)(?:@([\d.]+))?$/)
    if (!m) throw new RangeError(`Expected FROM-TO@RATE for slow motion, got ${part}.`)
    return { from: Number(m[1]), to: Number(m[2]), rate: Number(m[3] ?? .35) }
  })
}

export function clock(seconds) {
  const s = Math.max(0, seconds)
  return Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0')
}

// A missing replay or a bad flag is a message for the person running the
// command, not a stack trace. Set RL_MEDIA_DEBUG for the trace.
export function plainErrors() {
  const report = error => {
    console.error(process.env.RL_MEDIA_DEBUG ? error : 'Error: ' + (error?.message ?? error))
    process.exit(1)
  }
  process.on('uncaughtException', report)
  process.on('unhandledRejection', report)
}
