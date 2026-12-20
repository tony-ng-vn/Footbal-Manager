# Experiment 003 D. Can the defender get there?

**Use reach to estimate chances after a kick.**
The combined forecast beat every baseline on 2,000 fresh 2v1 starts.
The defender touched the ball next 758 times but gained control only 417 times.
The receiver recovered 173 of those deflections.
No player acted on a forecast, so this provides no evidence of better pressing, coordination or passing.

## What the forecast sees

At the first moving-ball sighting after the kick, [geometry](space.ts) projects the independent ground ball and measures how closely each boot could approach.
One estimate keeps velocity and facing fixed.
Another allows acceleration, speed and turning within the drill's limits.
[Calibration](calibration.ts) converts the two near runner gaps into observed frequencies of contact and control from 4,000 training starts.
There is no player identity, hidden run instruction, future sighting or simulated opponent rollout in the forecast.

## What worked

Lower Brier scores mean smaller squared probability errors.
The raw rules predict one winner with certainty and reuse that guess for control.
The learned estimates score contact and control separately.

| Fresh starts | Defender next touch | Defender control | Receiver control |
|---|---:|---:|---:|
| Training frequency | 0.2354 | 0.1650 | 0.2070 |
| Fixed boots | 0.3605 | 0.2200 | 0.2890 |
| Coast | 0.2805 | 0.3210 | 0.2910 |
| Earliest reachable | 0.3370 | 0.5075 | 0.4235 |
| Calibrated coast | 0.1576 | 0.1430 | 0.1616 |
| Calibrated reach | 0.1419 | 0.1320 | 0.1495 |
| Both calibrated together | **0.1272** | **0.1248** | **0.1392** |

Both [predeclared tests](protocol.md) passed.
For next touch the joint model reduced loss by 0.1081 against the training rate (paired 95% interval 0.0986 to 0.1177) and 0.0304 against calibrated coasting (0.0240 to 0.0368).
All 758 defender contacts looked reachable, but treating the earliest possible arrival as the winner made 674 errors.
On those actual contacts the reach estimate was 19 ms early on average and coasting's closest approach had 12 ms mean absolute error.
Calibration still overstated the highest band, predicting 86% across 108 cases with 80% observed.

## Limits on transfer

- On 1,000 starts with unfamiliar run timings and 1,000 longer passes, gains against calibrated coasting were 0.0383 and 0.0347 respectively.
  These groups share starts.
- Exchanging the runners' teams in 1,000 paired in-flight restarts changed zero next contacts by depth but changed near runner control 14 times and far runner control 11 times.
  The existing fast-ball meeting rule is shared across teams.
  This checks role symmetry within a drill, with touch memory and the deadline reset in both arms.
- A [post-confirmation check](diagnose.ts) found 630 matched receiver contacts.
  The boot moved toward the pass by 0.31 m on standard passes and 2.33 m on long ones on average.
  Coasting's closest approach was late by 96 ms and 484 ms respectively, with no estimate clipped by the horizon.
  A good next-touch forecast can miss when a receiver will move to meet the ball.
- The inputs are exact and the simulator has a single effective boot, one kind of strike and one moving opponent.
  The 120 Hz reach estimate ignores collisions and assumes zero unseen spin.
  Speed, acceleration, turn and boot limits mirror private simulator constants and should be shared before integration.
  Neither an entire pitch nor a pre-kick choice was evaluated.

## Next test

Keep this in research.
For defending and pressing, compare feasible changes of direction by eventual control and the space left behind after a failed challenge.
For receiving and off-ball creation, let the runner choose between physically possible runs and measure how the opponent and available passing lanes change before release.
Test those choices on new seeds with and without the forecast before crediting it for coordinated movement.

## Evidence and reproduction

The pilot crossed 200 openings with five commitments and found 739 distinct sightings.
Identical views gave different next contacts in 46 groups and different near control in 20.
Even a predictor knowing those groups' exact frequencies would have pilot next-touch loss 0.0262, versus 0.2263 for one constant forecast.
On pilot seed 3300030 at 0.40 s, hidden 0.60 s and 0.80 s commitments yield the same view but opposite winners.
The [frozen model and validation](frozen.json) have SHA-256 `5bb9c0e8637b6f3bed1b69fbeb3d00ef8aacaa9261a202689b4b4fa473f63e36`.
Validation next-touch loss on 1,000 starts was 0.1167 against 0.1482 for calibrated coasting.
[Results](results.json) use columns for near touch, far touch, near control and far control, in that order.
Gain triples give the next-touch loss reduction and lower and upper 95% limits.
Reliability rows give count, average forecast and observed frequency in successive fifths of the probability range.

Node 26.15.0 on arm64, one low-priority worker, no extra dependencies or paid compute.
Pilot, fit with validation and frozen evaluation took 0.40, 1.71 and 1.81 seconds respectively, peaking at 148 MiB in those runs.
A warmed spatial query and lookup took about 50 microseconds over 1,000 calls on 200 repeated pilot sightings, excluding sensing and simulation.
The fit, validation and frozen evaluation reproduced byte for byte.
From the checkout root in Bash, the following commands compare against saved files without overwriting them.

```bash
source cloud/env.sh
set -o pipefail
space=research/intelligence/experiment-003/space
run_space_experiment() {
  local label=$1
  shift
  ~/.local/bin/agent-process run --name "fm003-d-$label" --ttl 900 -- nice -n 16 node --single-threaded --v8-pool-size=1 "$@"
}
run_space_experiment test --test "$space/space.test.ts"
run_space_experiment pilot "$space/experiment.ts" pilot
run_space_experiment fit "$space/experiment.ts" fit | cmp - "$space/frozen.json"
run_space_experiment confirm "$space/experiment.ts" confirm | cmp - "$space/results.json"
run_space_experiment diagnose "$space/diagnose.ts"
```
