# Moving feet and the 130 m/s^2 warning

Keep the original follow-through and use 130 m/s^2 only as a historical forefoot warning at the original sampling rate.
A moving player can still strike with either anatomical boot and continue, but the sample does not establish stable support or justify a gameplay change.
The proposed smoother return would alter a swept contact in 18 of 198 earlier paths, including both sides of a clean miss.
Reject it.

## Moving versus stationary first

The [stock controller comparison]($PHASE1/feet/baseline.json) waits for the runner to stop before starting Kick.
The [previous movement experiment]($PHASE1/feet/follow-through/HANDOFF.md) uses the real motor and independent ball with two 3D boots.
In the [reproduced reference]($PHASE1/feet/source-motion/reference.json) the runner approaches at 2.792 m/s over the preceding 300 ms, is moving at 2.838 m/s on the strike step, and travels another 1.404 m in 500 ms.
The stationary reference below is the fitted action at a fixed root.
The transported action adds only the recorded moving root.
The stride control receives no kick.

Each cell gives peak 3D marker speed in m/s followed by peak forward braking in m/s^2.
The two maxima need not occur together.
The time in the heading is the length of one velocity chord.

| Reference | 8.33 ms | 25 ms | 50 ms | 100 ms |
| --- | ---: | ---: | ---: | ---: |
| Moving right forefoot | 11.88 / 158.05 | 11.56 / 135.81 | 11.01 / 112.52 | 9.84 / 85.65 |
| Moving left forefoot | 11.88 / 159.42 | 11.56 / 137.10 | 11.01 / 113.58 | 9.84 / 86.28 |
| Stationary right forefoot | 9.11 / 132.48 | 8.78 / 90.56 | 8.24 / 72.50 | 7.07 / 55.38 |
| Transported right forefoot | 11.88 / 123.48 | 11.56 / 85.56 | 11.01 / 72.50 | 9.84 / 55.38 |
| Running stride right forefoot | 6.00 / 141.46 | 5.85 / 90.73 | 5.64 / 59.40 | 5.63 / 38.81 |
| Earlier cubic return right forefoot | 11.88 / 185.77 | 11.56 / 148.66 | 11.01 / 115.77 | 9.84 / 83.35 |
| Moving right ankle | 10.77 / 167.34 | 10.61 / 137.64 | 10.10 / 112.68 | 9.08 / 80.61 |
| Moving left ankle | 10.77 / 168.42 | 10.61 / 138.66 | 10.10 / 113.56 | 9.08 / 81.15 |
| Stationary right ankle | 8.21 / 104.40 | 8.02 / 86.48 | 7.50 / 67.52 | 6.44 / 49.63 |

The [stroke calibration]($EXPERIMENT_CHECKOUT/research/contact/stroke.md) quotes about 130 from one fitted action.
The exact stationary result already exceeds that rounded number.
The right forefoot reaches 8.885 m/s horizontally below 120 mm and 9.111 m/s at its 3D maximum.
The existing quintic return beats the earlier cubic return at three widths and loses at 100 ms.
A shorter or longer measuring interval changes the result without improving the runner.
See [all 456 marker and scale rows]($PHASE1/feet/source-motion/scales.csv), including heels, and the [full reference measurements]($PHASE1/feet/source-motion/clock.json).

## What caused the moving peak

The reference request starts at step 24.
Nominal strike age is 0.55 s at step 90.
The true right and left toe strikes are at step 91 plus 0.5293845, 0.762744871 s into the recording.
The achieved right velocity is (9.498, -0.420, 2.424) m/s.
The peak uses positions 98, 99 and 100.
Its centre is step 99, 62.255 ms after actual contact and 25 ms inside the return.
The [independent viewer]($PHASE1/skinned/HANDOFF.md) reports the same end sample 100 and the same 158.053 / 159.420 values.

The [exact discrete split]($PHASE1/feet/source-motion/blend.json) reconstructs observed forward motion from root translation, ordinary gait, the weighted displacement between kick and gait, and the remaining plant correction.
The second difference of a product includes the changes in both factors.
Omitting the interaction overstates the blend's effect.

| Contribution at the observed peak in m/s^2 | Right | Left |
| --- | ---: | ---: |
| Root translation | 9.000 | 9.000 |
| Weighted action | 70.844 | 70.844 |
| Weighted stride | 0.286 | 0.297 |
| Curvature of the weight times the separation | 81.399 | 82.798 |
| Weight and displacement interaction | -3.476 | -3.518 |
| Anchor or release residual | 0.000 | 0.000 |
| Measured peak | 158.053 | 159.420 |

On the right the two source toes are 666.824 mm apart at a kick weight of 0.984.
The changing weight contributes a net 77.923 m/s^2, about half the peak.
The exact start and end knots of the right fade measure 102.688 and 46.703.
Of the previous 26 delivered broader swings, 25 peak more than one step inside the fade, one later, and none at either join or its immediate neighbours.
All 16 newly delivered strikes peak inside it.
This implicates a real pulse inside a smooth transition between distant poses, alongside substantial braking in the action itself.
There is no evidence that a snap at the join dominates these peaks.

## Match the clock and marker

Each bracket uses two adjacent velocity chords of n = 1, 3, 6 or 12 samples at 120 Hz.
Braking is the maximum positive value of (2*x[j] - x[j-n] - x[j+n]) * (120/n)^2, in m/s^2.
The full support spans 16.67, 50, 100 or 200 ms.
The comparison keeps every derivative centre from event - 1 through event + 41.
At one step this exactly reproduces the original end-knot interval from launch age 0.55 through 0.90 s.
Speed uses chord ends from event - 12 through event + 42.
A second column in the CSV requires both chords to lie entirely inside the post-event 350 ms.
That stricter definition changes the stationary forefoot's one-step peak to 105.12 and leaves the moving peak at 158.05.

A one-key 1 mm forward position error alone can generate 28.8 m/s^2 at one step and 0.8 m/s^2 at 50 ms.
The [additional clock sensitivity check]($PHASE1/feet/source-motion/sensitivity.json) keeps positions fixed.
Sampling only every third knot gives right forefoot peaks from 126.88 to 135.81 at 25 ms solely from sampler phase.
The two true contact-bracketing knots give the same moving peak as the nominal convention.
Across subject A's candidate windows the ankle maxima are unchanged.
For B, the one-step peak ranges from 250.50 to 709.03 and the 25 ms peak from 76.59 to 231.58 under plausible event knots.
This uncertainty matters for a peak at the start of the scoring interval.
The original convention and all adverse rows remain in the results.

[Nunome et al.](https://kclpure.kcl.ac.uk/portal/en/publications/impact-phase-kinematics-of-instep-kicking-in-soccer/) compared processing methods on kicks acquired at 1000 Hz.
Their results motivated retaining short and long chords and showing the filtering sensitivity.
[Shinkai et al.](https://pubmed.ncbi.nlm.nih.gov/19276844/) measured about 9 ms of ball contact in a different maximal instep experiment recorded at 5000 Hz.
That duration is about one key here.
Neither study supplies a universal braking limit for this rig.
The BVH recordings contain no measured ball trajectory or force signal.

## Recorded kicks and the reduced rig

The [pinned CMU BVH collection](https://github.com/adventuring/mocap/tree/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU) was read at f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf.
No previously cached copy was found in the checked locations.
Only the six permitted files were retrieved, once per file, totalling 4,366,736 bytes.
Each size and Git blob ID matched the [pinned directory metadata]($PHASE1/feet/source-motion/metadata.json).
The [importer]($EXPERIMENT_CHECKOUT/research/phase1/feet/source-motion/import.mjs) checks those IDs and SHA-256 before calling the existing inspector offline.
The two existing inspector SHA-256 values agreed.
The walking file 10_04 was excluded.
The [conversion notes and acknowledgment request](https://raw.githubusercontent.com/adventuring/mocap/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU/LICENSE-CMU-Mocap.txt) describe 120 fps BVHs derived from ASF/AMC, retargeted through MotionBuilder, with hip rotations replaced to address an export problem.
The notes warn about joint flips and possible artefacts.
The conversion's temporal smoothing is unspecified.
The original CMU site was unavailable for a separate comparison.
These are converted skeleton keys with unknown earlier processing, not unfiltered marker trajectories.

The data used in this project was obtained from mocap.cs.cmu.edu.
The database was created with funding from NSF EIA-0196217.

A1, A2, A3 and A5 are repeated development actions from one person.
A6 was decoded only after the analysis was sealed and is another action from that person.
B1 is a second subject and a separate replication already represented in the repository.
The 10 and 11 prefixes identify the source groups.
Do not pool the six actions as six athletes.
The new left kick is the game's anatomical mirror.
It has no independent left-foot capture here.

The [candidate table]($PHASE1/feet/source-motion/corridors.csv) lists original zero-based indices, geometry, alternatives, fit errors and clipping.
After trimming the first 30 reference and startup keys, require a low forward ankle drive past the stance ankle, at least 250 mm travel over 16 steps, and at least 100 mm on each side of the stance line.
The body must face into the drive and the opposite ankle must move at most 100 mm over 50 ms.
Select the strongest eligible drive and retain the interval within 150 mm longitudinally of the stance ankle.
Every chosen drive is on the right using the source labels and separate checks on the fit and reduced rig agree within one knot.
Weaker opposite-foot options exist, consistent with earlier steps.
Neither a fast toe nor this geometric corridor proves a physical ball hit.

| Trial | Right candidate keys | Centre | Fit / rig centre | Approach m/s | Opposite ankle mm in 50 ms |
| --- | ---: | ---: | ---: | ---: | ---: |
| A1 | 597-600 | 599 | 598 / 598 | 2.02 | 21.65 |
| A2 | 352-354 | 353 | 353 / 353 | 2.23 | 5.74 |
| A3 | 138-141 | 139 | 139 / 139 | 3.13 | 19.06 |
| A5 | 301-304 | 302 | 302 / 302 | 3.04 | 30.32 |
| A6 reserved | 410-413 | 411 | 411 / 411 | 2.88 | 16.33 |
| B1 separate | 409-413 | 410 | 410 / 410 | 2.83 | 3.70 |

Approach is horizontal hip-centre displacement from 400 to 100 ms before the candidate divided by 0.30 s.
All recordings include approach travel.
The stationary action has removed that travel.
Use the ankle joint in world space and align forward to the horizontal drive over 16 steps.
Scale the BVH and 0.88363 m research leg to the game's 0.83125 m thigh plus shin.
The reduced rig keeps its own recorded horizontal root and reconstructed vertical clearance.
With identical BVH root translation on all representations, the largest 50 ms change in the four development reductions is 2.85 m/s^2.
Both the native-scale and matched-root checks are retained.

Each cell gives joint peak speed in m/s followed by peak braking in m/s^2.
The separate [A development]($PHASE1/feet/source-motion/scale-a.json), [A reserved]($PHASE1/feet/source-motion/a6.json), and [B replication]($PHASE1/feet/source-motion/b1.json) reports include the intermediate research fit and the marker alternatives.

| World ankle | 8.33 ms | 25 ms | 50 ms | 100 ms |
| --- | ---: | ---: | ---: | ---: |
| A1 converted | 10.91 / 1106.53 | 10.23 / 168.34 | 9.28 / 88.44 | 8.39 / 60.76 |
| A1 reduced | 11.48 / 1106.83 | 10.47 / 167.38 | 9.31 / 88.40 | 8.42 / 60.83 |
| A2 converted | 11.26 / 293.71 | 11.00 / 127.85 | 10.38 / 79.53 | 9.03 / 65.57 |
| A2 reduced | 11.09 / 290.95 | 10.81 / 123.42 | 10.41 / 80.00 | 9.08 / 65.62 |
| A3 converted | 11.72 / 445.34 | 11.10 / 130.32 | 10.53 / 95.92 | 9.23 / 65.58 |
| A3 reduced | 11.68 / 447.39 | 11.02 / 131.03 | 10.56 / 96.23 | 9.30 / 65.45 |
| A5 converted | 11.63 / 402.74 | 10.93 / 137.16 | 10.27 / 94.31 | 9.29 / 61.97 |
| A5 reduced | 11.63 / 407.01 | 10.92 / 127.54 | 10.29 / 91.48 | 9.30 / 61.61 |
| A6 reserved converted | 12.24 / 508.76 | 11.44 / 117.01 | 10.84 / 92.16 | 9.49 / 69.17 |
| A6 reserved reduced | 12.32 / 507.79 | 11.42 / 118.89 | 10.85 / 92.74 | 9.57 / 69.03 |
| B1 separate converted | 15.52 / 709.03 | 12.28 / 231.58 | 11.71 / 105.94 | 9.95 / 60.61 |
| B1 separate reduced | 15.45 / 695.02 | 12.49 / 229.49 | 11.70 / 106.79 | 10.00 / 60.79 |

At 8.33 ms all recorded ankles have higher peaks than the moving references.
At 50 and 100 ms both moving reference ankles brake more sharply than every converted or reduced ankle here.
That reversal supports investigating the sustained return even though 130 is unsuitable as a hard limit.
The same short time scale also amplifies irregularities in converted keys.

The scaled BVH end site is a 128.43 mm direction proxy.
The additional source estimate follows it at the game's 148.93 mm lever length.
The fit uses an attached 144 mm forward and 38 mm downward offset, and the game uses the toe joint and its actual offset.
The pivot and orientation differ.
On B1 at 50 ms the converted ankle gives 105.94, its equal-length direction proxy 126.63, the reduced ankle 106.79 and the reduced toe 175.47 m/s^2.
This is why the main cross-rig comparison uses the ankle.

## Clipping, filtering and source attribution

- No selected comparison window required padding or truncation.
  Frame Time in each header is 0.00833333 s.
  The [existing fit]($EXPERIMENT_CHECKOUT/research/body/retarget.py) blends quiet stance, adjusts floor height and pitch, and enforces joint stops and a 20 rad/s hinge rate.
  The six full fits reached that guard in 3, 4, 1, 3, 4 and 10 joint-frame pairs respectively.
  A6 had four and B1 six within the measurement neighbourhood.
  All angular stops and trial RMS errors remain in the tables.
  A6 alone exceeded the normal packed horizontal position range.
  The scratch pack subtracts a constant 2.0165 m from X, which leaves velocities unchanged.
  There was no numerical wrap or clipping of packed samples.
- The [published-byte comparison]($PHASE1/feet/source-motion/published.json) reproduced all 26,248 A1 entries.
  One of 19,312 B1 entries differed by 0.0001 rad on the left foot at original key 480, after the final measurement support key 463.
  The cause is unknown.
  Maximum whole-clip marker discrepancy was below 0.005 mm.
  Re-reading the published pose bytes gave the same side, corridor and every measurement exactly.
- The [direct channel reconstruction]($PHASE1/feet/source-motion/root-a.json) agrees with the mixer to under 0.0002 mm over all six clips, including [A6]($PHASE1/feet/source-motion/root-a6.json) and [B1]($PHASE1/feet/source-motion/root-b1.json).
  At A1 frame 609 the right ankle brakes at 1106.53 and the other ankle at 1145.79 m/s^2 simultaneously.
  Right ankle contributions are 240.32 from root translation, 759.35 from root orientation, 97.73 from local leg motion and 9.13 from their interaction.
  The spike already exists in the converted keys.
  The data do not establish its origin in capture, conversion or physical motion.
- The [authored Kick]($PHASE1/feet/source-motion/authored.json) comes directly from A1, independently of the reduced research recording.
  It uses original frames 534-678, a forward axis from 588 to 605, and nominal centre 600.
  On that fixed axis the one-step ankle values are 1002.81 world, 807.79 relative to the pelvis, 122.47 after the actual symmetric five-key filter with weights 1, 4, 6, 4, 1 divided by 16, and 104.40 in the shipped ankle.
  The corresponding 50 ms values are 86.34, 84.01, 78.36 and 67.52.
  The [authoring code]($EXPERIMENT_CHECKOUT/assets/footballer/bake.ts) scales reach, adds extension and filters pitch over seven taps at two-key spacing.
  Of 145 central taps, 77 exceed a pitch clamp before limiting, 16 exceed the twist input clamp, and 14 use the vertical floor.
  Twelve keys use an endpoint for at least one pitch tap.
  The 39 fully active fore-aft ankle samples agree with the reconstruction within 0.02493 mm, half a stored position unit.
  The large converted-key spike did not pass unchanged into the shipped kick.

## A motion change that failed

The [trial calculation]($EXPERIMENT_CHECKOUT/research/phase1/feet/source-motion/return.mjs) solves for the least squared change in relative forward ankle velocity.
It uses the already sampled future endpoint and is an offline test only.
The runner's phase, motor, orientation, forces, request, original contact law and ball inputs stay fixed.
Only the free ankle from age 0.60 to 0.80 s can shift along X, ending early before any plant or release.
The first and last velocity chords are fixed.
The heel and forefoot translate by the identical offset.
The other boot stays identical throughout.
The solution is a quadratic sequence of increments with the prescribed sum and end increments.
It uses no ball information.

Each possible collision is checked with the existing earliest 3D sweep using a copy of the original incident ball.
A changed crossing is evaluated once on the copy with the standard impact law.
No further alternative step is simulated after that first disagreement.
Where crossings match, compare exact contact time, fraction, anatomical side, landmark, achieved velocity, normal, left and right derivatives at contact, outgoing ball including spin, residual interval, continued travel and the original stance checks.
Neighbouring chords away from contact can still change.
The initial strict test caught one such difference, so these remain a separate recorded outcome.

| Group | Side-specific paths | Launched | Delivered | Through hit / sustained among delivered | Original misses | First changed sweep |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original development | 30 | 24 | 8 | 8 / 4 | 6 | 4 |
| Earlier challenge | 24 | 12 | 0 | 0 / 0 | 12 | 2 |
| Earlier validation | 48 | 42 | 36 | 32 / 16 | 2 | 4 |
| Earlier broader set | 96 | 52 | 26 | 22 / 12 | 34 | 8 |
| New verification | 48 | 22 | 16 | 14 / 4 | 10 | 0 |

Delivery means a launched swing satisfying the original qualifying strike checks.
The two sides share each draw.
The four new sustained deliveries are just two mirrored pairs, 9872013 and 9872023.
Neither passive deflections nor correlated mirrors increase the evidence for independent skill.

On the right reference the proposed return shifted the boot by as much as 90.97 mm while lowering peak toe braking from 158.05 to 141.46.
On the earlier broader delivered subset it reduced the one-step median from 149.02 to 127.84.
It also changed four delivered strikes across the previous groups, including both sides of 9861811.
Every one of the 18 first alternative crossings would apply an impulse, whereas only 13 original intervals had an impulse at that step.
This is a count of first discrepancies, not a count of new total impulses.
At 9861819 Right and Left it would strike a ball that originally missed both boots, at steps 115 and 116 respectively.
In the earlier validation group two delivered paths also worsened at 100 ms.
All 12 earlier broader deliveries with sustained stance increased their trajectory RMS error.
See [all 246 trial rows]($PHASE1/feet/source-motion/returns.csv) and [original comparisons and first failures]($PHASE1/feet/source-motion/bounds.json).

The calculation also bounds what any forward correction in that fixed interval could achieve.
For each increment u[j] maximum braking B implies u[0] - j*B <= u[j] <= u[n] + (n-j)*B in per-step units.
Summing these inequalities with the known displacement gives an interior lower bound, even before reach and force constraints.
The right reference gives 58.13 m/s^2 inside the interval.
At centre 122, after the fade, the uneditable stride already gives 141.46.
Left gives 142.60.
Ten of 26 earlier broader deliveries and eight of their 12 sustained cases have an unchanged toe knot over 130 outside the editable interval.
No return-only solution with those boundaries could clear the warning there.

The [new verification]($PHASE1/feet/source-motion/verification.json) used seeds 9872000-9872023, both sides, unchanged broad draw order and no threshold fitting.
Its 16 delivered strikes exceed 130 in 16, 8, 0 and 0 cases at the four widths.
The earlier broader counts were 26, 12, 2 and 0.
The trial return lowered the new delivered one-step median from 150.26 to 127.56 without altering any new impulses, missed balls, or plant and release timing.
It changed a neighbouring velocity on both sides of 9872007 and worsened path RMS on ten starts, including all four sustained deliveries.
All four also remain above 130 at a fixed knot.
The favourable new contact result does not erase the previous failures.

## Decision and next test

Keep the original runner outside default gameplay.
Keep this diagnostic observational.
The tested return needs future boot endpoints, has no full-body dynamic feasibility result and failed the miss and impact controls.
A held support anchor alone is insufficient evidence of balance.
The independent [surface check]($PHASE1/skinned/HANDOFF.md) reports right support drift of 0.531 mm through contact, 6.180 mm across 58.3 ms and 96.334 mm across the 258.3 ms plant.
This analysis uses its clock, without depending on any viewer or mesh rendering.

Next, at the existing launch forecast in [the experiment]($EXPERIMENT_CHECKOUT/research/phase1/feet/feet.mjs), test matching the returning swing to the nearest reachable phase of ordinary gait using only the runner's own forecast.
Vary only the return phase and keep the original duty, support-foot clock, motor, ball and sweep.
Measure the separation and relative velocity between the two source ankles before any blend.
Keep the 9861811 and 9861819 pairs, all 198 earlier paths, the new 48 and a fresh disjoint cohort.
Reject any changed controlled impulse, gained miss contact, moved plant or degraded sustained support.
Require lower 25 and 50 ms braking on the same marker without a new spike elsewhere or worse reach.
Do not add a post-contact accuracy factor or smooth a trace only for presentation.

## Evidence, scope and reproducibility

The review [checkout]($EXPERIMENT_CHECKOUT) remains on fa0d8af952a83b95c6d4e3617247448be6d6aa90.
This cycle adds only [research/phase1/feet/source-motion]($EXPERIMENT_CHECKOUT/research/phase1/feet/source-motion).
No controller, contact law, force limit, shoulder logic, match motor, published asset or default match edit was made in this cycle.
The previous pure sweep extraction is unchanged.
No new participant images, rendering, installation, training, commits or publication were used.
The six verified BVHs and generated fit files remain in the local private cache outside the review tree and every patch.

Use one of the following routes, never more than one.

1. On the clean review base apply [feet.patch]($PHASE1/feet/source-motion/feet.patch) alone.
   Its SHA-256 is 618211e7c2d8fe8ee9c305d5d910d3bfa6af4b5ad49926d8309bbbfcbfa93f0f.
2. After the [unchanged prior feet.patch]($PHASE1/feet/follow-through/feet.patch), apply [source-motion.patch]($PHASE1/feet/source-motion/source-motion.patch) alone.
3. After that same prior patch, apply [diagnostics.patch]($PHASE1/feet/source-motion/diagnostics.patch), then [tests.patch]($PHASE1/feet/source-motion/tests.patch).

The unchanged prior patch SHA-256 is 3a0118596ed1c6371522a02dba4c9dc96265e4de3badd937fa5d2fd2668976e5.
The [patch manifest]($PHASE1/feet/source-motion/patches.sha256) and [proof]($PHASE1/feet/source-motion/patch-check.log) cover all four new files.
The complete patch passes a clean temporary-index check and all three application orders reconstruct the same 27 tested source files byte for byte.
These changes are already present locally.

The [portable commands]($EXPERIMENT_CHECKOUT/research/phase1/feet/source-motion/README.md) cover each analysis and all three CSVs.
The [initial protocol]($PHASE1/feet/source-motion/PLAN.md), [trial feedback]($PHASE1/feet/source-motion/feedback.json), [sealed selection]($PHASE1/feet/source-motion/selection.md), [40 sealed source hashes]($PHASE1/feet/source-motion/freeze.sha256) and [later sensitivity plan]($PHASE1/feet/source-motion/sensitivity-plan.md) distinguish development, reserved checks and follow-up diagnostics.
The [published-byte audit]($EXPERIMENT_CHECKOUT/research/phase1/feet/source-motion/published.mjs), [report formatting]($EXPERIMENT_CHECKOUT/research/phase1/feet/source-motion/tables.py) and [timing sensitivity]($EXPERIMENT_CHECKOUT/research/phase1/feet/source-motion/sensitivity.mjs) are subsequent audits that leave the sealed calculation unchanged.

Local verification used Node 26.15.0, Three.js revision 187, Python 3.12.13, NumPy 2.3.5 and MuJoCo 3.3.7 on Darwin arm64.
The [local loader]($PHASE1/feet/source-motion/shared.mjs) resolves the existing Three.js installation read-only.
The [private replay script]($PHASE1/feet/source-motion/repeat.py) uses links to the six cached originals in a disposable directory and makes no requests.
The [source repeat]($PHASE1/feet/source-motion/repeat-capture.log) and [runner repeat]($PHASE1/feet/source-motion/repeat-runner.log) reproduced all six exports, local fits, packed reductions, final comparisons and CSV bytes.
The later sensitivity report also reproduced exactly.
The [serial suite]($PHASE1/feet/source-motion/tests-final.txt) passed 38 tests.
The [original replay check]($PHASE1/feet/source-motion/original-check.txt) matched all 594 earlier arm traces, scores, controls, full archives and summaries.
The [prior evidence check]($PHASE1/feet/source-motion/precheck.py) covers 91 original files.
The early deliberately failing tests and the failed adjacent-chord assertion are retained in the log.

From this checkout the local checks ran under the common one-job pressure limiter with a 39 s child timeout.
The wrapper below shows the equivalent serial verification commands.
It applies the remaining CPU allowance recorded by the private measurement log.

    hub=$PHASE1
    out="$hub/feet/source-motion"
    py=$REPO/research/.venv/bin/python
    lab=research/phase1/feet
    limited_feet_check() {
      ~/.local/bin/agent-process run --name phase1-feet-source --ttl 600 -- python3 "$hub/slot.py" python3 "$out/measure.py" "$@"
    }
    limited_feet_check python3 -B "$out/precheck.py"
    limited_feet_check python3 -B "$out/repeat.py" capture "$py"
    limited_feet_check python3 -B "$out/repeat.py" runner "$py"
    limited_feet_check node --single-threaded --import "$out/shared.mjs" --test --test-isolation=none --test-concurrency=1 "$lab/source-motion"/*.test.mjs "$lab/feet.test.mjs" "$lab/export.test.mjs" tests/body.test.ts
    limited_feet_check node --single-threaded --import "$out/shared.mjs" "$hub/feet/follow-through/verify.mjs"
    limited_feet_check python3 -B "$out/package.py"
    limited_feet_check python3 -B "$out/verify-evidence.py"

## Measured cost and final checks

The [compute ledger]($PHASE1/feet/source-motion/compute.jsonl) contains 79 serial jobs using 29.462454 CPU seconds and 35.560314 cumulative child wall seconds.
The longest child took 5.157645 seconds.
This includes four deliberately failing test starts, one diagnostic assertion that caught a changed neighbouring chord and all reruns.
The two full offline rerun batches used 5.155 and 4.148 CPU seconds.
The ledger measures child user plus system CPU and excludes waiting for the shared slot, ordinary file inspection, writing and reasoning time.
The assignment began at 08:13:06 UTC on 2026-12-22 and the final measured job ran at 08:50:16 UTC, about 37 minutes later.
The read-only coordination head remained 38e33b92d94c68ce96c3c90715a6892daf056bcf.
The [final audit]($PHASE1/feet/source-motion/final-check.log) verified the source digests, prior evidence, event windows, controlled and failed comparisons, tests, reports and patch dependencies.

