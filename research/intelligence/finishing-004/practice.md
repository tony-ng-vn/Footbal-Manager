# What reached the player's movement model?

The frozen player practised some wide shots under pressure. The motor had no input for the opponent. The ordinary tactical controller could still change its aim or plan when it saw a defender.

## First request

Keep the same tactical aim, actor and opening. Remove only the opponent tracks in the shooter's private observation, including remembered opponents. As a separate sensitivity check, keep those tracks and zero only the estimated ball velocity. Compare the requested destination, facing and swing exactly. Omit a comparison only if there is nothing to remove.

| Removed from the first observation | Eligible openings | Different requests |
| --- | ---: | ---: |
| Tracked opponents | 1,382 | 0 |
| Nonzero ball velocity estimate | 1,261 | 1,259 |

[The motor inputs](policy.ts) use the player's body, recovery and observed ball relative to the intended target. None read the other runners. The velocity check measures sensitivity, including very small differences. It does not show whether a change would help. Neither check advances the simulation after changing the observation.

## Which end is the player facing?

The [frozen player's inputs](policy.ts) include the sideways part of the heading, `sin(θ)`. Facing toward goal and facing back toward midfield can give the same value. The body still has to turn before it can swing.

[Hold the opening observation fixed](heading.ts) and replace only the heading with `π − θ`. This reverses the lengthwise component while keeping the sideways component. A 90° turn is a separate sensitivity check. Compare target coordinates, both components of requested direction and swing speed to 1e−8 apiece. This probes the existing observation. It makes no claim about what a player would see after turning.

| Previously seen starts on b029c82 | Requests | Changed on reflection | Changed at 90° | Already preparing or swinging | Swing began only in original / only in reflection / both / neither |
| --- | ---: | ---: | ---: | ---: | ---: |
| 1450–1473 | 175 | 0 | 175 | 33 | 80 / 24 / 0 / 38 |
| 6045000–6045063 | 459 | 0 | 459 | 66 | 205 / 79 / 0 / 109 |

The largest request difference on reflection was below 3.56e−15. For the last column, exclude preloaded legs, clone the actual gait twice and apply the **same original request** for 100 ms (12 physics steps). Measure whether swing speed ever rises above zero. The body moves alone, with no ball or other runners. At seed 6045000, tick 52, away 7 asked for 12 m/s. The original leg reached 1 m/s and the reflected leg stayed at zero. In the actual play this player did not touch the ball first. A prepared leg alone cannot establish contact.

For context, the **untouched** 459 replays reproduced all prior opening IDs and all four flags. Group by the player's actual starting direction. The first two outcome columns count only the first contact in play during the learned plan. The last two allow the rest of the 4.8 s observation, including a return to ordinary control.

| Facing | Starts | First touch during plan | Of those, powered | First touch over window | Direct goal |
| --- | ---: | ---: | ---: | ---: | ---: |
| Own end | 124 | 37 | 5 | 55 | 4 |
| Attacking end | 335 | 156 | 132 | 178 | 58 |

The groups need not match in pressure, ball speed or distance. A player may reasonably want the same final direction from either stance. These results identify information the motor lacks. They do not estimate goals gained by adding it. No altered body played out a shot. All starts were already exposed. The two runs used one low-priority CPU for 15.7 and 38.9 CPU seconds, 15.8 and 39.2 seconds elapsed. No training or live changes.

<details>
<summary>Reproduce the heading check</summary>

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
export FINISHING_REV=b029c82a1bc9d2193959f70e5de95588d8360aa8
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/heading.ts"
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/heading.ts" --archive | node --input-type=module -e '
import {readFileSync} from "node:fs"
const {originals, ...summary} = JSON.parse(readFileSync(0, "utf8"))
console.log(summary)
for (const own of [true, false]) {
  const rows = originals.filter(r => (r.forward < 0) === own)
  const totals = ["hit", "powered", "first", "direct"].map(k => rows.filter(r => r[k]).length)
  console.log(own ? "own" : "attack", rows.length, ...totals)
}'
```

</details>

## Was the situation missing from practice?

The [published recording](https://github.com/tony-ng-vn/Footbal-Manager/tree/95fe0836eb9194ff941a1879139892b937703212) starts the rebound excerpt at match tick 1844. At tick 1850 (92.500 s) away 7 requested a shot. Compare positions at that moment with the 1,383 original practice openings from 192 small matches, games 6041000–6041191. Use pitch coordinates in metres. Physical positions here describe the setup. They are never supplied to the motor in place of observations.

- The shooter was 13.339 m from the goal line and 4.932 m sideways from the selected target. In 55 openings across 51 games both distances were at least that large.
- The nearest opponent was 0.941 m from the ball. Requiring an opponent at least that close leaves 47 openings in 45 games. These comparisons use unrounded distances. A closer opponent does not necessarily have a shorter route to first contact.
- [The match trainer](open_play.py) samples 72 distinct openings per update. For the saved player (seed 425, update 96), reconstructing the random draws gave 6,912 inclusions covering 1,371 unique openings. All 47 were drawn, with 210 inclusions across 88 batches. Count one opening per batch, even though every search direction sees that opening.

These three conditions describe a slice of the old practice library. They do not match an entire situation. The recording had 22 players and a keeper at each end. The practice games had six players and no keeper. Public positions cannot tell us what the 11v11 shooter believed. No alternative shot was simulated on that recording. No weights were updated, no new outcome was measured and no evaluation games were opened.

## Reproduce the input check

From the repository root with the [existing Python environment](README.md), Node and the two Git objects available. If the evidence object is missing, fetch it once with `git fetch --no-tags --no-write-fetch-head --refmap= origin 95fe0836eb9194ff941a1879139892b937703212`. No checkout is necessary. [The script](practice.ts) accepts an uncompressed replay on standard input, a relative tick and a shooter ID. The first check of the seven physical quantities took 56.8 seconds elapsed and 65.6 CPU seconds. Reproducing them with the observation comparisons took 70.2 seconds elapsed and 69.5 CPU seconds on one low-priority worker pinned to one CPU. The draw check used NumPy 2.3.5.

```bash
(
set -eo pipefail
source cloud/env.sh
lab=research/intelligence/finishing-004
py=research/intelligence/.venv/bin/python
raw=artifacts/finishing-004
mkdir -p "$raw"
git show 95fe0836eb9194ff941a1879139892b937703212:rebound.json.gz | gzip -dc |
  FINISHING_REV=bc7beb2fc53098e61c88e6c79121f3aac3354773 \
  nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/practice.ts" 6 away-7 > "$raw/practice.json"
OPENBLAS_NUM_THREADS=1 nice -n 19 "$py" -B - "$raw/practice.json" <<'PY'
import json, sys
import numpy as np
d = json.load(open(sys.argv[1]))
rng = np.random.default_rng(d["fit"])
draws = [rng.choice(d["openings"], size=72, replace=False) for _ in range(d["selected"])]
hits = np.isin(draws, d["pressured"])
counts = np.bincount(np.ravel(draws), minlength=d["openings"])
print("requests", d["opponents"], d["velocity"])
print("library and draws", d["openings"], int(np.count_nonzero(counts)), int(counts.sum()))
print("under pressure", len(d["pressured"]), int(np.count_nonzero(counts[d["pressured"]])),
      int(hits.sum()), int(hits.any(axis=1).sum()))
PY
)
```

## Does opponent distance tell us anything useful?

**It helps distinguish first contacts.** In the [459 approaches](approach.md) the unchanged player got there first while still executing the shot on 74 of 135 occasions when they appeared closer to the ball than any opponent (55%). When level or behind it was 119 of 324 (37%). On the [899 approaches](components.md) the counts were 143 of 243 (59%) and 260 of 656 (40%). The two sets have different seeds and previously published outcomes.

For a fairer comparison than those two groups alone, take one success and one miss from different games. Rank them first by the shooter's distance to the observed ball, nearer first. Then rank them by how much farther the nearest tracked opponent is from that same ball. The tactical target and all actions stay fixed. The [offline calculation](race.ts) scores one for a correctly ordered pair and half for a tie. A perfect ranking scores 100%. Guessing averages 50%. The player made exactly the same moves throughout this comparison.

| Result to distinguish | Games | Self distance | With opponent | Paired gain in points and approximate 95% interval |
| --- | ---: | ---: | ---: | ---: |
| First contact during active plan | 64 | 61.43% | 65.55% | +4.12 [+1.31, +6.92] |
| Same on second panel | 128 | 61.54% | 65.06% | +3.52 [+1.78, +5.26] |
| First contact within 4.8 s | 64 | 62.48% | 67.31% | +4.83 [+2.32, +7.34] |
| Same on second panel | 128 | 62.29% | 66.46% | +4.17 [+2.51, +5.82] |
| Direct goal within 4.8 s | 64 | 45.60% | 49.58% | +3.98 [+0.64, +7.32] |
| Same on second panel | 128 | 46.66% | 52.75% | +6.09 [+3.90, +8.27] |

The primary comparison used 6045000–6045063 on `b029c82`. We required a positive lower bound to repeat on 6044000–6044127 on `5eaa8dd`. Each jackknife estimate leaves out a whole game and every pair involving that game. All 1,358 openings had at least one opponent track. Using actual distances as a diagnostic gave 67.08% and 66.52% on the primary ranking. That information was never given to the player.

This comparison adds one number to a distance ranking. Other inputs already used by the motor, such as speed and recovery, may explain some of the same variation. It does not establish that training on an extra input helps. In particular the two direct-goal rankings with opponent information were near 50%. The test supplies no reason to reward simply touching the ball first.

### When did the shooter first make contact?

The training label allows the same player to score after their learned movement ends. A timing check on the saved records grouped each direct goal by the shooter's first contact.

| Games | Powered during plan | Passive during plan | After handoff | All direct goals |
| --- | ---: | ---: | ---: | ---: |
| 64 | 58 | 3 | 1 | 62 |
| 128 | 114 | 3 | 3 | 120 |

For example, in game 6045052 at tick 935, home 9 began the movement at 46.750 s, handed back control at 46.800 s and struck the ball at 47.276 s. That goal counts under the original 4.8 s rule. On the second panel, even the 114 goals with an early powered contact exceed the equal-practice player's 67 total direct goals. Multiple touches by the same shooter are possible. These counts cannot prove which touch caused a goal or how the player would perform under a different reward.

### Could bursts of contact explain the goals?

Check the sequence from each decision to the direct goal. Count only physical touches and strikes. The [match audit](../../small-match/evaluation/events.ts) flags four contacts within 100 ms. It also checks for successive powered strikes by the same player within 100 ms. A control marker adds no physical contact.

| Openings | Goals | One contact | One powered strike during the learned plan | Goals with a contact burst |
| ---: | ---: | ---: | ---: | ---: |
| 459 | 62 | 58 | 57 | 2 |
| 899 | 120 | 116 | 113 | 0 |

On the larger set the longest scoring sequence contained three contacts. Even counting only the 113 single powered strikes within the plan, the match-trained player's total exceeds all 67 direct goals from equal drills. This conservative recount uses the same shots and keeps the original reward. The shortest gap between successive strikes in one scoring sequence was 1.355 seconds on the smaller set and 1.137 seconds on the larger one.

The four multiple-contact goals in the smaller set had the following histories. Keep both warnings in the original total.

| Seed and decision tick | First contacts in match seconds |
| --- | --- |
| 6045008 at 210 | Two strikes at 11.061 and 12.416. |
| 6045012 at 710 | Five passive touches between 35.650 and 35.700. Burst warning. |
| 6045051 at 313 | Four passive touches between 15.684 and 15.717, a fifth at 15.990, then a strike at 17.489. Burst warning. |
| 6045061 at 313 | A touch at 15.799, then a strike at 16.553. |

These counts describe contacts after the selected shot request only. A burst can occur before that request or elsewhere in the minute. The study does not test whether the underlying boot motion is realistic.

<details>
<summary>Inspect the four sequences</summary>

Run after sourcing `cloud/env.sh` and setting `lab=research/intelligence/finishing-004`. The check of 120 saved successes from 78 games took 38.7 seconds elapsed and 38.3 CPU seconds. Repeating both complete panels with the added counts and strict TypeScript check took 93.6 seconds elapsed and 93.0 CPU seconds. The following four cases took 4.7 seconds on one reduced-priority worker. The ranking estimates were unchanged.

```bash
FINISHING_REV=b029c82a1bc9d2193959f70e5de95588d8360aa8 nice -n 19 node --import "./$lab/snapshot.mjs" --input-type=module - <<'JS'
import {moments} from './research/intelligence/finishing-004/transfer.ts'
import {attempt} from './research/intelligence/finishing-004/approach.ts'
import {loadActor} from './research/intelligence/finishing-004/individual.ts'
import {epsilon} from './research/small-match/evaluation/events.ts'
import {strict as assert} from 'node:assert'
const net=loadActor('research/intelligence/finishing-004/open-play.json','match').actor
for(const [seed,tick] of [[6045008,210],[6045012,710],[6045051,313],[6045061,313]]) {
 const shot=moments(seed).find(s=>s.point.tick===tick)
 const r=attempt(shot,net,false,(replay,end)=>{
  const goal=replay.events.findIndex(e=>e.kind==='goal')
  const contacts=replay.events.slice(0,goal).filter(e=>e.kind==='touch'||e.kind==='strike')
  assert(contacts.length>1&&contacts.every(e=>e.player===shot.first.self.id))
  const burst=contacts.some((e,i)=>i>=3&&e.time-contacts[i-3].time<=.1+epsilon)
  console.log(JSON.stringify({seed,tick,player:shot.first.self.id, contacts:contacts.map(e=>[e.kind,+e.time.toFixed(6)]),burst}))
 })
 assert.equal(r.direct,true)
}
JS
```

</details>

### Reproduce the rankings and timing counts

The records used the original actor without the rejected adjustment. All 459 identities and contact, powered, first and goal flags matched the earlier records. The other 899 matched the published totals for first contacts and direct goals. These checks took 31.5 and 57.1 seconds elapsed (31.4 and 56.9 CPU seconds) with one worker. NumPy and TypeScript agreed on all six rankings and intervals when rounded to 0.001 percentage points. A repeat of the first panel printed identical results (29.4 seconds elapsed, 29.3 CPU seconds).

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
FINISHING_REV=b029c82a1bc9d2193959f70e5de95588d8360aa8 \
  nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/race.ts"
FINISHING_REV=5eaa8dd248a6cc3ec783e3d6083de517d840c8ab \
  nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/race.ts"
```
