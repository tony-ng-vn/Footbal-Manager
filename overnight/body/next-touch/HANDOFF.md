# MuJoCo lab for a second touch after a push

**Keep the controller offline.**
A pushed player could kick the same incoming ball into either requested lane on one of eight validation starts.
Reversing only that push preserved both directions but caused two late falls.
Across 32 fresh final starts, one supported return reached the primary lane and two reached the contrary lane.
No final start passed both requests.
The primary request added nine falls relative to the same body with no swing.
None of the supported returns followed 200 ms of settled reception.

## Inspect the physical evidence

[The main archive](replay.json.gz) has five sets of matched trials and [the reversal](reversal.json.gz) has the same successful validation delivery under the opposite shove.
Both are portable gzip JSON without a renderer.
[The short index](replay.txt) and [reversed index](reversal.txt) are plain text.
[The reader](portable.py) needs only standard Python to inspect saved files with no panels supplied.
The archive contains 27 motor names and limits, recorded joint positions and velocities, free pelvis and ball positions, orientations, linear and angular velocities, sole transforms and loads, loaded travel, the actual commands and actuator torques, the extra request at the same pose, and player and turf impulses.
It retains 20 Hz states, denser samples of free motion and 2 ms contact records around the reception.
Frame time is before that interval, after any shoulder impulse at that time.
A contact stop is exclusive.
Clock labels do not imply the 120 Hz match solver ran.
Sparse rounded samples are for inspection only.
The source re-simulates from the initial state when exact verification is needed.

| Inspect | What changed | What the physics did |
| --- | --- | --- |
| Validation 9851402, index 2 | Same pass and shove with no command, +18 degrees, -18 degrees and cancellation | One right-foot reception led to +13.31 and -8.36 degree returns. Cancellation reduced the extra forward-lane impulse to 0.034 N s. |
| Opposite 9851402, index 0 | Only reverse the applied impulse and shoulder side | Both active returns reached their lanes, then the player fell at 1552 and 1600 ms. The passive player stayed up with 20.06 mm of travel. |
| Final 9851502, index 2 | Contrary request versus passive | The right foot sent the ball to -21.04 degrees. Its left plant accumulated 57.88 mm despite an early maximum of only 8.27 mm. Reject this upright result. |
| Quiet index 3 | 3.6 m/s delivery at 12 degrees | A real step and a swing missed. The ball touched the receiver only once. The separate one-metre wide control triggered no command at all. |
| Final 9851524, index 24 | Primary request after a counterpush | The right boot reached +6.91 degrees, barely inside the lane, with 0.708 N s added along it. The largest full slip was 26.61 mm. |
| Historical 9851102, index 0 | Original Recovery, passive EarlyBrace and the new swing | The old ready player fell at 1612 ms. The active return attempt exited at only 0.735 m/s along x, then fell at 1792 ms. |

On 9851402 the common right-boot episode began at 474 ms from launch and lasted 16 ms.
The same 20 Hz decision authorized each swing at 550 ms and the first altered motor torque was at 552 ms.
The two second contacts began at 716 and 718 ms, after 226 and 228 ms with no player load.
The ball cleared the receiving boot by 52.63 and 51.01 mm at peak separation.
The boot points moved at 1.393 and 1.400 m/s down their requested lanes and the opposite sole carried 869 and 888 N immediately before impact.
The six swing motors did 23.36 and 24.31 J of positive work before contact.
The additional player impulses projected along each request were 0.702 and 0.691 N s relative to the matched passive intervals.
At 100 ms after release, horizontal velocity was (1.735, 0.411) and (1.648, -0.242) m/s.
The corresponding passive velocities were (0.092, 0.181) and (0.097, 0.182) m/s.
The passive boot also contacted the ball again and kept loading it.
A count of second touches alone would misidentify the effect.
The full slip maxima of 27.55 and 26.98 mm compare with 28.18 mm for the passive arm.

In the opposite-push test the original (+6.804, +21.495) N s shoulder impulse in world x and y became (-6.804, -21.495) N s.
The initial body, receiving side, launch and grip stayed fixed.
The active exits were +14.46 and -6.84 degrees, yet the larger sole travels became 143.11 and 76.48 mm.
The reversed passive arm made the first touch and stayed upright.
The striking foot travelled about 18 and 15 cm sideways during its long flight under the reversal, compared with about 2.5 and 2.3 cm in the successful case.
These motions suggest a landing problem.
The test does not isolate the cause of each fall.

## First challenge and controls

[The baseline](baseline.json) exactly reproduced the two earlier controllers on historical 9851102 and its reflection, including four original outcome records, and reproduced all six counts in the earlier body-check receipt.
Recovery passed the readiness proxy 488 ms after contact but fell 1612 ms after the push.
A reversal with the same delivery removed the fall but lost the first contact and increased early slip from 56.95 to 91.65 mm.
EarlyBrace made contact both ways, yet its early slip rose from 23.76 to 90.02 mm.
The longer window reveals 78.04 and 126.23 mm respectively even in those passive arms.
[The six historical regressions](history.json) include both pushes and the prior saved, missed and lost examples.
No requested historical return qualified.
The new primary command added four falls there.

[The passive probe](passive.json) measured uncommanded second episodes 346 and 270 ms after quiet straight deliveries at 4 and 3 m/s.
A rising ball can return to the boot through gravity alone.
In [the frozen quiet controls](r4-quiet.json), the 4 m/s pass yielded supported +15.07 and -16.68 degree returns, with opposite signs on its reflection.
The 3 m/s pass missed the lane test, both angled deliveries defeated the swing, and the completely wide pass did not trigger one.
Quiet and historical fixtures are outside the 32 final starts.

## Successive attempts and freeze

[The registered protocol](PROTOCOL.md) predates new simulation.
[The feedback array](feedback.json) records each measured decision and the input to the next.
All four versions remain reproducible in the source.
The same eight development starts used one pass and perturbation for each pair of requests.
The primary request was +18 degrees and the contrary request -18 degrees, with signs reversed on reflected fixtures.

| Attempt | Single change | New falls, primary and contrary | Powered, primary and contrary | Supported, primary and contrary | Both on one start |
| --- | --- | ---: | ---: | ---: | ---: |
| [1](r1-dev.json) | Add a short lifted drive to already clipped torque | 6 and 6 | 0 and 0 | 0 and 0 | 0 |
| [2](r2-dev.json) | Restore saturated tracking error before combining the drive | 4 and 4 | 3 and 2 | 0 and 0 | 0 |
| [3](r3-dev.json) | Brake the returning airborne ankle using its displacement and speed | 1 and 2 | 3 and 3 | 2 and 0 | 0 |
| [4](r4-dev.json) | Aim the unloaded boot using measured roll | 1 and 2 | 3 and 3 | 2 and 2 | 2 |

The first drive kept a saturated knee accelerating past its goal.
In [the quiet trace](r1-probe.txt) the toe reached 921 mm when the ball was at 187 mm.
The second version tracked the swing but carried the ankle about 159 mm forward by landing.
The third braked the ankle and survived the quiet passes, but both contrary requests on the two best openings still sent the ball almost straight ahead.
The fourth reversed those directions while retaining the measured losses.
[The frozen record](frozen.json) selected version four at 07:51:37 UTC before validation.
It tied the third for fewest added falls and led on supported returns.
Controller, scoring, input hashes and all eight development reports have been checked again.
No tuning followed validation.

## Held-out results

[Validation](validation.json) used eight distinct starts on 0.55 grip.
Both requests gained one lane outcome and lost none at 500 ms, but added two falls and lost three previously stable low-slip results.
The median full travel was 22.64 mm passive, 98.51 mm primary and 91.29 mm contrary.
The median paired increases were 47.64 and 39.30 mm.
This failed the registered advancement rule.
[The final panel](final.json) is diagnostic only.

| Arm on 32 distinct starts | Falls | Intended first touch | Settled windows | Powered | Directed | Supported | Stable under slip limit | Median 500 ms / 5 s travel, mm |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original Recovery | 9 | 24 | 2 | - | - | - | 16 | 16.94 / 44.16 |
| Passive EarlyBrace | 5 | 29 | 4 | - | - | - | 23 | 12.88 / 24.29 |
| Primary | 14 | 29 | 2 | 10 | 1 | 1 | 10 | 13.05 / 94.80 |
| Contrary | 15 | 29 | 1 | 13 | 4 | 2 | 10 | 14.09 / 90.35 |
| Cancel after 50 ms | 6 | 29 | 2 | 0 | 0 | 0 | 19 | 29.91 / 44.09 |

- Relative to passive, primary added nine falls and contrary ten, with zero saved in either direction.
Each gained one low-slip stable result and lost 14.
The common-recovery medians shifted 597 and 386 ms later.
The group medians among survivors were 390 ms passive, 973 ms primary and 936 ms contrary.
- The median paired slip changes in the first half second were -0.098 and -0.002 mm.
Over five seconds they were +33.610 and +36.575 mm.
Primary slip rose on 26 starts, tied on two and fell on four.
Contrary slip rose on 25, tied on two and fell on five.
Seventeen per request crossed the limit after the early window.
Nine primary and ten contrary falls occurred after 1.6 seconds.
- Against original Recovery, primary saved two falls and added seven, contrary saved two and added eight.
Each gained five intended first contacts and lost none.
The full paired slip changes were +16.749 and +15.106 mm.
This comparison also changes the underlying balance policy.
Only the passive EarlyBrace comparison isolates the additional swing.
- Primary gained two settled windows and lost four versus passive.
Contrary gained one and lost four.
All new settled windows preceded a fall.
The lost passive stable receptions were 9851505, 9851519, 9851521 and 9851527.
There was no settled reception followed by a supported powered return.
The actual returns redirected the incoming ball while it was still moving.
- The separate endpoint of a stable ball direction at 500 ms gained two primary and four contrary outcomes with no losses.
This endpoint can credit a rebound.
Only 9851524 passed the primary powered and support tests.
Only 9851500 and 9851508 passed the contrary tests.
All three began with lateral impulses below 9 N s and nearly straight deliveries.
The last eight openings included a counterpush.
[Four reflections](mirrors.json) reproduced the corresponding outcomes on the other side across all 20 arm pairs.
They cover the mild initial impulse group and are excluded from counts of distinct openings.
- Cancellation started the same movement and removed its incremental torque one decision later.
It still produced 25 later contacts on the final starts and added one fall versus passive.
No cancelled result passed the mechanical power checks even when ignoring the cancellation label.
The 30 commands per requested direction produced 27 and 28 measured lift-to-landing steps respectively.
Those steps alone do not establish an effective return.

## Mechanism and controls

This is a stationary 75 kg body with 27 capped joint motors, one freely moving 0.43 kg sphere and one 500 Hz MuJoCo solve.
There is no defender agent, vision, supporting run, step search, ball adjustment, root actuator, target bonus, learned controller, match motor or rendering.
The prior shoulder impulse is applied at the specified shoulder to the chest.
The initial delivery aims at a nominal boot.
After launch the only ball forces are gravity and contact.
The experimenter records the intended side, grip, schedules and outcomes.
The response gets the fixed lane, an isolated current body buffer, the neutral motor targets, previous solved sole loads and prior boot pressure bits.
It learns which boot felt the ball only after actual contact.
The 20 Hz request can initiate one movement after release.
The policy never receives a forecast, raw ball state, score or case.

Changing hidden ball state and future push parameters with identical body and tactile history preserved all four controllers' requests and recovery choices.
A second check used real pre-push solve prefixes.
The [opposite pulse and counterpulse checks](opposite.json) matched all positions, velocities and commands until the changed impulse samples 187 and 318 respectively.
Each paired comparison also checked exact pre-command agreement.
Only the evaluator uses future outcomes.
The timing path repeated two full state and motor hashes without the scorer.
The 500 Hz solver and current touch sensing are idealized.
These checks establish behavior for this lab, not calibrated human movement or match throughput.

The [source guide](file://$EXPERIMENT_CHECKOUT/research/phase1/body/next_touch/README.md) gives the exact measurements.
A successful second strike requires a genuine gap, boot-only contact, release, measured new torque and positive work, moving contact point, changed player impulse, changed ball momentum, outgoing speed and direction, opposite sole load, final stability and no excessive loaded travel.
The 12 degree lane tolerance and 50 mm limit are screening choices.
The controller does not enforce either.
The largest per-step momentum residual across final arms was below 1e-15 N s.
[The independent record audit](audit.json) checked 719 consecutive exported intervals and 51 contact episodes across 17 traces.
The maximum residual after export rounding was below 1.27e-6 N s.

The [previous shift study](file://$EXPERIMENT_CHECKOUT/research/human-motion/receiving-pilot/support/README.md) motivated inspecting load and post-contact slip separately.
[Ficht and Behnke](https://www.ais.uni-bonn.de/papers/Humanoids_Soccer_WS_2024_Ficht.pdf) informed the preparation, drive and return phases.
[Mueller, Laue and Roefer](https://www.b-human.de/downloads/publications/2011/RC-Mueller-etal-11.pdf) motivated a separate balance response and adjustable trajectory.
The [MuJoCo API](https://mujoco.readthedocs.io/en/3.3.7/APIreference/APIfunctions.html#mj-contactforce) and [split-step documentation](https://mujoco.readthedocs.io/en/3.3.7/programming/simulation.html) informed the force transformation and sample timing.
These sources do not validate the lab thresholds.

## Cost and verification

[Timing](timing.json) covers 160 blocks of 50 ms per arm on eight spent development inputs after warm-up.
The separate batch simulates one second for 22 independent players in series, each in its own world with a ball.
It excludes scoring, model creation and graphics.
The short single-machine measurement is not a match benchmark.

| Arm | Controller median / p95 ms | With tactile median / p95 ms | Instrumented total median / p95 ms | Serial 22 CPU / wall s |
| --- | ---: | ---: | ---: | ---: |
| Recovery | 0.287 / 0.325 | 0.287 / 0.325 | 0.724 / 1.295 | 0.361 / 0.362 |
| EarlyBrace | 0.362 / 0.373 | 0.362 / 0.373 | 0.797 / 1.296 | 0.376 / 0.376 |
| Steer | 0.382 / 0.717 | 1.365 / 1.536 | 1.832 / 2.343 | 0.822 / 0.822 |

The motor computation met the p95 target alone.
The required sensor extraction missed it.
[The batch log](cpu.jsonl) records about 181 CPU seconds through packaging, including diagnostics, failed imports and checks.
The largest admitted workload took 13.35 CPU seconds and 13.32 seconds wall.
Launcher startup, slot waiting, ordinary file operations and reading are outside the measured batches.
Work began at 07:36:17 UTC on December 22, 2026.
The completed test and archive checks were in by 08:03:51 UTC.
Only the existing body interpreter and the single shared low-priority slot were used.
The local environment had Python 3.12, NumPy 2.3.5 and MuJoCo 3.3.7.
No installations, GPU, training, persistent jobs or additional agents.

[The self-contained patch](next-touch.patch) applies directly to fa0d8af952a83b95c6d4e3617247448be6d6aa90.
It includes all seven prior body files and nine new files under research/phase1/body/next_touch.
Do not stack it on the first patch.
The seven original file diffs and the first exchange patch remain byte-identical.
The SHA-256 of the new patch is cb9006977117041419e52051cb51efbcad7600b1fe73a73b67cd39061e7a9417.
[The patch check](patch-check.json) records all paths and hashes.
It applied with whitespace checks to a clean archive of the relevant baseline dependencies and every new file matched the checkout.
The original checkout passed 10 new tests, 12 previous receiving tests and three previous footing tests.
The clean archive passed all 22 receiving tests and reproduced the main replay, opposite-push panel and audit byte for byte.
The full final panel was checked against its four saved batches, without repeating all 160 final trajectories.
Earlier test-first missing imports and two local module name collisions were resolved before the clean pass.
Use [the final new tests](tests-fixed.txt), [historical tests](previous-tests.txt), [footing checks](footing-tests.txt) and [clean copy tests](clean-tests.txt).
The full game and training suites were outside scope.

The isolated checkout is $EXPERIMENT_CHECKOUT on t3/phase-1-physical-balance-and-recovery.
HEAD remains the baseline.
The read-only coordination check for body and physics was 38e33b92d94c68ce96c3c90715a6892daf056bcf.
No body orders were open and all 17 applicable physics reports were done.
No commits, branch changes, remote writes, publications or match edits.
The existing unrelated work is untouched.

## Read or reproduce

From the checkout root, the two inspection commands below require no new simulation.
The wrapper selects the installed interpreter and existing limiter.
Its cumulative guard covers this local cycle.
Do not reset the log or treat spent inputs as new evidence.

```bash
out=$PHASE1/body/next-touch
lab=research/phase1/body/next_touch
run_lab() {
  bash "$out/run.sh" "$@"
}
run_lab "$out/portable.py" "$out/replay.json.gz"
run_lab "$out/portable.py" "$out/reversal.json.gz"
run_lab "$lab/audit_records.py" "$out"
```

For a separately budgeted repeat use a fresh output directory and the complete command sequence in the patched source guide.
The older receipt recount can be repeated with run_lab and [baseline.py](baseline.py) when the previous exchange files are present.
The validation and final starts and all development examples here are now spent.

## Next decision

Retain the match engine unchanged.
On new starts, test one change to the request decision.
Use the recent load and motion of the opposite sole to decide whether to authorize the prepared swing.
Compare with always requesting it and staying passive on the same deliveries.
Keep the missed chances, cancellations, both push directions, settled controls, five-second falls and loaded travel.
The current player can redirect a pass but still needs a dependable way to land before a follow-up in the match is credible.
