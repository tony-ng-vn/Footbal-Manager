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

## Reproduce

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
