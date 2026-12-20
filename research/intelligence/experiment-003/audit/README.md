# How much of a timing gain survives a different defender?

## What Experiment 002 established

The [forecast](../../../../src/pass-forecast.ts) scores delays using predicted boot clearance from exact opening geometry and velocity.
Later sightings reweight the same scores by speed changes until the approach begins.
The [opening plan](../../stopping/results/confirmation/primary.json) gained 118 receptions over immediate play (5825 versus 5707).
Of 8000 starts, 6371 went immediately.
Only 11 of 203 revisions changed reception, with eight wins and three losses (5830 total, paired sign test p = 0.227).

Against immediate play, 234 gains and 111 losses came with 56 more clean receptions, 48 more defender controls and 125 fewer loose balls.
Across the [same 800 openings](../../stopping/results/confirmation/matched.json), net gains were -5, -10, +2, +36 and +16 in order of increasing commitment.
On [unfamiliar timings](../../stopping/results/confirmation/intermediate.json) the controller lost 18 in 2000.
The evidence for choosing a delay is stronger than the evidence for looking again.

## Pilot plan before replay

Pair immediate play, the first plan and the [frozen live policy](../../stopping/results/policy.json) on openings 3400000 through 3400499 under the same six-second deadline.
Cross each opening with the five practiced defender commitments (0, 4, 8, 12, 16 ticks) and separately with their eight one-tick neighbors.
Count both gains and losses, track reversals under a 50 ms shift and reject inconsistent plans for identical observation histories.
Keep all starts when scoring sustained reception, control, loose balls, clean receptions and direct receptions clearing the defender's centre by at least 32 cm.
This [001 sensitivity check](../../README.md) uses interpolated 20 Hz positions.
The single simulated boot makes close passes worth inspecting, but proximity cannot establish a missed collision.

## Pilot findings

| Panel | Immediate | First plan | Live | Live wins / losses vs immediate | Live wins / losses vs plan |
| --- | --- | --- | --- | --- | --- |
| Practiced | 1762 / 2500 | 1789 | 1792 | 84 / 54 | 3 / 0 |
| Neighbors | 2920 / 4000 | 2933 | 2933 | 129 / 116 | 4 / 4 |

The live gain over immediate play was 1.20 percentage points [0.39, 2.01] on practiced timings and 0.33 [-0.33, 0.98] on neighbors.
Approximate paired 95 percent intervals use 500 independent openings per panel.
Defender controls rose by 18 and 54 while attacking retention rose by 26 and 7.
No identical observation histories produced different plans.
In an exploratory check, repeating the first sighting changed six plans in 500 because unchanged speed itself shifts the forecast weights.

On practiced timings the live start varied across defenders on 64 openings and 32 openings contained both wins and losses.
Of 84 gains, 38 involved a defender touch, 24 were close direct balls and 22 cleared the distance check.
Counting only clear direct receptions across all starts still improved the score from 1249 to 1310, including changes where both timings succeeded.

Only 39 gains survived every available 50 ms shift.
Fourteen became losses under at least one shift despite unchanged passer timing.
On opening 3400080, waiting 100 ms turned a loose ball into control by #7 against a 400 ms commitment.
Against 350 ms the same delay changed control by #7 to control by #8.
All four passes touched #3.

## Guardrails for confirmation

- Freeze the [primary comparisons](../protocol.md), opponents, checkpoints and splits.
  Keep every variant of an opening together, average paired differences within each opening and report subgroup reversals separately.
- Compare learning with initialization and a fitted constant.
  Match actions, deadlines and latency when comparing opening-only, current-only and history-based policies.
  Keep seeds, instructions, future labels and counterfactual rollouts out of inference.
- Change hidden instructions while preserving the visible history.
  Requests can diverge after a visible cue, then motor delay must elapse before execution changes.
  Check passive replay parity, bounded movement, actual boot changes, missed kicks, deflections and who controls rebounds.
- Cross each checkpoint with fixed, historical and independent opponents.
  Report each side's worst decline from earlier checkpoints and whether added stops merely create loose balls.
- Show action frequencies and their effects on contact and control by situation.
  Claim useful anticipation only if better forecasts at a fixed horizon also improve decisions against unfamiliar opponents.

## Reproduction

From the repository root on this workstation, one low-priority Node 26.15 run took 4.8 seconds.

```sh
source cloud/env.sh
audit=research/intelligence/experiment-003/audit
node --test "$audit/audit.test.ts"
~/.local/bin/agent-process run --name fm003-f-audit --ttl 600 -- nice -n 16 node "$audit/audit.ts"
```
