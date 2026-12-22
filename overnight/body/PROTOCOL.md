# Phase 1 body trial, 2026-12-22

Worktree t3/phase-1-physical-balance-and-recovery at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Team 1 owns only research/phase1/body.
Read-only coordination 38e33b92d94c68ce96c3c90715a6892daf056bcf has no body orders and all 17 physics reports reached done.
No existing study, Git reservation or active assignment overlaps the seed groups below.

## Question and comparison before simulation

Can a fast support response preserve a real receiving contact after a shoulder impulse, without trading falls for slip?
Use the existing free 75 kg player, capped joint motors, 500 Hz split solver and 0.43 kg rolling sphere in the receiving pilot.
No second dynamics path, incoming-timing information, new root actuator, contact bonus or scripted rescue.
The one fixed request is to stand ready for a pass.
All arms use the same launch, body, surface and mirrored disturbance.
The body controller receives only its own pose and velocity.
Current means the original one-step Recovery.
Compare independently against fixed stance and, as a reference, the frozen step-choice selector.
The first candidate changes only when to take the Recovery step, using support width to avoid moving a viable plant.
Use measured development failures to choose the next single change and record each round before the next trial.
This isolates receiving from running and the match motor.

## Populations and cost

- Use seeds 9851000-9851007 for development, 9851100-9851103 for independent validation and 9851200-9851215 for final testing.
Each seed describes one launch and disturbance, tested on both sides.
Sides check symmetry and are not independent replicates.
Vary pulse strength, onset, which boot receives, pass speed and direction.
Use pure lateral and rearward pressure in development, unfamiliar grip in validation, then include forward diagonals and a subset with a second counterpush in the final set.
No tuning after freezing the development choice.
If it fails validation, use the frozen final set for falsification only.
Quiet straight passes and off-line misses check the mechanism.
Repeat selected trials and compare deterministic output.
- Limit to one CPU job at a time through the phase slot, 600 seconds per command and 400 aggregate CPU seconds for panel runs, checks and benchmarks.
No fitting, paid compute, downloads or compilation.
Measure 50 ms block CPU p50/p95 per player and a separate batch of 22 independent players with diagnostics off.
Target under 1 ms p95 per player per 50 ms block for the control path alone.
Neither 22 independent bodies nor a small control time establishes match performance.

## Endpoints

- Count falls below 0.65 m pelvis height in 5 s after first disturbance.
Recovery time is the first instant after which pelvis height >=0.85 m, 3D pelvis speed <=0.20 m/s and chest tilt <=8 degrees all hold to the end, with at least 0.5 s of continuous stability.
Keep failures censored and count recovered trials separately.
Report both survivor medians and common-recovery differences.
- Slip in mm is the larger sole's accumulated force-weighted tangential contact travel during the first 500 ms from the disturbance, including only sole loads >=20 N.
Report low support time and RMS motor torque separately.
- Score physical first contacts by positive normal impulse, correct anatomical boot and clean release.
Clean means one episode on only the expected foot, up to 60 ms loaded and released before 100 ms, with no further contact through 500 ms.
Readiness is a proxy.
Require a clean touch and 200 ms of continuous low, close, slow ball motion within 500 ms after contact (height <0.12 m, pelvis range <0.85 m and horizontal relative speed <1.6 m/s).
At a subsequent 20 Hz sample in that window, require a plausible next boot within 0.55 m of the ball, the opposite sole supporting >=35% body weight, pelvis >=0.85 m and tilt <=12 degrees.
Count misses, unwanted hits, trapped balls and late falls separately.
No claim of intentional second touches or possession.
- Compare gains and losses on the same starts, never pooling quiet controls into pushed trials.
For development, prefer candidates with no new falls versus Recovery, then most ready trials, most recovered trials, lower median slip and faster recovery, in that order.
If all add falls, freeze the fewest new falls before the other criteria and reject for transfer.
Advance only with zero new falls versus both standing and Recovery, strictly lower median slip and a net readiness gain versus Recovery, at least standing readiness, no quiet regression, numerical validity and the control time budget.
Check validation and final separately.
Even passing only supports a follow-up test in the shared motor.
