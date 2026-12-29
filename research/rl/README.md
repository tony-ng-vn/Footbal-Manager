# Reinforcement learning on the match engine

Train and test learned decisions on the same 3v3 and 11v11 simulation the game ships.
A learned player sees only its private belief, moves through the same motor and meets the same ball.
Everything here is offline research.
The game never imports it.

Read the [protocol](PROTOCOL.md) before generating data, then copy the [report template](TEMPLATE/REPORT.md).
An experiment owner follows the [runbook](RUNBOOK.md) and the `BRIEF.md` in their folder.
[00-smoke](experiments/00-smoke/smoke.py) is a worked example of the whole loop. It is a sample, not a result.

## Quickstart

Run from the repository root after `npm ci`. Cached runs use the project TypeScript scanner.
Python is the shared CPU environment from `./research/setup.sh --intelligence`.
The tools were built and tested on Node 22.21.1, where the game's own 215 checks also pass.

```bash
py=research/intelligence/.venv/bin/python
node --test research/rl/core/*.test.ts                      # 8 checks, about 5 s
"$py" -m unittest discover -s research/rl/train
node research/rl/core/cli.ts bench                          # 3v3 games per second on this machine
node research/rl/core/cli.ts bench --env 11v11 --seconds 300 --count 4
"$py" research/rl/experiments/00-smoke/smoke.py             # train, ladder, validate, report: about 2 minutes
node research/rl/core/cli.ts record --media research/rl/experiments/00-smoke/media.json --out artifacts/rl/00-smoke/media
```

Set `RL_WORKERS` to the number of simulation processes you were assigned. The default is 2.

## Measured throughput

Apple M2 Pro, Node 22.21.1, plain hand-written teams, other work running on the machine.

| Match | Per worker | With 2 workers |
| --- | ---: | ---: |
| 3v3, one minute | 3.1 games per second (185 times real time) | 5.8 games per second |
| 11v11, five-minute opening | 22 times real time, about 13.5 s each | 43 times real time |

A full 11v11 match takes about four minutes per worker.
Train in 3v3 where goals are common, then check transfer in 11v11.

## Experiments

Each experiment owns one folder, one branch and one block of seeds.

| Folder | Branch | Question |
| --- | --- | --- |
| `experiments/01-coach-plan-es` | `utkarsh/coach-plan-es` | Can evolution on the coach's plan numbers fix the possession side's missing shots? |
| `experiments/02-pass-choice-value` | `utkarsh/pass-choice-value` | Can a learned correction to the option scores pick better passes? |
| `experiments/03-release-timing-ppo` | `utkarsh/release-timing-ppo` | Pass now or wait, learned over whole possessions? |
| `experiments/04-press-or-cover` | `utkarsh/press-or-cover` | After losing the ball, press or cover? |
| `experiments/05-offball-mappo` | `utkarsh/offball-mappo` | Can teammates learn off-ball movement together? |
| `experiments/06-learned-gaze` | `utkarsh/learned-gaze` | Can players learn where to look? |
| `experiments/07-finishing-vs-keeper` | `utkarsh/finishing-vs-keeper` | Finishing against a keeper within realistic leg limits? |
| `experiments/08-selfplay-league` | `utkarsh/selfplay-league` | Does a self-play league climb, and can a team adapt mid-game? |

## How the pieces fit

| File | What it gives you |
| --- | --- |
| [core/spec.ts](core/spec.ts) | `TeamSpec`: a team as JSON. Hand-written settings plus learned modules loaded by path. |
| [core/arena.ts](core/arena.ts) | `play3`, `play11`: one match between two specs. Score, metrics, exploit flags, optional steps, frames and events. |
| [core/mlp.ts](core/mlp.ts), [core/rng.ts](core/rng.ts) | A tiny network from JSON weights, Gaussian and categorical sampling with log-probabilities, seeded noise. |
| [core/metrics.ts](core/metrics.ts) | Goals, shots, passes, direct receptions, turnovers, recoveries, possession, territory and physical red flags. |
| [core/jobs.ts](core/jobs.ts), [core/serve.ts](core/serve.ts), [core/pool.ts](core/pool.ts) | One job is one match. The same runner serves the TypeScript pool and Python trainers. |
| [core/paired.ts](core/paired.ts), [core/stats.ts](core/stats.ts) | Candidate against baseline on the same openings with sides swapped, clustered by opening. |
| [core/ladder.ts](core/ladder.ts) | Elo for a set of specs, baseline anchored at 1000, intervals from resampling openings. |
| [core/record.ts](core/record.ts) | A replay file for the media renderer. |
| [core/seeds.ts](core/seeds.ts), [core/plans.ts](core/plans.ts) | Seed ownership. Named 11v11 plans and the default opponent panels. |
| [train/bridge.py](train/bridge.py), [train/es.py](train/es.py), [train/ppo.py](train/ppo.py), [train/report.py](train/report.py) | Workers from Python, evolution strategies, PPO and shared report helpers. |

### Describe a team

```json
{ "label": "wide support", "profile": { "range": 9, "depth": 0.5 } }
{ "label": "direct City", "plan": "possession", "planValues": { "direct": 0.6, "press": 0.7 } }
{ "label": "learned release", "modules": [
  { "hook": "release", "module": "research/rl/experiments/03-release-timing-ppo/release.ts", "params": { "net": {} } } ] }
```

An empty spec `{ "label": "baseline" }` is the game's own team and replays the game exactly.
3v3 fields are `profile` (preferred passing range in metres, cover depth as a fraction) and `attention` (`"trackBall"` turns on independent gaze).
`lookAround: true` turns on the brain's option of that name in both formats: watching the ball keeps it inside the view cone, and the spare width goes to the teammate seen longest ago. Omitted, the game's default applies.
11v11 fields are `plan` (`possession`, `intensity` or the held-out `lowBlock`), `planValues` (`width`, `line`, `press`, `direct`, `support`), `roles` (anchors by shirt number) and `abilities`.
`modules` apply in order to both formats.

### Write a learned module

A module is one `.ts` file in your experiment folder that exports `create(params, ctx)`.
It returns the brain hooks it replaces or wraps: `support`, `value`, `release`, `attention`, `closeDown`, `contest` or `search`.
Their signatures are the game's own, in [player.ts](../../src/small-match/player.ts).
The factory runs once per player per period, so closures hold that player's private memory.

```ts
import { check, forward, gaussian, type Mlp } from '../../core/mlp.ts'
import type { ModuleFactory } from '../../core/spec.ts'

export const create: ModuleFactory = (params: { net: Mlp, std: number }, ctx) => {
  const net = check(params.net, 6, 1)
  return {
    // Add a learned correction to whatever score the hand-written brain gives this option.
    value(belief, option, facts) {
      const base = ctx.base.options.value?.(belief, option, facts) ?? facts.base
      const obs = [/* six numbers from `belief`, `option` and `facts` only */]
      const { act, logp } = gaussian(forward(net, obs), params.std, ctx.rng, ctx.explore)
      ctx.record({ agent: belief.self.id, tick: belief.tick, obs, act, logp })
      return base + Math.tanh(act[0])
    },
  }
}
```

- `ctx.base` holds the hand-written support and options being wrapped. In 3v3 the base has no `value`, `release`, `closeDown`, `contest` or `search`, so fall back as above. In 11v11 it has `value`, `closeDown`, `contest`, `search` and `attention`.
- `ctx.explore` is false during evaluation. The sampling heads then return the mean or the most likely choice.
- `ctx.rng` is exploration noise only. `ctx.record` is a no-op unless that team is collecting.
- `ctx.sign` is the attack direction (+1 or -1), `ctx.pitch` the dimensions, `ctx.env` `3v3` or `11v11`. In 11v11 `ctx.role` and the live `ctx.plan` are also set.
- Read only the belief passed to the hook and the player's own body. See [gate.ts](experiments/00-smoke/gate.ts) for a complete small module.

### Roll out and reward

A job is JSON. From Python:

```python
import sys; sys.path.insert(0, "research/rl/train")
from bridge import Bridge, job, paired_fitness, seeds
with Bridge() as bridge:                     # RL_WORKERS processes under nice
    results = bridge.run([job("3v3", learner_spec, {"label": "baseline"}, seed, seconds=60,
                              collect=[True, False], noise=7, reward="research/rl/experiments/<id>/reward.ts")
                          for seed in seeds("03-release-timing-ppo", "train", 16)])
```

For new runs, `ms` measures user plus system CPU milliseconds in the synchronous match simulation.
A reused match costs zero simulation milliseconds. Paired reports count all requested games and sum only the CPU time charged to this run.
This excludes worker startup, cache I/O, the Python trainer and reward computation after play.
Older files used elapsed time, which could include laptop sleep. Keep their original timing caveats.
Each result has `score`, `metrics`, `flags`, `ms` and, when collecting, `steps` with `obs`, `act`, `logp`, `rew`, `done`, `agent`, `team`, `tick` and `tag`.
Other job fields are `halfSeconds` (11v11), `explore` (default true for collecting teams), `events`, `frames` (`true` or `[from, to]` seconds), `audit` (3v3 at 60 s: the shared replay audit) and `rewardParams`.

The reward file exports `reward(ctx)` and runs after the match on physical events.
It returns one number per step, or `{ rew, done, state }`.
`done` ends an agent's episode early. By default each agent's last step ends it.
`state` is a training-only input for a centralized critic. Export `needsFrames = true` to receive frames for it.
With `needsFrames`, `frames[i]` is the observation at tick `i` from kickoff.
See [reward.ts](experiments/00-smoke/reward.ts) and `RewardContext` in [jobs.ts](core/jobs.ts).
A worker loads each module and reward file once. Open a new `Bridge` after editing one.

### Train

```python
from es import evolve            # numpy only
run = evolve(fitness, x0, out="artifacts/rl/<id>/es", generations=30, population=16, sigma=0.1)
# fitness(candidates, generation) -> one score each, on the same seeds for every candidate.
# paired_fitness(bridge, "3v3", specs, opponents, seeds(...), seconds=60) gives mean goal difference from both sides.

from ppo import PPO, collect, mlp, to_json
actor, critic = mlp([6, 16, 1], last_scale=0.1), mlp([6, 16, 1])
learner = PPO(actor, critic, head="gaussian", hz=20, gamma=0.98)   # or head="categorical"
stats = learner.update(collect(results), std=0.3)                  # send the same std to the module
assert stats["logp_error"] < 1e-4     # the TypeScript and torch policies are the same function
weights = to_json(actor)                                           # goes into the module's params
```

`evolve` saves its state every generation and continues when called again with the same `out`.
`training.jsonl` keeps every centre, so checkpoints can be chosen later on selection seeds.
One actor is shared by every player. Pass `central=True` to give the critic the reward module's `state`.
With `hz=20`, `gamma` is per second of match time, because decisions are unevenly spaced.

The PPO trainers in 03, 05 and 06 commit each completed iteration to `state.pt`.
Restart the same command to restore the actor, critic, optimizer and shuffle generator and
repair an interrupted log or policy export. You may increase the iteration limit when
exploration noise is constant. Changing the schedule, seed offset or other training settings
requires a new run. Use one writer per run. Keep older runs with their original configuration
and log. A conflicting log stops the restart so you can inspect it without losing evidence.

### Evaluate, rank and record

```bash
cli="node research/rl/core/cli.ts"
$cli paired --candidate specs/final.json --baseline specs/baseline.json --opponents heldout \
  --experiment 03-release-timing-ppo --split validation --count 64 --head-to-head --out artifacts/rl/03/validation.json
$cli ladder --config research/rl/experiments/<id>/ladder.config.json --out research/rl/experiments/<id>/ladder.json
$cli record --media research/rl/experiments/<id>/media.json --out artifacts/rl/<id>/media
$cli record --env 11v11 --home a.json --away b.json --seed 180000001 --from 30 --to 50 --out clip.json.gz
$cli play --env 3v3 --home a.json --away b.json --seed 150000000 --audit
$cli seeds
```

- `paired` plays candidate and baseline against each opponent on the same seeds from both sides. It reports per-opponent and pooled differences for goal difference, points, goals, shots, passes, direct receptions, turnovers, recoveries, possession and territory, each with a normal and a bootstrap 95% interval and gained, equal and lost openings. `verdict` is `win` only when both intervals clear zero. `--opponents` takes `heldout` (default), `familiar`, `all`, `none` or spec files. Add `--env 11v11 --seconds 900` for full-pitch openings.
- The top-level `verdict` tests goal difference. `metricVerdicts` applies the same interval test to each pooled metric before rounding. A study can have additional conditions for its registered decision.
- Add `--fixtures` to `paired` to save team specs, scores and raw flags in the output. Use an ignored path under `artifacts/rl`. Games are indexed by panel (-1 for head-to-head), seed, side (0 home, 1 away) and arm (0 candidate, 1 baseline). Keep final inspection within the study protocol.
- Study 05 saves fixtures in its raw evaluation output. Pass that file to `outside.py learned --paired FILE` to replay just the worst three. For study 06, use `audit.py openings --spec specs/final.json --count 32 --paired FILE` with the matching 3v3 final panel. Omit `--paired` to run an older panel again. A supplied file must match both team specs and the opponent panel and cover every requested opening.
- `ladder` reads entries `{ id, label, kind, step, spec }` and seeds from a config. `mode` is `roundrobin` or `anchored` (every entry meets only the baseline and opponent entries, cheaper for many checkpoints).
- For repeated evaluations in trusted worktrees on one machine, export the same absolute directory in each shell, for example `export FM_RL_CACHE_DIR="$HOME/.cache/football-match-lab/rl"`. This replaces the local cache while set. Use a private directory for this project. Only share deterministic jobs with fully tracked inputs. On macOS and Linux, simultaneous misses for a shared match wait for its owner and reuse the completed result. A failed or dead owner leaves the match eligible for retry. Use a local POSIX filesystem in the same PID namespace. Do not share across hosts, containers or network drives. A stalled owner or reused process ID can delay a waiter. Windows only reuses completed results. Clear the directory when idle to reclaim space. Unset the variable to use the local cache again.
- Both cache finished matches under `artifacts/rl/cache`, keyed by the job, Node version and relative imports of the worker, team modules and reward. Import local data such as JSON directly or include it in job parameters. Runtime file reads and computed imports inside a policy are invisible to the scanner. Identical requests within a batch share one simulation and still count separately in the report. A fully cached batch starts no new match workers. Rerun the same command to resume. Add `--no-cache` to force fresh matches.
- The Python bridge reuses matches only when the caller opts in and `FM_RL_CACHE_DIR` is set. Training and audits stay fresh.
  - Experiment 01's [compare.py](experiments/01-coach-plan-es/compare.py), `levers.py` and `swap.py` can share 900-second openings from the training split with built-in possession and intensity plans, including plan values, roles and abilities.
    Shared comparisons bypass the study's local cache and run unrecognized requests fresh. Only newly simulated matches enter the ledger.
    Unset the variable for the faster local lookup when the engine is unchanged. Use a disposable checkout for repeats since these scripts write reports under `logs/`.
  - Experiment 02's `paired_table` accepts built-in behaviour and the deterministic pass-value module without noise.
  - Experiment 05's [profiles.py](experiments/05-offball-mappo/profiles.py) reuses only built-in support profiles and the baseline. Run `profiles.py` then `profiles.py --refine` to repeat the same search. Refinement reads the current winner from `profiles.json`.
  - Experiment 08's `levers.py` and [knockout.py](experiments/08-selfplay-league/knockout.py) can reuse matches involving only the baseline and fixed DNA teams. For a knockout rerun in a disposable checkout, set `RL08_SANDBOX=1` to skip ledger writes and use a new `--tag` to preserve the published report.
- The Python bridge keeps one pool across eligible batches. Its `verified` subdirectory stores a checksum over each complete result and job key, separate from older pool files. Damaged entries run again. Checksums detect accidental damage and still require trusted storage. Keep sources and data stable during a run. A cold run can cost more. Unset the variable for independent reruns.
- To repeat a lever study without updating its reference report or ledger, use a disposable checkout and set `RL08_SANDBOX=1` and `--out artifacts/rl/lever-check.json`. Each setting still reports both sides of every opening. Reused games add zero simulation CPU time.
- `flags` in every result count contact bursts, repeat strikes, concentrated contacts and how far a runner left the pitch. Compare them between arms before trusting a gain.

The [02 contact report](experiments/02-pass-choice-value/contacts.ts) and [05 heat map](experiments/05-offball-mappo/heat.ts)
read both sides of one game when swapping identical built-in teams leaves the inputs unchanged.
Their JSON counts both views. Add `--stats` to print the number of games actually simulated to stderr.
Use that count once in a new manual budget for contact readings or for the heat map portion of `heatMapAuditClips`.
Keep the published totals with the runs that produced them.

File formats for `results.json`, `ladder.json`, `media.json` and the replay file are in [SCHEMAS.md](TEMPLATE/SCHEMAS.md).

## Not covered here

- **Counterfactual branches.** The arenas play whole matches. To replay one moment with one changed decision, use `stream()` with `Branch.from` as the [pressing study](../small-match/pressing/match.ts) and the [release study](../small-match/release/sample.ts) do.
- **Drills.** A single-situation drill keeps its own small arena, as [finishing-004](../intelligence/finishing-004/arena.ts) does. Reuse `mlp.ts`, `rng.ts`, the trainers and the report formats, and check transfer in whole matches with `play3` or `play11`.
- **Rendering.** Video is produced from replay files by the media tools on `utkarsh/rl-media`.
