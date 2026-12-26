// Save a passage of one match for the media renderer. The file is the
// game's own Replay shape plus a small `meta` header. Deterministic: the
// same specs and seed always give the same file.
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { gzipSync } from 'node:zlib'
import { TICK_HZ } from '../../../src/types.ts'
import { play } from './arena.ts'
import type { Env, TeamSpec } from './spec.ts'

export type RecordRequest = {
  env: Env, home: TeamSpec, away: TeamSpec, seed: number, from?: number, to: number
  experiment?: string, sample?: boolean, halfSeconds?: number
  label?: string, caption?: string, focus?: string[] // shown by the renderer
  gaze?: boolean // add each player's line of sight to every frame, for view cones
}

function presentation({ label, caption, focus }: RecordRequest) {
  return { ...(label ? { label } : {}), ...(caption ? { caption } : {}), ...(focus ? { focus } : {}) }
}

export async function record(request: RecordRequest) {
  const { env, home, away, seed, from = 0, to } = request
  const played = await play(env, home, away, seed, { seconds: to, halfSeconds: request.halfSeconds, frames: [from, to],
    ...(request.gaze ? { gaze: true } : {}) })
  return {
    meta: { env, pitch: played.pitch, labels: played.labels, hz: TICK_HZ, experiment: request.experiment,
      ...(request.sample ? { sample: true } : {}), from, to, score: played.score,
      ...presentation(request) },
    seed,
    frames: played.frames!,
    events: played.events!.filter(e => e.time >= from - 1e-9),
    ...(played.frameHits ? { frameHits: played.frameHits.filter(h => h.time >= from - 1e-9) } : {}),
  }
}

type Output = { file: string, request: RecordRequest }

// Comparisons can share a match but have different text and highlighted players.
// Write one group at a time so no collection of replays stays in memory.
export async function recordClips(outputs: Output[], write: typeof save) {
  // Preserve last-write-wins for manifests that reuse a destination.
  if (new Set(outputs.map(o => o.file)).size !== outputs.length) {
    for (const { file, request } of outputs) write(file, await record(request))
    return
  }
  const groups = new Map<string, { match: RecordRequest, clips: Output[] }>()
  for (const output of outputs) {
    const { label, caption, focus, ...match } = output.request
    const key = JSON.stringify(match)
    const group = groups.get(key)
    if (group) group.clips.push(output)
    else groups.set(key, { match, clips: [output] })
  }
  for (const { match, clips } of groups.values()) {
    const replay = await record(match)
    for (const { file, request } of clips) {
      write(file, { ...replay, meta: { ...replay.meta, ...presentation(request) } })
    }
  }
}

export function save(path: string, replay: Awaited<ReturnType<typeof record>>) {
  mkdirSync(dirname(path), { recursive: true })
  const text = JSON.stringify(replay)
  writeFileSync(path, path.endsWith('.gz') ? gzipSync(text) : text)
}
