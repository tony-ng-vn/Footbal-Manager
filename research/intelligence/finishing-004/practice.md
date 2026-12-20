# What reached the player's movement model?

The frozen player practised some wide shots under pressure. The motor had no input for the opponent. The ordinary tactical controller could still change its aim or plan when it saw a defender.

## First request

Keep the same tactical aim, actor and opening. Remove only the opponent tracks in the shooter's private observation, including remembered opponents. As a separate sensitivity check, keep those tracks and zero only the estimated ball velocity. Compare the requested destination, facing and swing exactly. Omit a comparison only if there is nothing to remove.

| Removed from the first observation | Eligible openings | Different requests |
| --- | ---: | ---: |
| Tracked opponents | 1,382 | 0 |
| Nonzero ball velocity estimate | 1,261 | 1,259 |

[The motor inputs](policy.ts) use the player's body, recovery and observed ball relative to the intended target. None read the other runners. The velocity check measures sensitivity, including very small differences. It does not show whether a change would help. Neither check advances the simulation after changing the observation.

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
