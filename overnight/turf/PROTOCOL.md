# Turf protocol, Phase 1 project 10

I started 2026-12-22 at 05:27:33 UTC with a hard stop before 06:22:33 UTC.
Use at most 1,150 CPU seconds of timed work, with room for small setup checks below the 1,200 second total.
Use one worker and the shared two-slot limiter.
The assigned review baseline is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Change only ground evolution in the existing physical motion module and re-export it through the match entry point.
The independent variable is the ground update on the same initial states and free durations.
Do not change the air, impact, controller, contact solver or historical studies.
Before editing, reproduce all 12 original audit rows with imports redirected to this snapshot and demonstrate a failing cross-path test.
Record old possession outcomes, fingerprints and match prefixes separately.

## Decision before evaluation

Prefer the existing match arithmetic and ordering if measured agreement with a rolling thin shell holds.
For no slip and adequate grip, use dv/dt = -a - b*v^2 where a is rolling resistance and b is the air drag coefficient per mass divided by (1+2/3).
The stopping range is log1p(b*v^2/a)/(2*b).
Use the existing relative range error gate of 1e-5 at 120 Hz and require convergence on refinement for ordinary speeds, not strict improvement below floating point noise.
Use all three turf presets, straight and oblique travel, opposite spin, a square impact and both zero and short steps.
Check for dissipation to exact rest without a kick, test a real impulse between split steps, and compare partition errors for sliding and rolling.
Expect a split free interval to converge, not necessarily be identical.
Measure how much splitting a step changes the result.
Reject a path difference in any paired state or impact flag, a false landing, duplicate grip or lost time.
A settling landing must agree with an explicit impact followed by the same ground interval, to 1e-10 absolute per component or better.
Compare non-settling air and no-op controls.
Require exact baseline ordinary ground match states and short 3v3 and 11v11 prefix hashes unless a changed settling remainder is demonstrated.
Treat unexplained mismatches or a new failing project test as integration blockers.
Report incompatible historical records and changed 2v1 labels explicitly, never change saved expectations or bypass a guard.
These are engineering gates under the model, not field calibration.

## Sequence and controls

Use historical audit launches, old test fixtures, 83167 and 2201 as development anchors.
The reviewed checkout, active jobs, project assignments and common holdout ledger show no overlap with the assigned 9860000-9860999 range.
Use 9860000-9860063 for paired 2v1 development starts with two waiting decisions.
After selecting and freezing the candidate, validate on fresh seeds 9860800-9860863 with perturbed input and 9860900-9860901 for a short new match and reversed direction.
No training, reservations, other teams' seeds or acceptance starts.
Baseline and red tests are separate from at least four measured rounds.
Begin with the shared update and the original audit.
Then choose harder probes based on measured failure or residual uncertainty, including time refinement, landing boundaries and contact splits.
Finish with an independent hash comparison of short prefixes, frozen validation and a reproducibility rerun.
Log each measured round to feedback.json with its rule and next decision.
