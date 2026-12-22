# What happened to the planted leg

**Keep the [diagnostic replay](<Support study.html>) for inspection and reject it as a replacement for the original viewer.**
The runner's ankle followed a rolling stride, but the stationary kick rotated the supporting shoe almost flat.
Restoring that leg's own gait rotation through the same fixed-length solve greatly reduces its horizontal motion.
Over the 20 intervals with the shoe within 0.01 mm of the plane, the original material moved at least 10.6 mm and the restored material moved at most 1.0 mm on both sides.
These are bounds on the sampled geometry and no force was recorded.
The wrong-foot ball still changes direction with 10.46 or 10.34 mm of daylight between the triangles and the ball.
That fails the predeclared 5 mm contact check.
The next decision belongs to the collision geometry owner.

[Replay instructions and exact instants](REPLAY.md) include both failures, the moving strike and the wide miss.
[The 68-row comparison](stance-window.csv) shows both soles side by side at each step through release.
[The machine-readable summary](summary.json) includes both time windows, all 14 measured instants and the archived pressure check.
[Verification and source instructions](VERIFICATION.md) cover the complete patch, minimal change, input bytes and tests.
This is the measured single-runner Two-foot lab on base fa0d8af.
In a separate [archived pressure challenge](checks/pressure.log), all ten affected spans improved and geometric coverage rose from 290 to 294 of 294 samples.
The struck-shoe gap stayed unchanged at all 22 trusted impulses, including eleven existing gaps above zero.
There was no live match, browser, GPU run, new footage, new seed or new delivery in this study.
The previous [viewer, captures and handoff](../HANDOFF.md) remain intact.
Playback of this new file awaits hardware verification.

## First separate the four measurements

The virtual anchor, fitted collision markers, moving skin and weight on the ground answer different questions.
All lengths below are millimetres unless stated.
Every paired entry gives the right swing with left support first and the left swing with right support second.
Both are versions of the same fitted kick.

| Measurement | Original support | Stride support |
| --- | ---: | ---: |
| Fixed anchor, steps 75 to 106 | All 32 each | All 32 each |
| Lowest skin within 3 mm | All 32 each | All 32 each |
| Lowest skin within 0.01 mm | 21 of 32 each | 21 of 32 each |
| Best one-vertex box diagonal over the anchor | 96.334 / 96.827 | No common low vertex |
| Material travel lower bound, 3 mm band | 92.719 / 93.132 | 0.961 / 0.860 |
| Material travel upper bound, 3 mm band | 101.814 / 102.194 | 9.783 / 9.834 |
| Lower bound, step 91 to 92 only | 0.531 / 0.580 | 0.026 / 0.008 |
| Lower bound, steps 88 to 95 | 6.158 / 6.426 | 0.252 / 0.170 |
| Lower bound, steps 92 to 106 | 89.647 / 89.847 | 0.713 / 0.699 |
| Lower bound, allow even the upper shoe | 91.210 / 91.634 | 0.324 / 0.197 |
| Maximum recovered flat-base error | 94.909 / 95.211 | 0.671 / 0.701 |
| Maximum support toe error | 80.216 / 80.476 | 0.868 / 0.940 |
| Maximum support heel error | 83.874 / 84.206 | 1.048 / 1.096 |

The 258.3 ms interval spans 31 steps at 120 Hz.
Eight original vertices per boot stay low throughout.
The old statistic takes the smallest horizontal bounding-box diagonal of one such vertex.
It becomes undefined when the shoe rolls between studs.

The material test follows the [previous sole analysis](../../receipts/sole-notes.md).
For each adjacent pair of poses it allows any triangle material within the chosen height band at either end.
It clips edges at the plane, bounds horizontal displacements from below using a common direction, and takes the largest possible displacement for the upper limit.
It sums those limits across straight material chords, allowing the active point to change.
These numbers describe surface movement.
The path of a centre of pressure remains unknown.
The full interval still permits over 5 mm of movement.
A feasible low-vertex sequence costs 1.861 / 1.700 mm, but the smallest possible worst transfer between those sampled vertices spans 106.67 mm.
It does not identify a continuous load path.

## When was the foot actually low?

The [strict floor check](roll.json) separates the 3 mm tolerance from contact with an ideal plane.
At a numerical tolerance of 0.01 mm only steps 76 to 96 qualify on either side.
This costs 11 of 32 samples of strict coverage in both poses.
The other 11 chords contribute 82.693 / 82.546 mm of the original 3 mm lower bound.
The shoe already rises slightly during much of that movement.
Calling all 96 mm loaded sliding would be unjustified.

| Limits on low material in steps 76 to 96 at 0.01 mm | Right swing | Left swing |
| --- | ---: | ---: |
| Original, 120 Hz | 10.618 to 11.172 | 11.114 to 11.605 |
| Stride, 120 Hz | 0.804 to 0.992 | 0.595 to 0.759 |
| Original, 480 Hz | 10.687 to 11.110 | 11.166 to 11.552 |
| Stride, 480 Hz | 0.817 to 0.974 | 0.601 to 0.741 |

Even this short interval rules out a stationary pivot as the whole explanation for the original motion.
One of its 20 stride chords has no common vertex within the stricter tolerance at both ends.
The higher rates re-evaluate the same interpolation and add no physical observations.

The first rise above the strict tolerance after impact is at 97.
By 106 the lowest actual vertex behind the ankle is 52.93 / 53.06 mm up originally and 137.80 / 138.05 mm up with stride.
The baker's rear reference point is a different measurement at 71.20 / 71.36 and 181.15 / 181.45 mm.
The front of the actual shoe is still just 1.181 / 1.185 mm up in both.
The anchor releases before 107 and the lowest skin exceeds 3 mm at 108.
At the unscheduled later impulse it is about 28.4 mm above ground.

Weight and the material carrying it are unknown throughout.
The [separate force check](../../receipts/force-notes.md) used one runner from a [public OpenSim example](https://github.com/opensim-org/opensim-models/tree/d9b05d470b1a481c222372c85b75772faf8f7792/Pipelines/Hamner).
Its 3 mm marker proxy missed 71 of 216 loaded samples at 50 N and split all 14 complete loaded steps.
At 10 mm it missed one and gave 32 false alerts.
I used that owner's result as a warning about inferring load.
I did not repeat it or convert that runner's relative marker height into this mesh's clearance.

## Why the leg moved

The CMU capture mapping in `assets/footballer/capture.ts` uses Jog 16_36 and Kick 10_01, with Walk 16_47 and Sprint 143_01 available to the gait blend.
The existing `assets/footballer/bake.ts` and `src/body/controller.ts` already supply the orientation and lock conventions for the two phases.
The baker rolls over the heel and forefoot, allows toe flexion and encodes an unrolled flat reference.
The stationary kick has its own support orientation.
In `research/phase1/feet/feet.mjs` lines 46 to 62, the motor restores the entire ordinary opposite boot while retaining one shared set of animation weights.
The recorded Kick weight reaches one.
The viewer takes the measured horizontal ankle and clearance but derives ankle height from the mixed foot orientation and the skinned sole.
The ordinary rolling ankle advances under a shoe that has lost up to 40.77 / 40.95 degrees of rotation.
The discrepancy grows mainly after impact.

The [independent reconstruction](anchors.json) reproduced all 324 anchored boot samples on both legs, in 12 spans including four clipped edges.
The anchor lock moves the raw fitted base by at most 4.35 mm.
Stored yaw is essentially zero here and a separate 0.25 rad test checks that yaw is applied once.
The matched world controls gave no evidence of a scale, axis, unit or strike-time conversion error.
The ordinary ankle retains 11.81 / 12.77 mm of reach even before the existing pelvis drop.
The flatter sole instead requests an ankle up to 32.60 / 32.13 mm beyond the unlowered leg.
The original pose lowers the pelvis by up to 38.42 / 37.84 mm and reaches near full extension at steps 97 to 106.
The near-straight leg is a consequence of the height request.

The opt-in pose recovers ordinary blend weights from the runner's recorded speeds with the existing gait filter.
It retains the saved clock, root, phase, planted ankle, yaw and clearance.
The original animator supplies world Foot and local ToeBase rotations at the recorded endpoints.
Only the leg opposite the anatomical swing uses those rotations before the ordinary two-link solve.
Between keys it uses spherical interpolation at the recorded ankle cadence.
The shared pelvis stays exactly as before, including its earlier drop.
No ball, desired outcome or contact flag goes into this choice.
The base animator's default method still calls the original reach function.

The horizontal ankle changed by less than 0.000000004 mm.
Across 311,688 anchored world vertices, the corrected opposite boot agrees with the ordinary stride control and the untouched boot with the original to within 0.000002 mm.
A detached shoe at the fitted ankle still has a 0.839 / 0.701 mm lower bound and can dip about 0.62 mm below the plane.
That comparison isolates residual fitting and skin motion without claiming an exact physical slip floor.
The standing overlay explains the large extra motion.
Nothing establishes that the frozen recorded ankle itself needs changing.

## What still fails

The launch remains at step 24 and the requested toe impulse at 91.5293844997349, or 0.762744871 s.
The simulation uses tick 15, substep 1 and fraction 0.5293845.
The ball leaves at 14.77 m/s with the same trajectory.
Its centre is the saved bottom height plus 110 mm once.
The 55 mm swept boot marker is separate from the visible surface.

| At the measured event | Original | Stride |
| --- | ---: | ---: |
| Reference sphere gap, both | -0.0091 | -0.0091 |
| Reference triangle gap, both | -2.486 | -2.486 |
| Requested toe marker error, both | 2.963 | 2.963 |
| Opposite toe error at reference | 15.088 / 15.081 | 0.060 / 0.088 |
| Opposite heel error at reference | 3.668 / 3.810 | 0.051 / 0.032 |
| Wide miss triangle gap, both | +824.513 | +824.513 |
| Wrong-foot toe marker error | 39.769 / 39.280 | 0.674 / 0.692 |
| Wrong-foot triangle gap | -11.024 / -10.709 | +10.458 / +10.343 |

The wide case remains clear throughout its sampled path.
Negative gaps mean overlap.
The requested marker's endpoint chord error is 0.0243 mm, distinct from posing the rig at the exact fraction.
Peak exit braking remains **158.053 / 159.420 m/s^2**, above the **130 m/s^2** lab warning.
The original heel clearance near 1.37 mm and repeat overlap near 12.77 mm also remain.

At tick 18, substep 3, the opposite toe changes the ball at 111.71229444657311 / 111.71034812435529 steps.
[The decomposition](collision.json) gives a directional visible extent of 44.264 / 44.361 mm from the posed marker toward the ball versus 55 mm for the collision model.
The resulting shape term is +10.736 / +10.639 mm, while the radial marker term is only -0.274 / -0.292 mm.
Even a translation by the full marker error would leave at least 9.785 / 9.651 mm clear.
The requested toe's effective extent is 58.034 mm.
A single radius adjustment would move the two comparisons in conflicting directions.

The five-step window, split at the impulse, remains clear by at least 10.008 / 9.878 mm on 120 Hz piecewise linear relative triangle chords and 10.457 / 10.342 mm at 1920 Hz.
These limits do not certify arbitrary continuous rotational curves.
[The indexed witnesses](contact-witness.json) preserve the faces, neighbouring keys, skin weights, bind points, bone matrices and ball.
The [Python check](checks/contacts.log) reconstructed 252 world points to within 4.5e-13 mm and verified each saved closest point on its triangle.
The headless Three search selected the closest triangle over the whole boot.

**Next decision for the geometry owner**

Test the swept collision geometry against these exact opposite toes, the requested toes, heel and fraction-zero repeated contacts.
Keep the same recorded motion and the missed delivery as controls.
Check the resulting collisions independently before revisiting a motion-generator change.
No display offset, ankle compensation, added speed or rewritten ball was used here.

## Review locally

The isolated checkout is `$EXPERIMENT_CHECKOUT`.
HEAD remained `fa0d8af952a83b95c6d4e3617247448be6d6aa90` on `t3/football-20-watch-the-moving-strike-on`.
The work is local and uncommitted.
Only `src/body/animation.ts` and `research/phase1/stance/` extend the earlier lab.
The branch and original index were preserved.
The [coordination check](checks/coordination.log) was read-only.

Use the [complete patch](stance.patch) on the reviewed base, or the [full increment](stance-increment.patch) after the earlier viewer.
The alternative [three-file increment](stance-core.patch) exercises only the original placement method, optional gait track and seven direct checks.
The [strict audit](checks/patches-final.log) verified all three routes.
The [scoped suite](checks/regress-final.log) passed 42 tests and project TypeScript.
The [control probe](checks/portable-controls.log) exercised 28 event addresses in Node with the renderer disconnected.
It found no sample, centre or triangle-gap differences.
The [verification guide](VERIFICATION.md) gives the build and check commands, held-out results, joint speeds, failed experiments and references.
The [feedback array](feedback.json) includes all 22 records.

For a focused integration check, use the following commands from this checkout under a separate allocation.
They check a minimal dependency set and independently verify the saved closest faces.

```sh
S="$HOME/Downloads/Football-phase1/skinned/stance"
bash "$S/run.sh" core bash "$S/core-only.sh"
bash "$S/run.sh" faces python3 -B research/phase1/stance/contacts-check.py "$S/inputs/traces.json.gz" "$S/contact-witness.json"
```

The study began at 09:11:21 UTC on 22 December 2026 and the 70 minute limit ends at 10:21:21 UTC.
All active checks ran serially under the shared low-priority limiter with a 34 second job limit.
The [resource ledger](cpu.jsonl) gives measured CPU, duration, failures and charges per job.
The [checksum list](SHA256SUMS) covers the static handoff, source patches, replay, measurements and frozen inputs.

Through the [preflight audit](checks/preflight-package.log), the first 82 admitted jobs charged 74.542 seconds under the 95 CPU second allocation.
The longest active job lasted 5.283 seconds.
Final checksum checks are charged separately in the same ledger.
The [last fresh rebuild](checks/portable-rebuild.log) produced byte-identical HTML and repeated the control check against that new file.
All 27 files identified by the original delivery manifest remained byte-identical.
