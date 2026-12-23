# What makes a backpedalling footballer fight the ground?

The current motor can put the ball within reach of its effective boot before either anatomical foot is prepared.
The recorded motor phase also advances the forward gait during backward travel.
These are separate problems.
Only the second has a candidate integrated into the match view on this branch.
No simulation rule, observation, action, archive format or external asset changed.
The reference is fa0d8af952a83b95c6d4e3617247448be6d6aa90, whose relevant production code matched f56db29e.
Keep the original available until the support regressions below are resolved.

See [mechanics and alternatives](mechanics.md), [turning investigation](turn.md), [motion sources and generation](data.md), and [compute and Blood](compute/README.md).
The concurrent manual dribble, push, pose recovery and reinforcement learning efforts were separate from this checkout.
The coordination branch at 38e33b92 had no movement-foundation orders.

## Ownership and disagreements

| Stage | Owner and clock | What survives |
| --- | --- | --- |
| Observation | small-match/engine and perception/sight, 20 Hz | Gaze or heading, speed-dependent peripheral cone, occlusion, measured velocities and expiring estimates. Each brain has its own history. |
| Intent | Small-match player and squad controllers, 20 Hz | Target, heading, action, aim and swing. The apparent ball and intended exit velocity can differ from the physical ball. Individual lead and peripheral profiles affect behavior. |
| Motion | small-match/movement, six 120 Hz substeps | Position, velocity, facing, speed and leg state. Up to 9 m/s^2 of supported steering and 6 m/s travel, slower to the side and rear. Pair constraints can change velocity. Heading can change at 6 rad/s even in flight. |
| Step | Same motor, 120 Hz | Unsigned travel advances half a cycle per 0.45 + 0.21 times speed metres. Cosine sign selects support with a speed-dependent flight interval. There is no persistent world foothold, pressure distribution, explicit double support or angular velocity. |
| Ball | ankle and rules/contact, 120 Hz with fractional collisions | One nominal 0.4 m offset boot with compliant deflection and recovery. The 2 mm separation tolerance is distinct from deflection range. A prepared swing needs support and alignment, then ramps. The swept surface and independent ball decide actual contact. A request alone proves nothing. |
| History | eleven/recording | 20 Hz pose rows carry six runner and five effective boot values. Sparser belief samples and fractional impact events supply context. The archive cannot identify an anatomical striking side or restore an unrecorded stance anchor. |
| Playback | eleven-view/presentation, match-view/timeline and playback | Six-second strips with two seconds of padding, interpolated at the display clock. Phase follows the short arc. Presentation can see surrounding records to reconstruct contact. A live controller cannot. |
| Body | body/match, controller, movement and contacts | Rebuild gait weights on the observation grid. Sample the fitted clip feet. Infer striking side, support and event targets. This can disagree with the motor. |
| Display | body/animation, boots, rig and Three.js | Mix rotations and root offsets, adjust pelvis, solve leg reach and toe placement, then skin the mesh. Camera and sampling affect what is visible. These transforms have no authority over the ball. |

Both 3v3 and 11v11 use the motor and match actor.
The small replay can retain a full timeline where the eleven view streams strips.
Body Lab's interactive two-foot controller and inspection takes in body/recordings are separate.
The local motion search trial, physical body studies and learned controllers do not run inside the production match.
The seven fitted actions cover idle, walk, jog, sprint, two lateral directions and kick.
They lack measured backpedalling, braking, loaded cuts, pivots, traps, repeated dribble contacts and interrupted strike recovery.
A goal camera or higher frame rate cannot correct a wrong stance at a fixed simulation time.

## Baseline and paired comparisons

Use 90 s per fixture at full detail, one sample per player per 20 Hz observation, plus exact touch and strike evaluations.
Classify contact weight above 0.5 first, then speeds below 1 m/s, then longitudinal velocity divided by speed below -0.7 or above 0.7.
The ankle column is the median of the larger horizontal displacement from either sampled clip ankle to its requested target before final IK.
A correction can be appropriate, especially during a strike.
The slip proxy tracks one fixed point under the final foot bone in world space on consecutive same-side motor supports with both sole heights under 1 cm.
Roll and pivot can move that point without sliding.
Airborne steps are excluded from that metric.
The high flag counts a designated support sole over 3 cm, not all airborne feet.
Reach flags count requests whose estimated 3D distance exceeds the two bone lengths by over 1 mm after pelvis correction.
They do not imply stretched mesh bones.

| Seed | Back ankle cm, original to candidate | Mean slip cm/s | Support high % | Reach flags % |
| --- | ---: | ---: | ---: | ---: |
| 83167 | 25.97 to 14.92 | 2.45 to 1.68 | 5.93 to 6.01 | 0.86 to 1.78 |
| 42 | 25.44 to 14.80 | 2.31 to 1.63 | 5.56 to 5.80 | 0.94 to 1.94 |
| 482917 | 25.66 to 15.15 | 2.68 to 1.74 | 5.44 to 5.63 | 1.20 to 2.09 |
| 71593, held out | 25.12 to 15.03 | 2.27 to 1.53 | 5.12 to 5.56 | 0.98 to 1.91 |
| 204811, changed opening and home lead assignments | 25.50 to 15.01 | 2.91 to 2.04 | 5.65 to 6.56 | 0.77 to 1.78 |

On the original three seeds forward medians were 11.38 to 11.44 cm and strong contact medians 31.62 to 33.54 cm.
Strong contact corrections above 30 cm occurred in 324 of 550 observations.
These are correlated samples around events.
The earlier 11.4, 27.9, 34.8 and reversed 17.3 cm figures reproduce in direction but only forward matches closely.
The earlier exact filter, phase sampling and pooling code was unavailable, so the discrepancy cannot be assigned to one cause.
Do not infer a version improvement from it.

Across the five seeds the archive pose and event digests matched by variant.
At 592 actual events the maximum positive mesh-to-ball gap stayed below 3 mm in both versions.
Small gaps coexist with large corrections and do not verify believable contact impulses.
The closing measure is a one-substep difference of nearest surface gaps, not a material-point velocity vector.
No backward sole penetration was resolved at reported precision.
On 204811 the 99th percentile horizontal target residual rose from 0.60 to 1.42 cm and the 95th percentile largest joint step from 30.0 to 31.0 degrees.
Hip jerk, chest angle, knee extension, hip-to-foot offset and angular speed differences are diagnostics.
The hip is not a measured mass centre, and angular speed differences lose rotation axis information.

## Why this candidate

The adapter computed signed fallback cycles but the recorded boot phase won during matches.
A failing stance test demonstrated the wrong loaded ankle direction.
Abrupt reversal improved backward correction to 15.61 to 16.07 cm but increased transition jumps on all three seeds.
Instead, keep the motor support clock, mix a counter-running longitudinal phase by signed travel and sample it identically for the mixer and ankle targets.
Leave lateral clips and strikes on their existing clocks.
Apply smoothing on fixed observation ticks so seeks do not depend on render history.
The direction weight, cap and time warp are approximations.

| 83167 ablation | Ankle cm | Support high % | Transition p95 degrees |
| --- | ---: | ---: | ---: |
| Original | 25.97 | 5.93 | 25.95 |
| Abrupt flip | 16.07 | 7.81 | 28.06 |
| Smooth direction | 12.98 | 8.25 | 25.74 |
| Also cap reverse contribution at 80 percent | 14.68 | 6.94 | 25.61 |
| Smooth direction with support timing only | 13.23 | 7.33 | 25.74 |
| Cap and support timing | 14.92 | 6.01 | 25.74 |

The final timing subtracts 0.12 times sin of twice the phase before reversal.
It preserves the support centres and phase order.
Allowing further pelvis lowering helped reach but increased jerk, so it was discarded.
Real backward gait has different [muscle and force timing](https://pubmed.ncbi.nlm.nih.gov/22162855/).
Offline, matching a real same-person backward take to another achieved 4.75 cm ankle RMS versus 8.77 cm for reversed forward walking.
The advantage did not generalize cleanly across people and speeds.

The paired review uses final match bone transforms at 60 Hz, a grid and a common tracking camera, isolating one player at a time.
The fixed selection on 83167 is the longest retreat (home-1 around 38 s), largest adverse change (away-4 at 42.85 s, about 13.4 cm worse), and first strike after two seconds (away-11 at 4.71 s).
The retreat looks more compact with less dragging, but a shortened swing can look stiff and the strike still gives little evidence of preparatory weight transfer.
Neither view measures ground forces.
The 44 motor drills cover both starting supports, three speeds, five turn angles, stops, shuffle, reversal, pivot, interrupted steering and a collision at 0.64 m separation.
They assert repeat poses after seeking.
In one reversal slip fell from about 6.1 to 2.1 cm/s while peak joint step increased from 17.74 to 18.99 degrees.

## Physical experiments and decisions

1. At 9.10 to 9.20 s on seed 42, home-9 turned at +6, -6, +6 rad/s on the same support.
   The recovery window expired and a fresh ball bearing crossed a hard route threshold even as the pass destination persisted.
   Bounded yaw acceleration reduced the flip but delayed preparation by up to 92 ms and changed repeated contacts.
   Reject an isolated yaw limiter.
2. [Forecast](forecast.ts) uses cloned motor and ball state to compare six lead times for first contact in 1728 approaches.
   The controlled test has accurate current ball velocity and no opponent or future disturbance knowledge.
   With unseen approach speeds, offsets, stance phases and a lateral perturbation after 100 ms, committing once reduced powered passes from 64 to 48 of 144.
   Replanning each observation improved them from 92 to 104 against refreshed fixed lead, and shots from 92 to 100.
   Receive contacts remained 128 of 144 with mean exit-speed error decreasing from 1.76 to 1.44 m/s among contacts.
   That is not subsequent possession.
3. [Autonomous trial](live-plan.ts) restricts planning to current private perception and own gait and approximates other contact forces.
   At 45 s, immediate same-player consecutive contacts under 100 ms rose from 20 to 24, 15 to 47 and 31 to 60 in 3v3.
   Goals changed from 1 to 3, 1 to 0 and 0 to 0.
   In 11v11 the repeat counts went from 15 to 12, 47 to 16 and 3 to 10, with no goals.
   Diverging play prevents attributing each later event to one bad choice.
   Reject first-hit optimization until it also forecasts the release, recovery and next reachable step.

The next physical test should record a world support anchor and remaining swing time once in the motor.
Predict the earliest reachable foot and contact velocity from that state, including a later plant or miss.
Use the same constraint for pursuit, execution, training and replay.
Validate interrupted passes and pressure recovery before allowing the planner to drive play.
Individual limb lengths, full COM and pressure, angular momentum, calibrated friction, continuous dribbling and autonomous post-kick balance are still open.
No new AI model was trained.

## Reproduce

Run from the experiment root using Node 26 with the locked dependencies and the baseline commit available.
Run heavier scripts sequentially.

```sh
bash research/foundation/run.sh
node research/foundation/turn.ts > artifacts/foundation/turn.json
node research/foundation/forecast.ts > artifacts/foundation/forecast.json
node research/foundation/live-plan.ts > artifacts/foundation/live.jsonl
node research/foundation/walk.mjs
bash research/foundation/pacing.sh
```

Open /research/foundation/review.html through Vite after run.sh.
Choose normal or quarter speed.
The audit emits JSON arrays as count, mean, median, p95, p99 and maximum and writes results.csv after checking archive hashes.
The videos and raw runs are local under artifacts/foundation.
The research hooks depend on the named source expressions and should be rechecked after source changes.

One 60 s Chrome 159 broadcast per build on Apple M4 Pro Metal at 1280 by 800 yielded 60 fps, p95 16.7 and 16.8 ms respectively, worst 16.8 ms each and zero frames over 50 ms.
This is a frame pacing check on one Mac, not a GPU utilization or long-session test.
The 221 project tests, five simulation-engine tests, build, browser, body browser and eleven browser checks passed.
Node and the browser agreed through tick 599 on seed 20261220 with 40 events.
