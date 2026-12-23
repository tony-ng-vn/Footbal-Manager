# Team 1 body handoff

**Keep the prototype offline.**
The selected response saved four falls and made six more intended first contacts in 32 held-out signed starts against the current one-step controller.
It gained six ready outcomes and lost two, yet lost both ready outcomes on independent validation.
The predeclared advancement rule failed.
Open [the paired replay](replay.html) to inspect a saved reception, a lost release, a missed ball after recovery, a counterpush and a late fall.

## Scope and ownership

- The isolated worktree is `$EXPERIMENT_CHECKOUT`.
Its branch is `t3/phase-1-physical-balance-and-recovery` and HEAD remains `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
No commits, posts, pushes, branch changes, PRs, installs, training or gameplay edits.
Existing unrelated files were left alone.
- [body.patch](body.patch) creates only the seven files under `research/phase1/body/`.
They are README.md, receiving.py, responses.py, panel.py, replay.py, bench.py and test_receiving.py.
The patch excludes generated data, machine paths and the exchange-only viewer.
SHA-256 is `d2bd1fef712bf9b896eef90c3ec14093d184173aec46d9702181ffb40e16658e`.
- The read-only coordination head was `38e33b92d94c68ce96c3c90715a6892daf056bcf`.
There were no body orders and all 17 relevant physics orders had a done report.
No unanswered order IDs.
- Work began at 05:14 UTC on 2026-12-22.
The development selection was frozen at 05:27:16 UTC.
The scored panels, consolidated development replay and two full final repeats used 122.519 CPU seconds, excluding timing, small diagnostics and tests.
Runs used one low-priority CPU at a time through the shared limiter.
The existing Python 3.12.13, NumPy 2.3.5 and MuJoCo 3.3.7 were read from the installed body environment on an Apple M4 Pro.

## What was actually tested

This is a stationary receiving segment with a physical ball and simulated pressure.
A free 75 kg body and 0.43 kg sphere share one solver using the receiving pilot's model.
The initial pure roll is aimed at the nominal toe of the designated boot.
After launch there is no ball correction.
The prior push pilot supplies the impulse at the shoulder, including an opposite impulse after 200 ms on the repeated-pressure starts.
The initial stance is symmetric and the opposite-side run mirrors the shoulder, impulse, designated boot and pass.
Each arm sees identical starts, grip, motor limits and external impulses.
All pre-pressure state and control hashes agree.

The original standing PD controller, original Recovery and frozen Choice run as separate physical controls.
The new response combines a longer projection for step timing with a bounded ankle-roll countertorque during stance.
It observes only the receiver's current pose, velocity and elapsed time.
It neither reads the ball state nor receives the target boot, schedule, disturbance vector, ground coefficient or seed.
Its scratch kinematic data never advances a second world.
Actual free-body motion, slip and ball contacts result from the joint torques and MuJoCo contacts.

The native body solver and proprioception run at 500 Hz.
The experiment has one fixed standing request, no supporting run, human vision, defender agent, active kick, interception or match motor.
20 Hz samples and the containing 120 Hz substep and fraction are clock labels for inspection.
They do not simulate the six match substeps.
None of the historical match anchors is represented as a simulated MuJoCo episode.
The existing match uses a different effective boot and contact path.
No claim of integrated football or real player calibration follows.

## Method and feedback

[PROTOCOL.md](PROTOCOL.md) was recorded before the first panel.
[feedback.json](feedback.json) records the baseline, six measured attempts, controls, validation, final comparison and verification.
The [frozen record](frozen.json) includes source hashes and the selection keys.
The predeclared priority was avoiding new falls versus Recovery, then more ready starts, more recovered starts, lower median slip and earlier recovery.
The 16 development starts used eight distinct launches and both signs.
All counts below include both signs.

| Development arm | Falls | New falls vs Recovery | Intended | Clean | Ready | Median slip mm | Median recovery ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Standing | 8 | 4 | 16 | 2 | 0 | 1.574 | 1350 |
| Recovery | 6 | 0 | 10 | 4 | 0 | 29.175 | 502 |
| Choice | 4 | 0 | 10 | 2 | 0 | 29.175 | 694 |
| 1. Wait for outside edge | 4 | 2 | 16 | 6 | 2 | 31.472 | 1158 |
| 2. Project through 370 ms of reach | 2 | 0 | 12 | 0 | 0 | 29.970 | 594 |
| 3. Warn on speed alone | 4 | 2 | 14 | 4 | 2 | 22.120 | 1158 |
| 4. Use transformed sole bottoms | 4 | 2 | 14 | 4 | 2 | 22.120 | 1158 |
| 5. Brace at the original edge | 4 | 2 | 14 | 2 | 0 | 30.996 | 450 |
| 6. Brace with the earlier warning | 2 | 0 | 12 | 0 | 0 | 22.424 | 512 |

Standing fell on four signed starts where Recovery stayed up and avoided two Recovery falls.
The paired counts in baseline.json give the reference direction.
The outer edge restored missing contacts but added two low-grip falls.
The longer projection recovered those cases at the cost of clean releases.
The speed warning kept a useful contact but lost the same low-grip pair.
Measuring actual bottom corners changed the inferred half span by 1.028 mm at 46 ms in 9851003 without changing any commands.
The bounded ankle moment shortened settling on some modest pushes while losing the ready pair.
Only rounds 2 and 6 avoided additional falls against Recovery.
Round 6 won the slip tie-break.
[development.json](development.json) reproduces all 432 previously recorded arm-runs across baseline and rounds, including hashes, and adds the actual step request times.

## Results on untouched inputs

The four [quiet starts](controls.json) include two straight passes and two misses one metre wide.
All four arms were identical on each, with no step request or fall.
The straight contacts had two separate episodes and failed the clean-touch rule.

| Validation, 4 openings mirrored | Falls | Intended | Clean | Ready | Recovered | Median recovery ms | Median slip mm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Stand | 4 | 8 | 2 | 0 | 4 | 961 | 1.831 |
| Recovery | 6 | 8 | 4 | 2 | 2 | 176 | 45.057 |
| Choice | 4 | 8 | 4 | 2 | 4 | 961 | 30.444 |
| Early brace | 2 | 8 | 4 | 0 | 6 | 752 | 17.209 |

[Validation](validation.json) used fresh rearward diagonals at 0.55 grip.
The candidate lost two ready outcomes and gained none versus Recovery.
The two lost outcomes came from one mirrored opening where the current controller met the proxy 488 ms after first contact and fell 1612 ms after the push.
Keep the survival and readiness results separate.
No tuning followed this failure.
The preplanned [final panel](final.json) was used for falsification only.

| Final, 16 openings mirrored | Falls | Intended | Clean | Ready | Recovered | Median recovery ms | Median slip mm | Low support mean ms | RMS torque mean N m |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Stand | 14 | 32 | 6 | 0 | 18 | 1202 | 2.026 | 0 | 17.484 |
| Recovery | 8 | 20 | 6 | 2 | 24 | 494 | 61.722 | 30.5 | 30.925 |
| Choice | 6 | 20 | 6 | 2 | 26 | 516 | 61.722 | 30.5 | 29.891 |
| Early brace | 4 | 26 | 10 | 6 | 28 | 904 | 24.198 | 20.25 | 25.337 |

- Relative to standing, the prototype saved ten falls, added none, made six fewer intended contacts and gained six ready starts.
Its paired median slip increase was 8.733 mm.
- Relative to Recovery, it saved four falls with none added, gained six and lost two ready starts, made six more intended contacts and cut step requests from 24 to 16.
Two shin-first impacts and four misses remain.
Compared with Choice it saved two falls and had the same readiness gains and losses as against Recovery.
- The lower group median hides eight starts with lower slip, four equal and 20 higher.
The median paired change was +0.369 mm, while mean slip fell from 68.308 to 58.648 mm.
Starts over 50 mm dropped from 18 to 12, but the worst slip grew from 193.141 to 225.890 mm.
Median recovery among survivors rose from 494 to 904 ms.
The median paired difference on 24 joint recoveries was -1 ms.
Comparing different survivor populations can mislead.
- The four saved falls all came from rearward diagonals.
On the eight forward diagonal starts both arms had two falls and two ready outcomes, but the ready opening flipped.
With the counterpush both had zero falls and readiness rose from zero to two signed starts.
This is a small deterministic set with correlated mirrors.
Every seed in 9851000-9851007, 9851100-9851103 and 9851200-9851215 has now been inspected.

## Scoring and audit

The [local research note](file://$EXPERIMENT_CHECKOUT/research/phase1/body/README.md) defines the exact thresholds.
Slip is the greater of two force-weighted sole travel integrals while that sole supports at least 20 N, over 500 ms from the first push.
A fall means pelvis height below 0.65 m within 5 s.
Recovery requires the last stable interval to last at least 500 ms.
Failed trials have a null recovery time.
Readiness requires a real loaded intended-boot episode with a clean release, 200 ms of close, low, slow ball motion and support opposite a boot within 0.55 m by 500 ms after contact.
It is a proxy for a next touch.
There is no scored second strike.
Replay frames carry a player ID and copy joint and ball positions.
Impact timing is the first positive normal force sample at 2 ms resolution, with its containing zero-based match tick, substep and fraction.

The earlier audit was checked by recounting the stored search rows.
Of 96 paired pushed starts the offline search rescued 27 falls but just 10 rescues showed trailing-foot flight.
The search cost was a median 597.181 ms among selected responses.
That earlier study uses a different task and its time is not a speedup denominator here.
The tested controller and receiving adapter reproduced the original torque and unpressured pass controls.
All 12 new tests and three prior footing tests passed.
The complete final JSON repeated byte for byte in this worktree and after applying the patch to a clean archive of the baseline research dependencies.
The patched copy also passed all 12 new tests.
The final SHA-256 is `7b8df7b3f5e9b57142eac4a6ef1ed2d26332cef52fe775b1410c04c6962a1e9c`.
The five replay pairs matched their scored outcomes, and all five viewer modes, scrub positions, previous, next, push and play controls were checked.
The full game build, match and large training suites were outside scope.

## Runtime

[Timing](timing.json) uses 320 blocks per arm of 50 ms simulated time, one CPU, and three uninstrumented batches of 22 independent one-second worlds after warm-up.
Per-player control includes the private kinematic copy.
The 22 worlds each have their own ball and exclude measurement, decisions, interactions among players and graphics.

| Arm | Control median / p95 ms | Control and solver median / p95 ms | 22 bodies CPU / wall s |
| --- | ---: | ---: | ---: |
| Stand | 0.215 / 0.261 | 0.649 / 0.923 | 0.28692 / 0.28784 |
| Recovery | 0.318 / 0.379 | 0.8145 / 1.506 | 0.39395 / 0.39464 |
| Choice | 0.3185 / 0.354 | 0.790 / 1.577 | 0.39125 / 0.39170 |
| Early brace | 0.3725 / 0.459 | 0.860 / 1.510 | 0.39524 / 0.39602 |

The prototype passed the 1 ms p95 control target on this machine.
This does not establish match throughput.

## Reproduce locally

Use the worktree root and the already installed body interpreter.
The wrapper below matches the required shared CPU limiter.
Commands replay spent data only.

```bash
exchange=$PHASE1
out="$exchange/body"
py=$REPO/research/.venv/bin/python
lab=research/phase1/body
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1 BLIS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 NUMEXPR_NUM_THREADS=1 PYTHONDONTWRITEBYTECODE=1
run_body_lab() {
  ~/.local/bin/agent-process run --name phase1-body --ttl 600 -- python3 "$exchange/slot.py" "$py" -B "$@"
}
run_body_lab -m unittest discover -s "$lab" -v
run_body_lab -m unittest discover -s research/body/transfer -v
run_body_lab "$lab/panel.py" dev stand recovery choice edge horizon speed sole brace early_brace | cmp - "$out/development.json"
for group in controls validation final; do
  run_body_lab "$lab/panel.py" "$group" stand recovery choice early_brace | cmp - "$out/$group.json"
done
run_body_lab "$lab/bench.py"
run_body_lab "$lab/replay.py" "$out/final.json" 9851209 9851210 9851206 9851214 > "$out/final-replay.json"
run_body_lab "$lab/replay.py" "$out/validation.json" 9851102 > "$out/validation-replay.json"
python3 -B "$out/build_view.py"
```

The initial baseline and round files precede extra step-request telemetry.
Compare against development.json for exact reproduction of the current instrumentation.
The viewer uses the compact pose arrays in the replay output, rounded to millimetres, with a fixed oblique projection.
Only the HTML file is needed for playback.

## Next decision

Retain the current gameplay motor.
Use 9851209 as the preserved-contact example and 9851210 as the lost release when checking any future adapter.
On 9851206, saving the fall still left the ball untouched.
On 9851214, gaining readiness increased slip from 96.057 to 148.894 mm.
These four examples are regression cases, never new validation.

For a transfer check, take one receiving request from private 20 Hz perception and give the same requested follow-up to both movement implementations.
Use the same independent ball and a closing opponent with matched initial paths, reverse the player sides, and vary shoulder timing on fresh openings.
Record achieved plant, boot path and the contact solver's actual second touch before interception at 120 Hz.
Do not add a readiness bonus, a new contact impulse or an accuracy penalty.
Require separate reporting of falls, paired slip, valid contacts, repeated contacts, cost and late failures before promotion.
