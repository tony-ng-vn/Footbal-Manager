// What render-all and the grand reel share: cached segment rendering, and the
// one adapter that turns a media.json clip side into a replay file.
import { execFileSync, execSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, relative, resolve } from 'node:path'
import { fileHash, hash, loadReplay, manifest, mediaDir, rendererVersion, span } from './io.mjs'
import { probe } from './encode.mjs'
import { renderStill, renderVideo } from './stage.mjs'
import { dependencies, fingerprint } from '../../core/pool.ts'

// Any change to the drawing code invalidates cached pictures.
let drawing
export function drawingHash() {
  if (drawing) return drawing
  const files = ['web', 'lib'].flatMap(d => readdirSync(resolve(mediaDir, d)).sort().map(f => resolve(mediaDir, d, f)))
  return drawing = hash(rendererVersion, ...files.map(f => readFileSync(f)))
}

// Where the recording for one side of a clip comes from. In order:
//   1. a path on the entry itself:   left: { ..., replay: "replays/a.json.gz" }
//   2. <clipId>.<side>.json[.gz] in --replays DIR, then in the output's own replays/
//      folder (where experiments leave their recordings), then in <experimentDir>/replays/.
//      A side that names its file, left: { ..., recording: "a.left.json.gz" }, was
//      recorded by the experiment's own tool (a drill, say, which the match recorder
//      cannot play). It is looked up in the same folders and never recorded here.
//   3. the recorder. By default one call records every clip of the manifest:
//        node research/rl/core/cli.ts record --media <experimentDir>/media.json --out <DIR>
//      A --recorder template (or RL_RECORDER) replaces it, run once per missing side with
//      {env} {seed} {home} {away} {from} {to} {seconds} {out} filled in.
// An existing recording is never overwritten unless `rerecord` is set. This
// function is the only place that knows either command line.
// The recorder runs from the experiment's own checkout: a learned module is
// a file on that experiment's branch, which this checkout may not have.
function checkoutOf(experimentDir) {
  for (let dir = resolve(experimentDir); ; dir = dirname(dir)) {
    if (existsSync(resolve(dir, 'research/rl/core/cli.ts'))) return dir
    if (dirname(dir) === dir) return resolve(mediaDir, '../../..')
  }
}
const sideFile = (clip, side, ext = '.json.gz') => `${clip.id}.${side}${ext}`

function findReplay(experimentDir, clip, side, dirs) {
  const entry = clip[side]
  const named = entry.replay && (isAbsolute(entry.replay) ? entry.replay : resolve(experimentDir, entry.replay))
  if (named) {
    if (!existsSync(named)) throw new Error(`Clip "${clip.id}" (${side}) names ${entry.replay}, which does not exist.`)
    return named
  }
  const names = [entry.recording, sideFile(clip, side), sideFile(clip, side, '.json'), `${clip.id}-${side}.json.gz`, `${clip.id}-${side}.json`].filter(Boolean)
  for (const dir of dirs) for (const name of names)
    if (existsSync(resolve(dir, name))) return resolve(dir, name)
}
// Made by the experiment itself: the renderer reads it and never replaces it.
const theirs = s => !!(s.clip[s.side].replay || s.clip[s.side].recording)

// What a recording was made from: the simulator, both specs and every file
// their modules reach (weights inline in a spec, module code, data files).
// The recorder leaves this beside each recording it makes, as <file>.inputs.
function inputsOf(experimentDir, entry) {
  const spec = v => typeof v === 'string' && existsSync(resolve(experimentDir, v)) ? JSON.parse(readFileSync(resolve(experimentDir, v), 'utf8')) : v
  const teams = [spec(entry.home), spec(entry.away)]
  const files = [...new Set(teams.flatMap(t => (t?.modules ?? []).flatMap(m => dependencies(m.module))))].sort()
  return hash(fingerprint(), ...teams, ...files.map(f => [relative(mediaDir, f), fileHash(f)]))
}
const inputsFile = file => file + '.inputs'

// A recording must be the clip's seed and environment and hold its window.
function problemWith(replay, clip) {
  const held = span(replay)
  if (clip.seed !== undefined && replay.seed !== clip.seed) return `recorded seed ${replay.seed}, the clip asks for ${clip.seed}`
  if (clip.env && replay.meta.env !== clip.env) return `recorded ${replay.meta.env}, the clip asks for ${clip.env}`
  if (held.start > (clip.from ?? 0) + .051 || (clip.to !== undefined && held.end < clip.to - .051))
    return `holds ${held.start}..${held.end} s, the clip asks for ${clip.from ?? 0}..${clip.to} s`
}

function runRecorder(experimentDir, sides, dest, template, log) {
  mkdirSync(dest, { recursive: true })
  const repo = checkoutOf(experimentDir), recorderCli = resolve(repo, 'research/rl/core/cli.ts')
  if (template) {
    for (const { clip, side } of sides) {
      const entry = clip[side], file = resolve(dest, sideFile(clip, side))
      const specPath = v => typeof v === 'string' && existsSync(resolve(experimentDir, v)) ? resolve(experimentDir, v) : v
      const fill = { env: clip.env, seed: clip.seed, home: specPath(entry.home), away: specPath(entry.away), from: clip.from ?? 0, to: clip.to,
        seconds: Math.ceil(clip.to + 3), out: file }
      const command = template.replace(/\{(\w+)\}/g, (_, key) => {
        if (fill[key] === undefined) throw new Error(`The recorder template asks for {${key}}, which clip ${clip.id} does not provide.`)
        return `'${String(fill[key]).replace(/'/g, "'\\''")}'`
      })
      log(`  recording ${sideFile(clip, side)}`)
      execSync(command, { stdio: ['ignore', 'ignore', 'inherit'], cwd: repo })
      if (!existsSync(file)) throw new Error(`The recorder ran but wrote nothing to ${file}.`)
      writeFileSync(inputsFile(file), inputsOf(experimentDir, entry))
    }
    return
  }
  const manifest = resolve(experimentDir, 'media.json')
  if (!existsSync(recorderCli)) throw new Error(`No recorder at ${recorderCli}. Merge the foundation branch, pass --recorder, or put the recordings in ${dest}.`)
  // One call records the whole manifest. Record beside the destination and
  // move in only what was asked for, so recordings already there stay as they are.
  const scratch = resolve(dest, `.recording-${process.pid}`)
  log(`  recording ${sides.length} clip side${sides.length === 1 ? '' : 's'} with ${recorderCli}`)
  try {
    execFileSync(process.execPath, [recorderCli, 'record', '--media', manifest, '--out', scratch], { stdio: ['ignore', 'ignore', 'inherit'], cwd: repo })
    for (const { clip, side } of sides) {
      const made = resolve(scratch, sideFile(clip, side))
      if (!existsSync(made)) throw new Error(`The recorder ran but wrote no ${sideFile(clip, side)}.`)
      renameSync(made, resolve(dest, sideFile(clip, side)))
      writeFileSync(inputsFile(resolve(dest, sideFile(clip, side))), inputsOf(experimentDir, clip[side]))
    }
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
}

export function replaysFor(experimentDir, media, { out, replays, shared, recorder = process.env.RL_RECORDER, record = true, rerecord = false, log = console.error } = {}) {
  const dest = resolve(out, 'replays')
  const dirs = [...new Set([replays && resolve(replays), dest, shared && resolve(shared), resolve(experimentDir, 'replays')].filter(Boolean))]
  const sides = (media.clips ?? []).flatMap(clip => {
    if (!clip.left) throw new Error(`Clip "${clip.id}" has no left side.`)
    if (clip.kind === 'compare' && !clip.right) throw new Error(`Clip "${clip.id}" is a comparison without a right side.`)
    return ['left', ...(clip.kind === 'compare' ? ['right'] : [])].map(side => ({ clip, side }))
  })
  const look = order => sides.map(s => ({ ...s, file: findReplay(experimentDir, s.clip, s.side, order) }))
  let found = look(dirs)
  const lost = found.filter(s => !s.file && theirs(s))
  if (lost.length) throw new Error(`No recording for ${lost.map(s => s.clip[s.side].recording).join(', ')} in ${dirs.join(' or ')}. The experiment makes these itself, so the renderer does not record them.`)
  const wanted = rerecord ? sides.filter(s => !theirs(s)) : found.filter(s => !s.file)
  if (wanted.length) {
    if (!record) throw new Error(`No recording for ${wanted.map(s => sideFile(s.clip, s.side)).join(', ')} in ${dirs.join(' or ')}.`)
    runRecorder(experimentDir, wanted, dest, recorder, log)
    found = look([dest, ...dirs])
  }
  const warnings = []
  const loaded = found.map(s => {
    const replay = loadReplay(s.file, { env: s.clip.env })
    const problem = problemWith(replay, s.clip)
    if (problem) throw new Error(`${s.file} does not fit clip "${s.clip.id}": ${problem}. ${theirs(s) ? 'Make it again with the experiment\'s own tool.' : 'Pass --rerecord to record it again.'}`)
    if (theirs(s)) return { ...s, replay, key: fileHash(s.file) }
    // A recording made from other specs, weights, module code or simulator
    // would show another game under this clip's labels.
    const stamp = existsSync(inputsFile(s.file)) ? readFileSync(inputsFile(s.file), 'utf8').trim() : undefined
    if (stamp && stamp !== inputsOf(experimentDir, s.clip[s.side]))
      throw new Error(`${s.file} was recorded from other specs, weights, module code or simulator than clip "${s.clip.id}" now names. Pass --rerecord to record it again.`)
    if (!stamp) warnings.push(`${s.file} does not say what it was recorded from, so it cannot be checked against the clip's specs and weights. Pass --rerecord to be sure.`)
    // A recording older than what it was made from may no longer match it.
    const made = statSync(s.file).mtimeMs
    const sources = [...new Set([resolve(experimentDir, 'media.json'), ...[s.clip[s.side].home, s.clip[s.side].away]
      .filter(v => typeof v === 'string').map(v => resolve(experimentDir, v))])].filter(existsSync)
    const newer = sources.filter(f => statSync(f).mtimeMs > made + 1000)
    if (newer.length) warnings.push(`${s.file} is older than ${newer.map(f => relative(experimentDir, f)).join(', ')}. Pass --rerecord if the clip or its specs changed.`)
    return { ...s, replay, key: fileHash(s.file) }
  })
  for (const w of warnings) log('  note: ' + w)
  const side = (clip, name) => loaded.find(s => s.clip === clip && s.side === name)
  return { warnings, clips: (media.clips ?? []).map(clip => ({ clip, left: side(clip, 'left'), right: side(clip, 'right') })) }
}

// Render a spec to a video once. `key` covers everything that shaped it.
export async function segment(outDir, name, spec, key, { force = false, log = console.error, crf = 17 } = {}) {
  const book = manifest(outDir)
  const full = hash(drawingHash(), key, spec.width, spec.height, spec.fps, crf, process.env.RL_MEDIA_LOSSLESS ?? '')
  const out = resolve(outDir, name)
  if (!force && book.fresh(name, full)) {
    const info = book.all()[name]
    log(`  kept ${name} (${info.seconds?.toFixed?.(1) ?? '?'} s)`)
    return { out, ...info, cached: true }
  }
  const done = await renderVideo(spec, out, { crf })
  const info = { seconds: done.duration, width: done.width, height: done.height, fps: done.fps, bytes: done.bytes, ...done.info }
  book.record(name, full, info)
  return { out, ...info }
}

export async function picture(outDir, name, spec, key, frame = 0, { force = false, log = console.error } = {}) {
  const book = manifest(outDir)
  const full = hash(drawingHash(), key, spec.width, spec.height, frame)
  const out = resolve(outDir, name)
  if (!force && book.fresh(name, full)) {
    log(`  kept ${name}`)
    return { out, cached: true }
  }
  await renderStill(spec, out, frame)
  book.record(name, full, { width: spec.width, height: spec.height })
  return { out }
}

export const facts = file => {
  const p = probe(file)
  return `${p.duration.toFixed(1)} s, ${p.width}x${p.height}, ${p.fps} fps, ${(p.bytes / 1e6).toFixed(2)} MB`
}
