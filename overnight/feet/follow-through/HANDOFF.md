# Feet 11 - a moving strike and a matched miss

Keep this as a headless lab result.
Both anatomical toes reached a moving ball and the player travelled another 1.404 m in half a second on the reference run.
The same body missed a ball one metre wider by 823 mm.
The selected return reduced braking but gained no qualifying contacts over the prior plant method.
Among 96 broader trials, 26 contained a qualifying launched swing, 22 passed the support check over impact and 12 passed over 58.3 ms.
All 26 exceeded the prior 130 m/s^2 exit braking warning.
A match integration would be premature.

## Inspect the recordings

Open the [standalone inspection]($PHASE1/feet/follow-through/inspection.html) locally.
The 216 KiB page opens paused at the fractional strike and has no external dependencies.
Use -1 and +1 for the adjacent 120 Hz samples or scrub both views together.
Change the anatomical leg or compare the same runner against the wide miss, an opposite-lane touch, an inward heel contact, a late unsupported arrival or an early repeat.
Use Full paths to follow the ball beyond the close view.
Peak braking and Return to stride jump to measured samples.
The plot uses raw successive toe velocities.
No invented torso or ball-target adjustment is used.
Ankle, heel, toe, plant and projected root come from the sampled path.

[Right.csv]($PHASE1/feet/follow-through/Right.csv) and [Left.csv]($PHASE1/feet/follow-through/Left.csv) each contain 241 regular samples and one fractional impact row for the paired hit and miss.
Drawing precision is 0.1 mm.
[traces.json.gz]($PHASE1/feet/follow-through/traces.json.gz) keeps full precision for both sets of frames, all 12 ball paths, hit records, inputs, metrics and future rig posing.
The archive stores bottom clearance in ball.position.z.
The viewer and CSVs add 0.11 m to plot the centre.
The player is home-8 facing +X with right at +Y and height at +Z.
The left Kick is the existing anatomical mirror of the fitted right clip.
These are not two independent human captures.
The [lab readme]($EXPERIMENT_CHECKOUT/research/phase1/feet/README.md) documents the archive, units and rig adapter.

[exceptions.csv]($PHASE1/feet/follow-through/exceptions.csv) keeps short 120 Hz windows around four revealing broader cases.
The contact column refers to the interval starting at that row.
The corresponding tick, substep, actual contact fraction, velocities, positions and normal are in [fresh.json]($PHASE1/feet/follow-through/fresh.json).
For 9861802 Right the opposite toe arrives about 451 ms after launch with the requested boot still 648 mm clear.
For 9861812 Left the primary rule passes but the sole moves more than 14 mm across the hit.
For 9861834 Left a declined swing leaves a wrong-foot deflection and 17 impulses.
For 9861840 Right later contact shifts from toe to heel.
The last two failures retain the overlaps.

## What was compared

The [first plan]($PHASE1/feet/follow-through/../PLAN.md), [follow-through plan]($PHASE1/feet/follow-through/PLAN.md), [trial log]($PHASE1/feet/follow-through/feedback.json), [selection]($PHASE1/feet/follow-through/selection.md) and [source fingerprints]($PHASE1/feet/follow-through/frozen.sha256) record the decisions and failures.
The original handoff, patch and measurements in the parent folder are unchanged.
Use this cycle's complete patch alone.

The unmodified Body Lab waits 433 ms for a 2.8 m/s runner to stop and first strikes at 993 ms with zero root speed.
The stationary control hits at 548 ms.
Those openings demonstrate the waiting rule.
The paired control in the table is actual running stride over each identical delivery.
The stock match path also differs because it currently uses one planar boot and a prepared swing scalar.

The lab uses the match motor, one 20 Hz straight-ahead request held over six physics steps, the ordinary gait clock and the existing fitted boot tracks.
Only self cadence and the requested leg and time enter the launch test.
No ball state, seed, planned meeting location or future outcome enters movement.
The non-striking leg retains its usual gait and stance locks.
The ball uses the earliest 3D toe or heel crossing, actual world-space boot displacement divided by DT, standard impact, then the remaining ball motion.
Root speed is already in that displacement.
There is no added impulse, snap, score bonus or planned success.
All 198 paired runs had identical roots, gait phases and non-striking boot states to ordinary stride at all recorded samples.

## Four additional attempts and selection

Every variant kept the original 8/30 qualifying touches and 6 clean misses.
Every variant and both controls scored 0/24 in the additional development challenge.
The challenge was used for selection only.
The two later groups stayed unopened until the selected source was fingerprinted.

| Return method | Original peak exit braking in m/s^2 | Original final velocity error in m/s | Changed next plant times out of 30 | Challenge maximum exit velocity jump in m/s |
| --- | ---: | ---: | ---: | ---: |
| Prior cubic plant | 206.715 | 0.2489 | 2 | 2.2873 |
| 6. Quintic over 0.60-0.80 s | 176.368 | 0.0334 | 2 | 2.2873 |
| 7. Start 50 ms earlier | 173.362 | 0.0173 | 2 | 2.3556 |
| 8. End at predicted landing | 146.596 | 0.0031 | 22 | 2.3477 |
| 9. Predict with six-step mean cadence | 158.343 | 0.0242 | 0 | 2.3889 |

Round 8 looked best on original peak braking but altered 22 replant times and rejoined as late as 1.183 s on the reference.
Round 9 recovered the original replant times while worsening the challenge exit jump.
The predeclared exit-jump rule selected round 6.
It reduced challenge peak exit braking from 198.332 to 169.936 m/s^2 but also traded two rapid repeats for two first heel contacts.
See round6.json through round9.json, dev-comparison.json and challenge-comparison.json in this folder.

## Frozen result

Each start is mirrored.
The two sides are paired observations and should not be counted as independent draws.
The original gate requires the first touch to use the requested toe within eight physics steps of 0.55 s after the request, hold the opposite anchor at both endpoints, meet speed, geometry and direction checks, avoid another touch for 100 ms and travel at least 0.5 m in the next half second without stopping.
A qualifying incidental touch after a rejected launch is counted separately from a driven strike.

| Group | Starts | Runs | Stride | Prior plant | Quintic | Paired gains / losses vs stride | Launched / qualified after launch | Mirrored driven pairs | Exact repeats |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Original]($PHASE1/feet/follow-through/dev.json) | 15 | 30 | 0 | 8 | 8 | 8 / 0 | 24 / 8 | 4 | 90 / 90 |
| [Challenge]($PHASE1/feet/follow-through/challenge.json) | 12 | 24 | 0 | 0 | 0 | 0 / 0 | 12 / 0 | 0 | 72 / 72 |
| [Validation]($PHASE1/feet/follow-through/validation.json) | 24 | 48 | 6 | 38 | 38 | 32 / 0 | 42 / 36 | 18 | 144 / 144 |
| [Broader]($PHASE1/feet/follow-through/fresh.json) | 48 | 96 | 6 | 28 | 28 | 22 / 0 | 52 / 26 | 13 | 288 / 288 |

There were zero paired gains and zero paired losses against the prior plant method in every group.
The full primary scores include two passive successes in each independent group.
All 594 repeated arm traces and all 594 metric records matched exactly, including 432 of each on the unseen groups.
The same complete groups were then regenerated from the frozen sources and matched the saved JSON.
The original lab gate against stride passes.
This is a demonstration of execution under a scheduled launch with no perception, opponent or decision evaluation.
The challenge scores and limited support rule out a claim of general reception skill.

The four original successful pairs were reference, launch one decision earlier, launch one decision later and incoming speed raised from 3.2 to 4.2 m/s.
Moving launch by three decisions in either direction led to declined swings and ordinary touches that failed.
The inward angle of -0.08 radians struck a heel and +0.08 produced a weak or wide exit.
The higher and wider deliveries missed.
The slower delivery was late and unsupported.
All 22 original failures and all 68 broader failures still travelled at least half a metre in the following half second.

| Group | Misses | Wrong side | Heels first | Unsupported | Off time | Rapid repeats | Total impulses |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 6 | 2 | 2 | 6 | 8 | 2 | 26 |
| Challenge | 12 | 2 | 2 | 2 | 8 | 2 | 14 |
| Validation | 2 | 0 | 0 | 0 | 6 | 2 | 66 |
| Broader | 34 | 6 | 0 | 16 | 22 | 6 | 97 |

Failure labels overlap.
All six broader wrong-foot first hits were also wrong-foot first hits in ordinary stride.
Four followed a declined launch, two a launched swing and all six lacked opposite support.
The requested boot was 575 to 655 mm from contact in those six cases.
Changing only the return cannot place that foot in the arrival lane.

## Impact, stance and recovery

On both reference sides the toe first struck at 0.762744871 s, 562.745 ms after the request, tick 15, substep 1, fraction 0.5293845.
The root moved at 2.83785 m/s on this interval.
The right boot velocities in world X, Y and Z around the strike were as follows.

| Measured interval | X in m/s | Y in m/s | Z in m/s |
| --- | ---: | ---: | ---: |
| Previous | 10.071 | -0.186 | 0.222 |
| Impact | 9.498 | -0.420 | 2.424 |
| Next | 8.733 | -0.498 | 2.508 |

The left boot reverses the lateral component.
The right incoming ball was (-2.359, 0, 0) m/s and left the right boot at (13.887, -1.476, 4.797) m/s.
The signed gap was -0.0091 mm.
The model's instantaneous velocity is the derivative of the swept chord.
Both one-sided derivatives inside a chord agree, while a touch at a sample boundary can have different incoming and outgoing boot velocities.
For example, the early repeat on step 83 has forward derivatives 8.051 and 8.618 m/s.
The law uses the new chord for a zero-fraction hit.
Every hit was reconstructed from the endpoints and checked against the actual impulse and unused part of the time step.
These are simulated velocities and they do not establish the unobserved human movement between samples.
The [Nunome et al. study](https://pubmed.ncbi.nlm.nih.gov/16368610/) on sampling and smoothing informed the choice to keep adjacent intervals intact.
The [JSME trapping study](https://www.jstage.jst.go.jp/article/jsmeshd/2017/0/2017_B-15/_article/-char/en) informed the closing-speed diagnostic.
It provides no calibration for changing the current effective mass or granting a skill bonus.

The 17-sample reference toe RMS deviation from the fitted local Kick path was 0.853 mm right and 0.867 mm left.
The reference anchor persisted for 258.3 ms.
Marker movement within 50 ms was 2.012 and 2.112 mm.
Over the entire plant, the right-strike support toe travelled up to 25.1 mm from its first position and the heel up to 114.0 mm as the boot rolled.
The [local phase example](https://github.com/sebastianstarke/AI4Animation/blob/master/AI4Animation/SIGGRAPH_2020/ReadMe.md) motivated checking support and the moving leg on different phases.
No learned model or external animation was used.

The rig audit poses the existing skinned boots via Animator with its normal leg IK and sole-height handling.
There is no target ball or explicit contact correction and the rig never drives physics.
The test requires a held gait anchor and at least one common material vertex within 3 mm of ground, with a horizontal bounding-box diagonal no larger than 5 mm.
The hit interval is sampled at k and k+1 and the longer interval runs from k-3 to k+4.
The two reference contact intervals passed at 0.531 and 0.581 mm, but their longer spans measured 6.180 and 6.449 mm.
The striking rig marker and simulated marker differed by 0.024 mm and 0.0048 m/s at the reference hit.
Across driven successes the worst marker errors were 0.148 mm and 0.0424 m/s for validation and 0.046 mm and 0.0154 m/s for the broader group.
The simple ankle reach screen found no excess, but both feet could be unplanted for up to 200 ms in broader runs.
These geometric checks cannot establish bearing force, joint torque, balance, impact recoil or continuous sole contact.

| Group | Driven successes | Material check over hit | Over 58.3 ms | Also unchanged replant and exact return by 0.80 s | Peak exit braking prior / selected in m/s^2 | Final velocity error prior / selected in m/s |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | 8 | 8 | 4 | 4 | 206.715 / 176.368 | 0.2489 / 0.0334 |
| Challenge | 0 | 0 | 0 | 0 | 198.332 / 169.936 | 0.2405 / 0.0323 |
| Validation | 36 | 32 | 16 | 16 | 209.458 / 180.825 | 0.2572 / 0.0345 |
| Broader | 26 | 22 | 12 | 10 | 212.422 / 200.947 | 0.2639 / 0.0354 |

The joint support and replant count is an explanatory intersection computed after freeze.
It is separate from the original gate.
Velocity error is the largest ankle, heel or toe residual velocity over the final interval that returns to ordinary stride.
A small final error can hide an earlier difference.
Fourteen of the 26 broader driven successes retained up to 3.34 mm of marker displacement at the end of the blend and the latest exact rejoin among them was 1.15 s.
Every run eventually matched the ordinary moving markers through the end of its two-second trace.
The largest full-run toe velocity jump was 2.844 m/s per step in the broader set, identical to ordinary stride.
The selected maximum jump during the exit was 2.287 m/s against 1.753 m/s for ordinary stride.
Broader whole-run braking reached 209.193 m/s^2 and toe speed reached 12.296 m/s.
Twelve broader attempts exceeded the 12 m/s speed warning and 64 exceeded the 130 m/s^2 exit braking warning, including every driven success.
These are project warning scales, and ordinary running also exceeds the braking scale.
There is no evidence that all returns are physically smooth.

Absolute first-contact gaps stayed below 0.01 mm.
The one-earliest-hit-per-step Body Lab convention allows later zero-fraction impulses after overlap.
In the broader group 62 attempts with contact produced 97 impulses, 28 at fraction zero.
The largest later overlap was 77.206 mm.
Validation had 66 impulses versus 64 for the earlier plant method.
There were no later touches in any qualifying driven trial.
The [diagnostics]($PHASE1/feet/follow-through/diagnostics.json) and [audit]($PHASE1/feet/follow-through/audit.json) retain failures and the associated counts.

## Patch, checks and cost

The isolated [worktree]($EXPERIMENT_CHECKOUT) is on t3/football-11-actual-moving-feet-and-first at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Remote coordination remained at 38e33b92d94c68ce96c3c90715a6892daf056bcf with no open feet order.
The [combined patch]($PHASE1/feet/follow-through/feet.patch) includes the ten files under research/phase1/feet and only the pure firstBootCrossing extraction in [controller.ts]($EXPERIMENT_CHECKOUT/src/body/controller.ts:209).
The match motor, match contacts, match rules, default gameplay and shared dependencies are unchanged.
There were no installs, commits, remote writes, subagents, browser sessions, GPU jobs or training.

[Patch checks]($PHASE1/feet/follow-through/patch-check.txt) passed a reverse check on the tested files, a forward whitespace check on a private clean index at the assigned base and byte equality after reconstructing all 11 files from the patch.
The patch has 68111 bytes and SHA-256 3a0118596ed1c6371522a02dba4c9dc96265e4de3badd937fa5d2fd2668976e5.
[All 28 targeted tests]($PHASE1/feet/follow-through/final-tests.txt) passed, including the original Body Lab parity digest across 54 openings, 12960 worlds and 60 contacts.
The focused strict controller [type check]($PHASE1/feet/follow-through/type-check.txt) also passed.
[Full verification]($PHASE1/feet/follow-through/verification.txt) confirmed all 18 frozen source and data digests, the unchanged stock baseline, identical group JSON, the archived data and exact reconstruction of the inspection page.
The viewer tests exercised inline controls and generated SVG strings in a Node VM.
They caught and fixed an incorrect interpolated root speed and lost anchor identity after JSON reload.
No browser layout, human visual review, full build, match suite or live match transfer was attempted.

[Compute records]($PHASE1/feet/follow-through/compute.jsonl) contain 26 jobs under the low-priority one-slot limiter on Node 26.15.0, macOS arm64.
The cycle began at 06:03:21 UTC on 2026-12-22.
The final measurement ended at 06:38:15 UTC, about 35 minutes into the 50-minute wall budget.
Summed measured child process CPU was 14.139 s and timed command wall was 15.218 s, including negative checks and a corrected local import failure.
One grouped shell audit reported only 0.048 CPU s for 1.106 wall s, so the raw sum may omit descendant CPU.
Charging the larger of elapsed and reported CPU for every job gives 15.534 s against a 75 CPU s budget.
The independent verification process measured 1.965 CPU s, including 0.411 s for validation and 0.704 s for the broader group with all three arms and exact repeats.
These are isolated lab costs and do not establish 22-player throughput.

## Reproduction and next test

To verify the saved experiment on this Mac without installing anything or restoring the temporary link, run the following single command.

    ~/.local/bin/agent-process run --name phase1-feet-replay --ttl 600 -- python3 $PHASE1/slot.py node --single-threaded $PHASE1/feet/follow-through/verify-local.mjs

This [local verifier]($PHASE1/feet/follow-through/verify-local.mjs) runs against the assigned checkout and resolves only Three.js and its add-ons through the already installed shared project package.
An initial bare-package-only lookup missed the mesh simplifier add-on.
The corrected [clean verification]($PHASE1/feet/follow-through/verification-no-link.txt) matched the archived trajectories, HTML, baseline and all 594 repeat comparisons after removing the temporary dependency link.
The installed package was read-only throughout.

For the portable patch, run from the assigned repository root with its usual dependencies.
The following commands show the individual payloads.
Use the shared limiter for each while the low-load rule applies.

    OUT=$PHASE1/feet/follow-through
    LAB=research/phase1/feet
    node --single-threaded "$LAB/baseline.mjs"
    node --single-threaded "$LAB/run.mjs" quintic dev --repeat
    node --single-threaded "$LAB/run.mjs" quintic challenge --repeat
    node --single-threaded "$LAB/run.mjs" quintic validation --repeat
    node --single-threaded "$LAB/run.mjs" quintic fresh --repeat
    node --single-threaded "$LAB/export.mjs" artifacts/feet
    node --single-threaded --test --test-isolation=none --test-concurrency=1 "$LAB/feet.test.mjs" "$LAB/export.test.mjs" tests/body.test.ts
    node --single-threaded "$OUT/verify.mjs"
    node --single-threaded node_modules/typescript/bin/tsc --noEmit --skipLibCheck --strict --allowImportingTsExtensions --moduleResolution bundler --module esnext --target es2023 --erasableSyntaxOnly --types node src/body/controller.ts

Use longer, landing or cadence instead of quintic on the development groups to replay the rejected return methods.
The scripts compare.mjs, audit.mjs, diagnose.mjs, verify.mjs and package.py in this evidence folder record the comparisons, retained diagnostics and patch checks.
All used seed ranges are now development evidence for any further work.

Next test one observation-driven preparation step against fixed launch and no launch on new starts.
Give all arms the same delayed ball observation and vary delivery after commitment.
Check both possible feet and the prospective support interval before launch.
Measure losses as well as gains, the unchanged late miss, sole travel, replant timing and repeat contacts.
The [B-Human walk-kick reference](https://docs.b-human.de/coderelease2024/motion/motion-walkkickengine/) suggests this feasibility question without supplying human motion constants.

Only after those checks should an opt-in match experiment carry both achieved boot segments per player and side from [motor output]($EXPERIMENT_CHECKOUT/src/small-match/engine.ts:149) into the [existing ball-step race]($EXPERIMENT_CHECKOUT/src/small-match/rules/contact.ts:125).
Preserve actual ankle recovery, post clearance, restart eligibility, simultaneous groups, cancellations, recoil, spent state and referee order.
Retest the remaining interval after an impact with the velocity of the original segment or a correctly retimed residual segment.
Dividing a truncated displacement by the entire DT would give the wrong velocity.
Never add a second swing scalar to the achieved world motion.
