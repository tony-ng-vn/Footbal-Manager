// Play one recorded passage with either movement and either body.
import { Quaternion, Vector3, type Group, type SkinnedMesh } from 'three'
import { matchPlayers, skyAndRed } from '../../src/body/match.ts'
import { displayRadius } from '../../src/match-view/stage.ts'
import { timeline } from '../../src/match-view/timeline.ts'
import { TICK_HZ } from '../../src/types.ts'
import { touchesOf } from './touches.ts'
import { embody, library, sample, type BodyTrack, type Moves } from '../../src/body/natural.ts'

type Cast = Awaited<ReturnType<typeof matchPlayers>>
export async function player(moves: Moves, group: Group) {
  const lib = library(moves)
  const casts = { old: await matchPlayers(skyAndRed), new: await matchPlayers(skyAndRed) }
  const cache = new Map<string, Promise<Awaited<ReturnType<typeof load>>>>()
  async function load(key: string) {
    const raw = await fetch(`/artifacts/natural/scenes/${key}.json`).then(r => r.json())
    const { frames, first } = raw
    frames.forEach((f: any, i: number) => { f.tick = i })
    const events = raw.events.filter((e: any) => e.time * TICK_HZ > first).map((e: any) => ({ ...e, time: e.time - first / TICK_HZ }))
    const hits = raw.hits.map((e: any) => ({ ...e, time: e.time - first / TICK_HZ }))
    const reel = timeline({ seed: raw.seed, frames, events, frameHits: hits } as any)
    const turns = [new Quaternion()], axis = new Vector3(), delta = new Quaternion()
    for (const v of raw.turns as number[][]) {
      const q = turns.at(-1)!.clone()
      if (v) {
        axis.set(-v[0], -v[2], -v[1])
        const a = axis.length()
        if (a) q.premultiply(delta.setFromAxisAngle(axis.multiplyScalar(1 / a), a))
      }
      turns.push(q)
    }
    return { key, frames, events, reel, first, turns, tick: raw.tick, tracks: new Map<string, BodyTrack>() }
  }
  const get = (key: string) => { if (!cache.has(key)) cache.set(key, load(key)); return cache.get(key)! }
  type Scene = Awaited<ReturnType<typeof load>>
  function track(s: Scene, id: string) {
    let t = s.tracks.get(id)
    if (!t) {
      const n = s.frames[0].players.findIndex((p: any) => p.id === id)
      t = embody(lib, { hz: TICK_HZ, touches: touchesOf(s.frames, s.events, id),
        path: s.frames.map((f: any) => ({ x: f.players[n].x, y: f.players[n].y, facing: f.players[n].facing, gaze: f.beliefs.find((b: any) => b.self.id === id)?.gaze })),
        ball: s.frames.map((f: any) => f.ball) })
      s.tracks.set(id, t)
    }
    return t
  }
  const shown: Record<string, Scene | undefined> = {}, squad: Record<string, SkinnedMesh[]> = {}
  function show(cast: Cast, body: 'old' | 'new', s: Scene, time: number, camera: any, height: number, ball: any) {
    if (shown[body] !== s) {
      cast.prepare(s.frames, false, { events: s.events, radius: displayRadius, firstTick: s.first })
      shown[body] = s
      squad[body] = [...cast.group.children] as SkinnedMesh[]
      group.clear()
    }
    if (squad[body][0].parent !== group) {
      group.clear()
      group.add(...squad[body])
    }
    const tick = Math.min(s.frames.length - 1.001, time * TICK_HZ)
    const pose = s.reel.pose(tick)
    cast.update(pose, camera, height, true)
    ball.position.set(pose.ball.x, pose.ball.z + displayRadius, pose.ball.y)
    const u = tick * s.turns.length / s.frames.length, i = Math.min(s.turns.length - 2, Math.floor(u))
    ball.quaternion.copy(s.turns[i]).slerp(s.turns[i + 1], u - i)
    if (body === 'old') return pose
    for (const [i, p] of s.frames[0].players.entries()) {
      const mesh = squad[body][i]
      const joints = Object.fromEntries(mesh.skeleton.bones.map(b => [b.name.replace('mixamorig', ''), b]))
      mesh.position.set(0, 0, 0)
      mesh.rotation.set(0, 0, 0)
      mesh.frustumCulled = false
      sample(track(s, p.id), tick / TICK_HZ, joints)
    }
    return pose
  }
  return { lib, casts, get, show, track }
}
