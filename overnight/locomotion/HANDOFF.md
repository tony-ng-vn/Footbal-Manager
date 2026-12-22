# Team 2. Turning under the same requests

**Keep the damped turn available for experiments. Leave the default unchanged.**
The receiver still touched the pass under pressure in the same physical step.
Body rotation became much smoother, but the runner still reversed when his target changed.
One late pressured first touch was lost on the faster independent roll test.
There is no evidence here for promoting this as a general fix for run direction, passing or possession.

## Delivery

- The isolated worktree is $EXPERIMENT_CHECKOUT.
- Branch t3/phase-1-running-braking-and-turning remains at fa0d8af952a83b95c6d4e3617247448be6d6aa90 with uncommitted experimental edits.
  Nothing was pushed or posted.
  I checked the remote coordination branch read-only at 38e33b92d94c68ce96c3c90715a6892daf056bcf.
  All 17 physics orders were already done, with no open order for this role.
- [Full patch](locomotion.patch) includes src/small-match/movement.ts and research/phase1/locomotion/ only.
  [Motor-only patch](motor-only.patch) is an alternative for an integration sandbox.
  Apply one patch, never both.
  The full patch has SHA-256 8abce11d7788a650d5e5ec663d493c8319d74c9296ac6810ed9b54eb258b2e6d.
- [Offline demo](demo.html) shows two 11v11 clips and six controlled courses with Previous, Next, Cue, Play and a step slider.
  [Recorded pressure and touch details](passage.json) include the first contact by any player after the switch and the first changed live request for the subject.
- [Pre-run protocol and correction](protocol.md), [baseline and four measured rounds](feedback.json), [freeze record](freeze.json) and [results](results.json) provide inputs, selection, checksums, individual passages, routes and every paired touch.
  Use the corrected drill checksum under apparatusCorrection when verifying the final patch.
- Work began at 05:14 UTC on 22 December 2026.
  Selection was frozen at 05:25 UTC.
  Cross-version results were available at 05:35 UTC.
  The runs used one CPU per job through the shared two-slot limiter, with a 600 s cap per job.
  Each study passage was 15 simulated seconds.
  The 224-test run took 8.90 s on this shared machine.
  These timings are not a throughput benchmark.

## What the player actually did

In 83167 the stock away-6 was supporting at tick 84.
Away-11 passed at 4.712853 s.
I switched the motor after release at tick 95, preserving body position, velocity, gait, previous yaw rate, ball and contact state.
The 20 Hz recorded requests stayed identical across the two runs.
At tick 121 the receiver saw the ball and had a 0.25 s old sighting of home-10.
The actual distance to that opponent had fallen from 4.774 m to 2.153 m in half a second.
The true distance is a diagnostic only.

| Motor and decisions | First contact | Fraction of tick 121, substep 0 | RMS change in receiver yaw rate |
| --- | ---: | ---: | ---: |
| Stock | 6.051450896 s | 0.174107 | 2.106216 rad/s |
| Damped, recorded requests | 6.051534020 s | 0.184082 | 0.433810 rad/s |
| Damped, live decisions | 6.051525890 s | 0.183107 | 0.434410 rad/s |

All three first contacts were by away-6.
The fixed-request touch was 0.083 ms later.
The live request already differed at tick 96.
The separate live check used the real private squad brains and no sideline changes.
The stock run exactly matched the original match over this clip.
This is contact evidence only.
A touch alone does not prove control.

At 9-11 s, home-2 in 83167 still moved back across the lane.
Between ticks 184 and 192 the support target changed from (-8.145, 20.725) to (-14.870, 17.355) m.
The isolated stock replay reproduced all 220 sampled positions from kickoff to 11 s.
His two one-second displacement vectors differed by 171.455 degrees, with speed bottoming at 0.247 m/s at tick 198.
On a full recorded tape with damping from kickoff these became 171.556 degrees and 0.251 m/s at tick 199.
The viewer also offers a local switch at tick 180.
The two start points are distinct.
Neither test changes the requested target.

## Why change the motor

The original motor can exhaust a small facing request during the first physics step of a decision and then stop turning.
A failing test with steady 0.05 rad increments measured a 6 rad/s jump in 8.33 ms.
A reversal between opposite saturated requests reached 12 rad/s in match tapes.
The new control limits the change to 1 rad/s per step and damps the remaining error using the achieved angular velocity stored in Legs.
The 50 ms spin-up scale is an engineering hypothesis.
It has not been fitted to human body rotation.
The existing 6 m/s, 9 m/s^2 and 6 rad/s limits and 0.25 s approach horizon remain shared.
The existing movement law already uses achieved orientation to set forward pace and check swing alignment.
There is no extra cut penalty.
No intention policy, model, reach estimator, perception code, collision or ball solver was changed.

The primary comparison uses each player's consecutive body yaw rates at 120 Hz.
Take their RMS change per passage and then average the fractional reduction across paired passages.
The following figures use fixed stock commands from the actual match.
Later decisions on the tape may become unrealistic after the ball path diverges.

| Group | Passages | Paired step differences | Stock and trial RMS, rad/s | Mean reduction | Jumps above 3 rad/s, stock and trial |
| --- | ---: | ---: | --- | ---: | --- |
| Development | 6 | 237468 | 1.884953 / 0.263047 | 86.05% | 29463 / 0 |
| Reversed validation | 4 | 158312 | 1.838853 / 0.260168 | 85.85% | 18586 / 0 |
| Fresh confirmation | 4 | 158312 | 1.805881 / 0.250020 | 86.16% | 17992 / 0 |

The four fresh starts used 9857200-9857203 with the combination of swapped plans and reversed ends.
The two other groups used 83167, 2201 and 9857000-9857003 for selection, then 9857100-9857103 for validation.
These are correlated samples in short passages.
Keep the groups closed to new tuning.

On confirmation, raw motor boot velocity-change RMS fell from 0.725710 to 0.119625 m/s before ankle response.
Mean end-of-decision facing error rose from 0.003869 to 0.015600 rad.
Free travel-direction rate-change RMS rose from 0.561635 to 0.568748 rad/s at speeds of at least 1.5 m/s.
Including possible collisions it rose from 1.069741 to 1.101407 rad/s.
Free steps with a scalar acceleration change above 4.5 m/s^2 fell from 12357/153101 to 11416/153152.
The largest free speed increment remained 0.075 m/s.
Some larger changes are real collision impulses.
Counts of velocity increments beyond the planted acceleration budget fell from 365 to 344.
Free diagnostics conservatively exclude any possible body or upright collision.

### Controlled movement

Each cell shows stock followed by damped on the nominal courses.
The 45, 90 and 180 degree requests come after 57 straight decisions, when the runner is at 6 m/s.
The gate is 5 m along the outgoing direction, shortened to 3.25 m for the receiving approach.
Arrival means entry within 0.55 m of the destination, independently of the gate.
Braking distance is the path of the first slowing episode until speed increases again.
A low speed can occur before arrival or at the start of a run.

| Course | Minimum to gate, m/s | Gate, s | Lateral miss, m | Braking path, m | Arrival, s |
| --- | --- | --- | --- | --- | --- |
| 8 m straight | 0 / 0 | 1.183 / 1.183 | 0 / 0 | 2.469 / 2.469 | 1.700 / 1.700 |
| 45 degrees | 5.432 / 5.422 | 0.950 / 0.950 | 1.094 / 1.093 | 2.245 / 2.240 | 2.150 / 2.150 |
| 90 degrees | 3.797 / 3.774 | 1.492 / 1.500 | 2.301 / 2.288 | 2.859 / 2.845 | 2.750 / 2.758 |
| 180 degrees | 0 / 0 | 2.308 / 2.308 | 0 / 0 | 2.341 / 2.341 | 3.483 / 3.483 |
| Approach to receive | 2.614 / 2.602 | 0.800 / 0.800 | 0.043 / 0.044 | 1.643 / 2.417 | 0.800 / 0.800 |
| Emergency recovery | 1.376 / 1.365 | 2.133 / 2.133 | 0.816 / 0.799 | 2.377 / 2.373 | 2.825 / 2.825 |

The straight negative control matched step for step.
The receiving approach began slowing at 0.350 s with damping versus 0.508 s with stock, without earlier arrival.
The 90 degree exit is still wide.
The shared arrival estimate of 2.242 s is optimistic for that turn in both versions.
The nominal six-route mean lateness grew from 0.26005 to 0.26144 s.
The six perturbed routes had the same mean lateness of 0.25116 s in both.
Maximum delay across arrival, gate and settling in any group was one physical step.
Facing took longer, by 33.3 ms for the nominal 90 degree turn.

### Limits and rejected alternatives

1. Proportional closing reduced yaw-rate change RMS by 73.74 percent but retained a 12 rad/s peak jump.
2. Limiting the rate change reduced RMS by 83.54 percent and capped the jump at 1 rad/s.
   The 90 degree turn took 0.317 s to face within 0.05 rad, up from 0.258 s stock.
   One first touch was gained and one lost.
3. Discrete stopping improved orientation accuracy but raised RMS to 0.609494 rad/s from 0.310435 in round 2.
4. The damped response gave the lowest eligible RMS.
   It met the predeclared engineering screen but still came with a contact cost.

For 24 dry rolling-ball tests per group, first touches were 14/24 stock and 13/24 damped on development and its mirror.
The mirrored loss is the same situation.
Fresh 5.3 m/s rolls gave 15/24 and 14/24 respectively.
Neither group gained a touch and each lost one under pressure.
On the faster central delivery, the turn request came at 1.200 s.
Stock touched at 1.271568 s and the damped trial had no contact within the 1.5 s window.
The early central unopposed control survived.
No claim about general reception success follows from these few trials.

The first validation attempt exposed an error in the apparatus.
A rotated stock runner hit an upright on the default small pitch.
I supplied the regulation pitch for all free-motion controls and verified byte-identical development output.
No law, parameter, command, evaluation threshold or seed changed.
I reran validation and then used the untouched confirmation group.

[Measured changes of direction in 23 soccer players](https://www.frontiersin.org/journals/sports-and-active-living/articles/10.3389/fspor.2020.594567/full#T1) support increasing braking demands with sharper planned cuts.
The study's planted contact times and planned approaches cannot calibrate an unexpected change of target or human yaw acceleration.
[Match acceleration profiles](https://www.mdpi.com/2076-3417/12/24/12987) also distinguish attainable propulsion at different speeds.
A separate proposal would fit a forward force curve, use its integral in the same arrival estimator, and retest short runs and interceptions.
I did not change top speed, athlete profiles, fatigue, force limits or reach in this experiment.

## Reproduction and integration

Run in the named worktree.
These are the batch-limited commands.
The TypeScript checks used existing matching dependencies read-only.
The study, demo and focused motor tests run with Node alone.

```sh
lab=research/phase1/locomotion
exchange=$PHASE1
run_locomotion_check() {
  "$HOME/.local/bin/agent-process" run --name phase1-locomotion --ttl 600 -- python3 "$exchange/slot.py" "$@"
}
mkdir -p artifacts/phase1
run_locomotion_check node --test --test-concurrency=1 "$lab/turn.test.ts" tests/small-movement.test.ts
run_locomotion_check node "$lab/demo.ts" artifacts/phase1/turns.html
run_locomotion_check node "$lab/study.ts" proportional development
run_locomotion_check node "$lab/study.ts" limited development
run_locomotion_check node "$lab/study.ts" stopping development
run_locomotion_check node "$lab/study.ts" damped development
run_locomotion_check node "$lab/study.ts" damped validation
run_locomotion_check node "$lab/study.ts" damped confirmation
```

In a checkout with the existing project dependencies, these were the broader checks.

```sh
run_locomotion_check node node_modules/typescript/bin/tsc --noEmit
run_locomotion_check node node_modules/typescript/bin/tsc --noEmit --strict --allowImportingTsExtensions --target ES2023 --module ESNext --moduleResolution Bundler --erasableSyntaxOnly --skipLibCheck --types node "$lab"/*.ts
run_locomotion_check node --test --test-concurrency=1 tests/*.test.ts "$lab"/*.test.ts
```

The full Node 26.15.0 run passed 224/224 including four new tests.
Both patches passed git apply --check --whitespace=error-all in a clean source export.
The full patch was applied there and checked against my working source.
Node 24.13.0 passed 40/40 focused tests in that export.
With stock selected, the full sample hashes of 14 recorded fixtures, 301 samples each, exactly matched the unmodified pinned source.
The three damped results, demo HTML and clip JSON were byte-identical between the two Node versions.
I checked playback, stepping, seeking and switching all eight scenes, including 320 and 390 pixel layouts.
No 90-minute games, visual player rig, observer preference study or deployment were attempted.

```ts
import { dampedTurn, motor } from './src/small-match/movement.ts'

const trial = () => motor(new Map(), dampedTurn)
```

Supply the factory at the existing Motor boundary.
Use a fresh map per half, and clone Legs with the rest of the state for a mid-turn checkpoint.
Keep the applied facing request untouched so swing preparation sees actual alignment.
For integration, repeat the post-release branch at tick 95 and the late central loss against the contact owner's candidate.
Compare stock and damping with and without the new contact mechanism on the same commands, then separately with live decisions.
Inspect the first changed physical interval, impulse, sighting, strike alignment and any gained or lost receptions before considering a default change.
