// One job = one match. The same runner serves the TypeScript pool and the
// Python trainers, so both see identical matches for identical requests.
import { resolve } from 'node:path'
import { TICK_HZ } from '../../../src/types.ts'
import type { MatchEvent, MatchFrame } from '../../../src/small-match/model.ts'
import { run, run3, type Played, type PlayOptions } from './arena.ts'
import { load, root, type Env, type Step, type TeamSpec } from './spec.ts'

export type Job = PlayOptions & {
  op?: 'play'
  shotsOnly?: boolean // request shot strikes and goals when full events are unnecessary
  env: Env, home: TeamSpec, away: TeamSpec, seed: number
  // Repo-relative .ts file exporting `reward(ctx)`. It runs after the match
  // on physical events, never inside a decision. See RewardContext.
  reward?: string
  rewardParams?: unknown
}

export type RewardContext = {
  steps: readonly Step[], events: readonly MatchEvent[], frames?: readonly MatchFrame[]
  score: [number, number], seconds: number, env: Env, hz: number, params: unknown, result: Played
}
// Per step, in the order of `steps`. `done` ends that agent's episode
// (default: each agent's last step). `state` is an optional training-only
// input for a centralized critic and never reaches a player.
export type Rewarded = number[] | { rew: number[], done?: (boolean | number)[], state?: number[][] }

export type Trajectory = {
  agent: string[], team: number[], tick: number[], tag: string[]
  obs: number[][], act: number[][], logp: number[], mask?: (number[] | null)[]
  rew: number[], done: number[], state?: number[][]
}
export type JobResult = Omit<Played, 'steps'> & { steps?: Trajectory }

export async function runJob(job: Job): Promise<JobResult> {
  const teams: [Awaited<ReturnType<typeof load>>, Awaited<ReturnType<typeof load>>] = [await load(job.home), await load(job.away)]
  const scorer = job.reward ? await import(resolve(root, job.reward)) : undefined
  if (scorer && typeof scorer.reward !== 'function') throw new Error(job.reward + ' must export reward(ctx)')
  // Only opted-in critics accept sparse frames. Full replay, audit and
  // 11v11 requests keep the original frame and impact history.
  const sparse = scorer?.needsFrames === 'decisions' && job.env === '3v3' && !job.frames && !job.audit
  const wantFrames = !!scorer?.needsFrames && !sparse
  const decisionFrames: MatchFrame[] | undefined = sparse ? [] : undefined
  const options: PlayOptions = { ...job, events: job.events || job.shotsOnly || !!scorer, frames: job.frames || (wantFrames ? true : undefined) }
  const played = decisionFrames ? run3(teams, job.seed, options, decisionFrames) : run(job.env, teams, job.seed, options)
  const { steps, ...rest } = played
  const out: JobResult = rest
  if (steps) {
    let rew = steps.map(() => 0), done: number[] | undefined, state: number[][] | undefined
    if (scorer) {
      const scored: Rewarded = scorer.reward({ steps, events: played.events!, frames: decisionFrames ?? played.frames, score: played.score,
        seconds: played.seconds, env: job.env, hz: TICK_HZ, params: job.rewardParams, result: played } satisfies RewardContext)
      const r = Array.isArray(scored) ? { rew: scored } : scored
      if (r.rew.length !== steps.length || !r.rew.every(Number.isFinite)) throw new Error('reward() must return one finite number per step')
      rew = r.rew
      done = r.done?.map(Number)
      state = r.state
      if ((done && done.length !== steps.length) || (state && state.length !== steps.length))
        throw new Error('done and state must have one entry per step')
    }
    if (!done) {
      const last = new Map<string, number>()
      steps.forEach((s, i) => last.set(s.agent + '\n' + s.tag, i))
      const ends = new Set(last.values())
      done = steps.map((_, i) => Number(ends.has(i)))
    }
    out.steps = { agent: steps.map(s => s.agent), team: steps.map(s => s.team), tick: steps.map(s => s.tick),
      tag: steps.map(s => s.tag), obs: steps.map(s => s.obs), act: steps.map(s => s.act), logp: steps.map(s => s.logp),
      rew, done }
    if (steps.some(s => s.mask)) out.steps.mask = steps.map(s => s.mask ?? null)
    if (state) out.steps.state = state
  }
  // Keep the wire small: events and frames only when the caller asked.
  if (!job.events && !job.frames) {
    if (job.shotsOnly) out.events = out.events!.filter(e => e.kind === 'goal' || (e.kind === 'strike' && e.action === 'shoot'))
    else delete out.events
  }
  if (!job.frames) { delete out.frames; delete out.frameHits }
  return out
}
