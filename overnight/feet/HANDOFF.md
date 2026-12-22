# Feet project 11 - stopped early for Mac stability

This is a headless lab demonstration only.
Do not integrate into gameplay.
The coordinator requested an immediate halt after round 5.
No owned computation remained active.
No commits or publication.

Worktree is $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Coordination was checked read-only at 38e33b92d94c68ce96c3c90715a6892daf056bcf with no open feet orders.
The local feet.patch covers research/phase1/feet/{baseline.mjs,feet.mjs,feet.test.mjs,measure.mjs,run.mjs} and one pure firstBootCrossing extraction in src/body/controller.ts.
The match motor, match contacts and defaults are untouched.
The temporary dependency symlink was removed.
Patch application and final source regression tests are unverified.

## Findings

The stock moving request at 2.8 m/s waited 433 ms and struck at 993 ms while stationary.
The stationary reference hit at 548 ms.
The moving trial uses 20 Hz straight-line requests, the actual match motor for root motion, Body Lab gait, both baked boots, the mirrored Kick track, swept 3D toe and heel landmarks and standard advance and impact.
The ball never enters the motion controller.
The baseline stride uses the same physical path without a swing overlay.
In round 5 the plant variant predicts opposite support from local cadence at launch.
It launched 24 of 30, qualified 8 versus 0 ordinary strides, gained 8 and lost 0, including both reference sides.
There were 6 clean misses, 6 unsupported first touches, 8 off-time arrivals, 4 wrong landmarks and 2 rapid repeats, with overlapping failure labels.
Both reference toes hit 562.745 ms after launch at 2.838 m/s root speed.
The right toe velocity was (9.498, -0.420, 2.424) m/s and the mirrored left toe reversed lateral velocity.
The gap was -0.009 mm, anchor duration 258 ms, 50 ms marker excursions 2.012 and 2.112 mm and local toe trajectory RMS errors 3.376 and 3.430 mm.
The runner covered another 1.404 m in half a second.
The wide misses cleared by 823 mm.
Peak toe speed was 11.883 m/s and the largest velocity change was 2.774 m/s per step, matching stride for the latter.
Peak braking still reached 206.72 m/s^2.
Geometric support does not prove balance, load, recoil, joint feasibility or real ball control.
The one-step impact uses the Body Lab convention, not the match referee or simultaneous-contact path.

PLAN.md contains the original gates and reserved starts.
feedback.json records baseline and five completed development rounds.
round1.json through round5.json preserve the paired rows.
The full overlay lost support, the one-leg overlay had abrupt returns and instantaneous clearance gating reached 16.739 m/s.
inspect.txt contains short 120 Hz subsamples from stride and leg development on the reference start.
The failing stock wait and successful moving first hits are recorded in baseline.json and round5.json.
Separate final success and failure movement traces were not exported before the halt.
kinematics.txt is the last completed diagnostic.
compute.jsonl records measured commands including the intentional initial failing test, about 3.64 CPU seconds in total, under 12 minutes elapsed.
No round 6, candidate freeze, independent holdout, repeatability run of the selected controller, full build or gameplay check was performed.
The acceptance decision remains open.

## Reproduction when cleared to compute

Use the repository root, Node 24 or later and the existing project dependencies.
The following are records of prior commands, not running jobs.

    node --single-threaded research/phase1/feet/baseline.mjs
    node --single-threaded --test --test-concurrency=1 research/phase1/feet/feet.test.mjs tests/body.test.ts
    node --single-threaded research/phase1/feet/run.mjs plant

Use whole, leg, window or clearance in place of plant for the earlier arms.
The original sweep and body checks passed 20/20 after extraction and before the later experimental arms.
The pre/post stock World hashes agree for 12960 steps and 60 contacts using parity.mjs.
Round 5 itself ran successfully, but its new behavior has no completed regression suite.
The earlier files predate additive diagnostic fields.
Once cleared, export play(input, 'plant').frames and hits for both reference and wide, check recovery braking and freeze before fresh mirrored cases.
Only after validation, test an opt-in pair of achieved per-runner boot paths after motor motion and before stepBall in the shared engine, preserving recoil, simultaneous groups, referee ordering and no additional swing scalar.
