// Record the two sides of a clip entry for the 3D comparison. An entry comes
// from an eval group's clips.json (presets or TeamSpec paths) or from an
// experiment's media.json (spec paths relative to that experiment).
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { loadReplay, mediaDir, span } from './io.mjs'

export const repoRoot = resolve(mediaDir, '../../..')

// Media lives in the main checkout's ignored artifacts folder, so it
// survives a deleted worktree. RL_EVALS_DIR overrides.
export function evalsRoot() {
  if (process.env.RL_EVALS_DIR) return resolve(process.env.RL_EVALS_DIR)
  try {
    const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: mediaDir, encoding: 'utf8' }).trim()
    return resolve(dirname(common), 'artifacts/rl-evals')
  } catch {
    return resolve(repoRoot, 'artifacts/rl-evals')
  }
}

export function outputs(group, id, format, outDir) {
  const dir = resolve(outDir ?? join(evalsRoot(), 'videos', group))
  mkdirSync(dir, { recursive: true })
  const stem = join(dir, `${id}-${format}`)
  return { video: stem + '.mp4', info: stem + '.json', key: join(dir, '.keys', `${id}-${format}.key`) }
}

// Preset names shared by the game runtime, the evals and the clips. An eval
// group may ship its own table (research/rl/evals/<group>/presets.json,
// { "<format>": { "<preset>": "repo/relative/spec.json" } }); otherwise these
// frozen experiment specs stand in. "hand-written" is the game's default team.
const builtIn = {
  '3v3': {
    'hand-written': { label: 'Hand-written' },
    'pass-value': 'research/rl/experiments/02-pass-choice-value/specs/final.json',
    'release-timing': 'research/rl/experiments/03-release-timing-ppo/specs/final.json',
    'press-or-cover': 'research/rl/experiments/04-press-or-cover/specs/final.json',
    offball: 'research/rl/experiments/05-offball-mappo/specs/final.json',
    gaze: 'research/rl/experiments/06-learned-gaze/specs/final.json',
    'league-champion': 'research/rl/experiments/08-selfplay-league/specs/final.json',
    'look-around': 'research/rl/experiments/10-scan-rule/specs/around3.json',
  },
  '11v11': {
    'hand-written': { label: 'Hand-written', plan: 'possession' },
    'evolved-plan': 'research/rl/experiments/01-coach-plan-es/specs/final.json',
    'release-timing': 'research/rl/experiments/03-release-timing-ppo/specs/final-11v11.json',
    'press-or-cover': 'research/rl/experiments/04-press-or-cover/specs/final-11v11.json',
    offball: 'research/rl/experiments/05-offball-mappo/specs/transfer-11v11.json',
    gaze: 'research/rl/experiments/06-learned-gaze/specs/final11.json',
    'place-contact': 'research/rl/experiments/09-shot-placement/specs/placed-11v11.json',
    'look-around': 'research/rl/experiments/10-scan-rule/specs/around.json',
  },
}

function presetSpec(name, env, group) {
  const table = resolve(repoRoot, 'research/rl/evals', group ?? '', 'presets.json')
  const own = group && existsSync(table) ? JSON.parse(readFileSync(table, 'utf8'))[env]?.[name] : undefined
  const found = own ?? builtIn[env]?.[name]
  if (found === undefined) throw new Error(`Unknown ${env} preset "${name}". Give a homeSpec/awaySpec path in the clip, or add it to ${table}.`)
  return typeof found === 'string' ? resolve(repoRoot, found) : JSON.stringify(found)
}

// One side's home and away as recorder arguments: a spec path or inline JSON.
// With `"recorder": "game"` a side names the game's presets and is recorded
// by record-game.ts, the shipped pages' own path (the finisher has no
// research TeamSpec). The argument is then the preset file, or hand-written.
const gamePreset = (name, env) => !name || name === 'hand-written' ? 'hand-written' : resolve(repoRoot, 'src/learned/presets', env, name + '.json')

// A clip whose sides give no spec files and name a preset that only the game
// has (the finisher) can only be played by the game's path, so it is
// recorded there without a "recorder" field.
function gameOnly(clip, env, group) {
  const sides = [clip.left, clip.right]
  if (sides.some(s => s.homeSpec || s.awaySpec)) return false
  const named = sides.flatMap(s => [s.home, s.away]).filter(n => n && n !== 'hand-written')
  const research = n => { try { presetSpec(n, env, group); return true } catch { return false } }
  return named.some(n => !research(n)) && named.every(n => existsSync(gamePreset(n, env)))
}

function teamArg(side, which, env, { kind, base, group, game }) {
  if (game) return gamePreset(side[which], env)
  const spec = side[which + 'Spec']
  if (spec) return isAbsolute(spec) ? spec : resolve(repoRoot, spec)
  const named = side[which]
  if (named === undefined) return presetSpec('hand-written', env, group)
  if (kind === 'media' || /\.json$/.test(named)) return isAbsolute(named) ? named : resolve(base, named)
  return presetSpec(named, env, group)
}

// A recording's file name carries a hash of what it records (format, seed,
// both teams' spec contents, window), so an edited clip entry that keeps its
// id gets a fresh recording instead of the stale one.
export function recordingFile(dir, stem, env, seed, home, away, from, to, halfSeconds) {
  const content = arg => existsSync(arg) ? readFileSync(arg, 'utf8') : arg
  const tag = createHash('sha1').update(JSON.stringify([env, seed, content(home), content(away), from, to, halfSeconds ?? null])).digest('hex').slice(0, 8)
  return join(dir, `${stem}.${tag}.json.gz`)
}

function record(env, seed, home, away, from, to, out, halfSeconds, game) {
  mkdirSync(dirname(out), { recursive: true })
  if (game) {
    if (halfSeconds) throw new Error('The game recorder plays the shipped fixture; it has no --half.')
    const name = arg => arg === 'hand-written' ? arg : basename(arg, '.json')
    execFileSync(process.execPath, ['--no-warnings', 'research/rl/media/record-game.ts', '--format', env, '--seed', String(seed),
      '--home', name(home), '--away', name(away), '--from', String(from), '--to', String(to), '--out', out],
    { cwd: repoRoot, stdio: ['ignore', 'ignore', 'inherit'] })
    return
  }
  const args = ['research/rl/core/cli.ts', 'record', '--env', env, '--seed', String(seed), '--home', home, '--away', away,
    '--from', String(from), '--to', String(to), '--out', out]
  if (halfSeconds) args.push('--half', String(halfSeconds))
  execFileSync(process.execPath, ['--no-warnings', ...args], { cwd: repoRoot, stdio: ['ignore', 'ignore', 'inherit'] })
}

// Record both sides (kept when already there) and load them. The window is
// padded so a goal just after it, and the lead-in before it, can be drawn.
export async function clipReplays(clip, { source, group, replays, kind = 'clip', pad = 3 }) {
  const env = clip.format ?? clip.env
  const drill = env === 'drill' || (clip.left?.recording && clip.right?.recording)
  if (!drill && env !== '3v3' && env !== '11v11') throw new Error(`Clip ${clip.id} has no format (3v3, 11v11 or drill).`)
  const from = clip.fromSeconds ?? clip.from ?? 0, to = clip.toSeconds ?? clip.to
  if (!(to > from)) throw new Error(`Clip ${clip.id} needs fromSeconds < toSeconds.`)
  const dir = resolve(replays ?? join(evalsRoot(), 'game-capture', 'replays', group))
  const game = clip.recorder === 'game' || (!drill && kind !== 'media' && !clip.recorder && gameOnly(clip, env, group))
  const base = dirname(source)
  // A drill chance is recorded by the group's own recorder (the match
  // recorder cannot play one). Run it once for the whole list when a
  // recording is missing.
  const recorder = resolve(base, 'record.ts')
  if (drill && ['left', 'right'].some(h => !existsSync(join(dir, clip[h].recording))) && existsSync(recorder)) {
    mkdirSync(dir, { recursive: true })
    console.error(`recording drill clips with ${recorder}`)
    execFileSync(process.execPath, ['--no-warnings', recorder, '--clips', source, '--out', dir], { cwd: repoRoot, stdio: ['ignore', 'ignore', 'inherit'] })
  }
  const files = []
  const loaded = []
  for (const half of ['left', 'right']) {
    const side = clip[half]
    if (!side) throw new Error(`Clip ${clip.id} needs a ${half} side.`)
    // An experiment drill leaves its own recording; look where render-all does.
    if (side.recording) {
      const known = [join(dir, side.recording), resolve(base, 'replays', side.recording),
        resolve(evalsRoot(), '../rl-showcase', clip.experiment ?? base.split('/').pop(), 'replays', side.recording)]
      const hit = known.find(existsSync)
      if (!hit) throw new Error(`Clip ${clip.id}: drill recording ${side.recording} not found in ${known.join(', ')}`)
      files.push(hit)
      loaded.push(loadReplay(hit, { label: side.label }))
      continue
    }
    const home = teamArg(side, 'home', env, { kind, base, group, game }), away = teamArg(side, 'away', env, { kind, base, group, game })
    const start = Math.max(0, Math.floor(from - pad)), end = Math.ceil(to + pad)
    const file = recordingFile(dir, `${clip.id}.${half}`, env, clip.seed, home, away, start, end, clip.halfSeconds)
    if (!existsSync(file)) {
      console.error(`recording ${clip.id} ${half}: ${env} seed ${clip.seed} ${start}-${end} s`)
      record(env, clip.seed, home, away, start, end, file, clip.halfSeconds, game)
    }
    files.push(file)
    loaded.push(loadReplay(file))
  }
  const [left, right] = loaded
  // Which team the comparison changes: the one whose spec differs.
  const args = drill ? [] : ['left', 'right'].map(half => clip[half].recording ? undefined
    : ['home', 'away'].map(which => teamArg(clip[half], which, env, { kind, base, group, game })))
  const team = drill ? 0 : args[0] && args[1] ? (args[0][0] !== args[1][0] ? 0 : args[0][1] !== args[1][1] ? 1 : undefined) : undefined
  if (left.seed !== right.seed) throw new Error(`Clip ${clip.id}: the two recordings have different seeds.`)
  // Where the two matches split, if that is before the window: a short
  // prefix of both from kickoff settles it.
  const s = span(left)
  if (s.start > 0 && !drill) {
    const prefix = Math.min(s.start, 90)
    const pre = []
    for (const half of ['left', 'right']) {
      const side = clip[half]
      if (side.recording) break
      const home = teamArg(side, 'home', env, { kind, base, group, game }), away = teamArg(side, 'away', env, { kind, base, group, game })
      const file = recordingFile(dir, `${clip.id}.${half}.prefix`, env, clip.seed, home, away, 0, prefix, clip.halfSeconds)
      if (!existsSync(file)) record(env, clip.seed, home, away, 0, prefix, file, clip.halfSeconds, game)
      pre.push(loadReplay(file))
    }
    if (pre.length === 2) {
      const { divergence } = await import('./clipspec.mjs')
      const d = divergence(pre[0], pre[1])
      left.meta.splitBefore = d.visible ?? (d.exact !== undefined ? d.exact : undefined)
      right.meta.splitBefore = left.meta.splitBefore
      left.meta.splitPrefix = prefix
    }
  }
  return { left, right, files, team }
}
