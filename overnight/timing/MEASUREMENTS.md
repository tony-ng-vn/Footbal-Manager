# Denominators, failures and motion

The unit in these tables is one anatomical side of a draw unless a row explicitly says pairs.
Each draw has two sides.
Mirror mates are dependent.
All counts come from [frozen row summaries](frozen/), with one row per arm in [all-exits.csv](all-exits.csv).
The [diagnostic counts](diagnostics.json) include the overlap, rejoin and threshold checks.

## Crediting a strike

The [original protocol](../feet/PLAN.md) requires the first impact to be the requested toe within eight 120 Hz steps of 0.55 s after the request with the opposite anchor held across impact.
Root and incident ball speeds must be at least 1 and 0.5 m/s.
Forward boot and outgoing ball speeds must each reach 3 m/s with forward exit strictly above absolute lateral exit.
Require closing above zero, absolute gap under 2 mm, no repeat within 100 ms and at least 0.5 m progress without stopping during the following half second.

The driven subtotal requires an admitted swing actually moving the intended foot at that first contact.
The audit also requires that the achieved credited toe segment differs from the paired ordinary stride.
Credit further requires one material point of the opposing skinned boot within 3 mm of ground with planar span no greater than 5 mm at k and k+1.
Sustained credit adds the pilot's same-point check from k-3 through k+4, a 58.3 ms interval.
The longer screen is diagnostic.
A failed activation is any go without immediate credit, including a motor refusal.
The primary unsupported count covers a launched first hit that fails either the opposite anchor or the impact material check.
An anchor, an impulse or an ordinary unrequested deflection is insufficient.

| Group | Arm | Go | Decline | Refused | Executed | Raw transfer | Driven | Credit | Sustained | Failed go |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Controls | Stride | 0 | 60 | 0 | 0 | 2 | 0 | 0 | 0 | 0 |
| Controls | Fixed | 60 | 0 | 2 | 58 | 26 | 26 | 26 | 4 | 34 |
| Controls | Chosen | 30 | 30 | 0 | 30 | 20 | 20 | 20 | 6 | 10 |
| Validation | Stride | 0 | 64 | 0 | 0 | 8 | 0 | 0 | 0 | 0 |
| Validation | Fixed | 64 | 0 | 0 | 64 | 54 | 54 | 44 | 18 | 20 |
| Validation | Chosen | 64 | 0 | 0 | 64 | 60 | 60 | 46 | 20 | 18 |
| Final | Stride | 0 | 128 | 0 | 0 | 7 | 0 | 0 | 0 | 0 |
| Final | Fixed | 128 | 0 | 6 | 122 | 104 | 104 | 88 | 44 | 40 |
| Final | Chosen | 122 | 6 | 0 | 122 | 112 | 112 | 100 | 29 | 22 |
| Broader | Stride | 0 | 192 | 0 | 0 | 6 | 0 | 0 | 0 | 0 |
| Broader | Fixed | 192 | 0 | 90 | 102 | 22 | 22 | 14 | 6 | 178 |
| Broader | Chosen | 88 | 104 | 0 | 88 | 72 | 70 | 52 | 29 | 36 |

Stride's declines are forced no-swing controls.
Raw stride transfers use the same nominal tick 4 in offline measurement.
The same timestamp is used on unrequested chosen paths for the raw diagnostic only.
Two broader chosen raw transfers occurred with no swing and receive no credit.
The paired comparison with raw stride gives it every mechanically qualifying deflection.

| Group | Chosen gains / losses vs fixed | Net | Chosen gains / losses vs raw stride | Net | Chosen vs fixed in mirrored pairs | Paired gains / losses |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Controls | 2 / 8 | -6 | 18 / 0 | +18 | 10 vs 13 of 30 | 1 / 4 |
| Validation | 2 / 0 | +2 | 40 / 2 | +38 | 23 vs 22 of 32 | 1 / 0 |
| Final | 14 / 2 | +12 | 93 / 0 | +93 | 50 vs 44 of 64 | 7 / 1 |
| Broader | 38 / 0 | +38 | 50 / 4 | +46 | 26 vs 7 of 96 | 19 / 0 |

Final and broader credit split evenly at 50 and 26 on each leg.
The stricter mirrored improvements are 9.375 and 19.792 percentage points.
The net driven changes before the material test were +8/-0 on final and +48/-0 on broader.
Final gains came from eight fixed material failures, four fixed refusals and two other failed transfers.
Of 38 broader gains, 32 were fixed refusals, four were material failures and two were launched misses.
This is evidence for finding an available stride and meeting point together.
It does not isolate a gain over every possible gait-only strategy.

## All decision exits

The policy waits for a second sight, estimates the current pass and checks the available gait window.
A recorded wait is an intermediate action, distinct from a terminal decline.
The harness closes a still-waiting request at 650 ms without telling the policy the deadline.
No refused launch can retry.
For the chosen arm every go here passed motor admission.

| Group | Wait samples | Go | Off line | Too late | Moving away | Lost track | Window closed | All declines |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Controls | 324 | 30 | 10 | 6 | 2 | 8 | 4 | 30 |
| Validation | 254 | 64 | 0 | 0 | 0 | 0 | 0 | 0 |
| Final | 531 | 122 | 2 | 4 | 0 | 0 | 0 | 6 |
| Broader | 960 | 88 | 74 | 28 | 0 | 0 | 2 | 104 |

Final go counts at ticks 2 to 6 were 2, 27, 61, 28 and 4.
The corresponding credits were 2, 23, 51, 22 and 2.
Broader go counts at ticks 2 to 7 were 6, 20, 18, 30, 12 and 2.
The corresponding credits were 4, 10, 8, 20, 8 and 2.
A go at tick 4 gave the same outcome as the fixed arm.

## What hit the ball

No contact counts all misses.
Launched misses are a subset.
Stride touches are first impacts after no actual launch, including motor refusals.
The missing-anchor and failed-material columns here are disjoint and restricted to launched first hits.
The other foot, heel, off-time and repeat columns cover all first contacts and can overlap.
Off-time on a no-swing path is relative to the comparison clock.

| Group | Arm | No contact | Launched misses | Stride touches | Missing anchor | Anchor held but material failed | Other foot | Heel | Off time | Repeat within 100 ms | All impulses |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Controls | Stride | 22 | 0 | 38 | 0 | 0 | 2 | 0 | 30 | 5 | 43 |
| Controls | Fixed | 18 | 16 | 0 | 7 | 0 | 2 | 2 | 10 | 4 | 52 |
| Controls | Chosen | 18 | 6 | 18 | 2 | 0 | 2 | 0 | 16 | 2 | 44 |
| Validation | Stride | 21 | 0 | 43 | 0 | 0 | 0 | 0 | 33 | 2 | 56 |
| Validation | Fixed | 0 | 0 | 0 | 4 | 12 | 0 | 0 | 6 | 2 | 66 |
| Validation | Chosen | 0 | 0 | 0 | 2 | 14 | 0 | 0 | 0 | 0 | 64 |
| Final | Stride | 52 | 0 | 76 | 0 | 0 | 2 | 0 | 48 | 15 | 91 |
| Final | Fixed | 8 | 4 | 2 | 2 | 18 | 0 | 2 | 6 | 4 | 146 |
| Final | Chosen | 2 | 0 | 4 | 4 | 12 | 2 | 0 | 0 | 6 | 132 |
| Broader | Stride | 92 | 0 | 100 | 0 | 0 | 16 | 0 | 68 | 24 | 201 |
| Broader | Fixed | 76 | 40 | 54 | 18 | 16 | 18 | 8 | 60 | 32 | 278 |
| Broader | Chosen | 62 | 2 | 44 | 2 | 22 | 16 | 2 | 30 | 10 | 209 |

Across all hits, including passive ones, the final missing-anchor counts were 21 stride, 2 fixed and 6 chosen.
The broader counts were 52, 46 and 32.
On final both chosen opposite-leg touches followed declines.
On broader 14 of 16 followed declines and two followed a launch.
Of 22 final failed activations, four lost the anchor, twelve failed the material screen and six failed other transfer criteria.
Of 36 broader failures, two missed, two hit the wrong leg, two led with the heel, 22 failed the material screen and eight failed other transfer criteria under the exclusive outcome ordering.
The two opposing-foot first hits also lacked anchors.

The broader chosen paths retained 79 additional impulses, 56 zero-fraction contacts in total and a worst later overlap of 72.86 mm.
A declined attempt on 9867857 Left generated 16 impulses.
The most severe fixed overlap was 82.43 mm.
No credited final or broader strike produced a second impulse.
The one-earliest-hit-per-step convention can leave subsequent penetrations unresolved.
It is a critical limitation for a new opponent test.

## Supported strikes and the following step

Numbers in each cell are medians and maxima among credited strikes except the signed phase range, warning counts and last two rows.
The 50 ms value is the larger toe or heel planar displacement from sample k-3 to any sample through k+3.
The full-plant values are the corresponding distances from the first anchored sample across the whole plant.
A rolling boot can have a stationary anchor while its heel moves.
The material screen is a separate same-vertex test.

| Measure | Final fixed | Final chosen | Broader fixed | Broader chosen |
| --- | ---: | ---: | ---: | ---: |
| Root speed, m/s | 2.764 / 3.134 | 2.770 / 3.158 | 2.983 / 3.328 | 2.941 / 3.420 |
| Incoming speed, m/s | 2.424 / 2.951 | 2.391 / 2.951 | 2.188 / 3.331 | 2.290 / 3.444 |
| Achieved boot speed, m/s | 9.732 / 11.970 | 9.488 / 11.970 | 11.344 / 12.364 | 10.313 / 12.364 |
| Outgoing speed, m/s | 13.365 / 16.687 | 13.434 / 16.687 | 14.475 / 16.712 | 13.772 / 16.712 |
| Signed phase slip from 550 ms, minimum to maximum | -27.43 to 60.15 | -27.43 to 53.89 | -32.79 to 14.99 | -48.99 to 53.53 |
| Absolute forecast timing error, ms | No forecast | 2.42 / 8.30 | No forecast | 2.82 / 8.09 |
| Planar meeting error, mm | No forecast | 57.88 / 87.17 | No forecast | 60.15 / 88.31 |
| Plant duration, ms | 266.7 / 275.0 | 266.7 / 275.0 | 241.7 / 275.0 | 250.0 / 291.7 |
| Marker drift over 50 ms, mm | 1.43 / 17.37 | 3.11 / 16.71 | 2.31 / 16.08 | 1.42 / 22.31 |
| Full-plant toe drift, mm | 25.30 / 28.99 | 25.34 / 28.99 | 20.45 / 27.67 | 22.82 / 28.02 |
| Full-plant heel drift, mm | 109.79 / 123.28 | 109.79 / 123.28 | 95.71 / 121.12 | 86.55 / 121.56 |
| Half-second travel, m | 1.376 / 1.533 | 1.376 / 1.533 | 1.440 / 1.666 | 1.436 / 1.672 |
| Exit braking, m/s^2 | 167.20 / 189.32 | 161.91 / 189.32 | 156.54 / 182.66 | 172.16 / 196.13 |
| Runs above 12 m/s toe warning | 16 of 88 | 20 of 100 | 6 of 14 | 24 of 52 |
| Runs above 130 m/s^2 exit warning | 88 of 88 | 100 of 100 | 14 of 14 | 52 of 52 |
| Rejoined after 0.80 s from launch | 16 | 4 | 4 | 10 |
| Sustained, unshifted replant and rejoined by 0.80 s | 44 | 29 | 6 | 27 |

The absolute forecast errors above condition on success.
Failure forecasts, true misses and unsupported transfers remain in the event records.
The support-foot state, root path and gait clock matched stride at every sample.
All final and broader attempts returned to ordinary landmarks before the recording ended, with minimum 0.5 s travel of 1.281 m and 1.127 m on the chosen arms.
On misses the interval is anchored at the nominal meeting.
The latest exact chosen return among credits was 1.167 s on final and 1.158 s on broader.
The largest chosen next-plant lag was zero and 16.7 ms respectively among credits.
The largest plant shifts were 0.221 and 4.070 mm.
Across all runs, including failures, peak chosen toe speeds were 12.164 and 12.430 m/s, and peak step changes were 3.065 and 2.984 m/s.
The largest fixed and chosen final exit brakes were identical to stride at 189.322 m/s^2.
These are project warning scales.
They cannot validate joint torques, impact recoil or balance.

## Sensitivity and counterexamples

The 58.3 ms sustained counts on final had zero gains and 15 losses.
All 15 occurred one decision later than fixed with the same support anchor and a valid immediate transfer in both arms.
Impact shifted by a median 28.30 ms and median material span rose from 2.27 to 9.89 mm.
The 50 ms marker excursion on these same trials rose from 0.58 to 3.20 mm.
See [all 15 losses](support-loss.json).
The broader comparison instead had 23 sustained gains and no sustained losses.
This rules out a blanket instruction to launch earlier.

A post-freeze sensitivity check only varied the allowed horizontal material span at impact.
At 3, 5 and 7 mm the chosen net gains were 19, 12 and 10 on final and 28, 38 and 43 on broader.
No threshold selected the policy after freeze.
The result supports one more experiment only.

## Earlier evidence and delay

The following [post-freeze diagnostic](audit-plan.md) reuses every already evaluated start.
Change only communication delay or discard the first four positions before the policy sees them.
Each delay is fixed for a full recording and affects capture availability equally across the three arms.
Stride and fixed motion, ball states and impacts remained byte-identical across these delays.
Gains and losses compare with zero delay and are separate from the primary mixed-delay trial.

| Delivery | Final credit | Gains / losses | Broader credit | Gains / losses |
| --- | ---: | ---: | ---: | ---: |
| No delay | 100 / 128 | 0 / 0 | 58 / 192 | 0 / 0 |
| 100 ms | 100 / 128 | 0 / 0 | 54 / 192 | 2 / 6 |
| 200 ms | 70 / 128 | 2 / 32 | 34 / 192 | 0 / 24 |
| 300 ms | 2 / 128 | 0 / 98 | 10 / 192 | 0 / 48 |
| Omit first four sights | 70 / 128 | 2 / 32 | 34 / 192 | 0 / 24 |

At tick 4, 95 final and 114 broader delay-free cases had not yet exited on a previous tick.
The earlier-sight mask left the current ball position and self motion identical.
In 57 and 12 of those cases respectively, go became wait.
This isolates use of the previous evidence at a shared present position.
There is no inference about all footballers or a match sensor with noise, gaze changes, occlusions and opponent interference.
