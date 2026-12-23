# Audit of the RL code: registered expectations

Group `audit`, seed sub-block 1,140,000,000 to 1,140,999,999.
Written and pushed before any reproduction or invariant number is computed.
The write-up goes in [AUDIT.md](AUDIT.md) and the scorecard rows in `results.json`.

## Questions

1. **Correct.** Do the shared core, the trainers, the media pipeline and each experiment's module, evaluation and selection code do what the reports say?
2. **Reproducible.** Does a committed final game replay exactly from its frozen spec and seed, whatever the worker count, run twice, and through the CLI or the arena directly?
3. **Physically honest.** Does a learned player move, turn, kick and see under exactly the limits of the hand-written player?
4. **Fast enough.** Can a learned 11v11 team decide in real time in a browser worker: 22 players at 20 Hz?

## Expectations and decision rules

| Check | Expected | Rule |
| --- | --- | --- |
| Final games re-run from frozen specs (a sample per experiment) | 100% identical score and metrics | Anything below 100% is a finding. Reported as "share of final games reproduced" with the count. |
| 1 worker against 2 workers | Identical result hashes | Any difference is a bug. |
| The same run twice | Identical result hashes | Any difference is a bug. |
| CLI against `arena.ts` directly | Identical result hashes | Any difference is a bug. |
| Achieved speed, acceleration, turn rate and boot speed, learned against hand-written | Never above the shared motor limits, in either arm | Any exceedance is a bug. |
| Commanded requests from learned modules | The same request kinds as the hand-written brain; no new effects | A module that bypasses the motor or sensor is a bug. |
| Sensing (view cone, peripheral, sighting delays, contact physics) | Identical code path and parameters in both arms | Any difference not declared in the experiment's report is a bug. |
| Learned decision cost | Under 0.1 ms per decision in Node, so 22 players at 20 Hz cost under 5% of one core | Above 1 ms per decision would rule out a real-time browser worker without batching. |

A finding is reported only after a test or a run shows it.
If a fix changes a published number, the old and new numbers both go in AUDIT.md and a dated correction note goes in the affected `REPORT.md`.
