# Timing 17. The runner can choose when to swing

Advance to a controlled two-player lab only.
On the independent broader challenge the player achieved a supported first strike on both feet in 26 of 96 mirrored starts, compared with 7 for a fixed launch.
That is 19 paired gains and no losses.
On the ordinary final starts the result was 50 of 64 versus 44, with seven gains and one loss.
The longer support check fell from 44 to 29 of 128 final side-specific trials.
No gameplay or default motor change is proposed.

[See the first action, a matched miss, a gain and the loss](TRACES.md).
[All counts, drift and speed measurements](MEASUREMENTS.md), [all 1,332 arm exits](all-exits.csv), [the decision rule](PLAN.md), [feedback](feedback.json) and [the gate receipt](gate.json) are saved here.

## Why this is a timing result

The original feet code built a complete motion before it stepped the ball.
The focused change interleaves those same mechanical steps with a private sensor adapter.
The preceding physical interval finishes before each decision.
The next six 120 Hz intervals have not been generated when the 20 Hz decision is made.
One go can be accepted or refused by the original gait rule.
The ball never steers the foot and no later observation can reschedule the action.

The [60-line controller]($EXPERIMENT_CHECKOUT/research/phase1/timing/policy.mjs) sees delivered XY positions and ages, the player's own gait and pace and an intended leg.
It estimates velocity from two observations, uses the existing rolling forecast and checks whether the fitted toe can meet a ground pass.
When deciding whether to wait it also checks for a further 50 ms of predicted support.
Neither a launch tick nor a seed, label, true ball velocity, occluder, future pose, future ball or impact flag enters the controller.
The runner can wait or decline, with a separately recorded 650 ms limit on undecided trials.
The no-swing and tick-4 arms receive the same private observations through the common decision and pre-impact interval.
Every root sample, gait phase and non-striking boot was checked against stride.
Raw velocities, normals, incident and outgoing states and the unused part of each step were checked with the original impact law.

The [B-Human walk-kick reference](https://docs.b-human.de/coderelease2024/motion/motion-walkkickengine/) motivated testing phase and relative ball position before deciding to commit.
The [local-phase example](https://github.com/sebastianstarke/AI4Animation/blob/master/AI4Animation/SIGGRAPH_2020/ReadMe.md) and [feet handoff](../feet/follow-through/HANDOFF.md) motivated retaining separate support and drive clocks.
The [SMGDiff paper](https://openaccess.thecvf.com/content/ICCV2025/papers/Yang_SMGDiff_Soccer_Motion_Generation_using_Diffusion_Probabilistic_Models_ICCV_2025_paper.pdf) was a reason to keep after-the-event ball changes out of initiation.
These external design references came from the supplied [source notes](../SOURCES.md).
They were not independently browsed and no external code or constants were imported.
The repository's [timing history]($EXPERIMENT_CHECKOUT/research/experiments/README.md) prompted the separate earlier-evidence test and reporting of both gains and losses.

## Baselines and selection

Before editing the pilot, all 18 digests and all 594 archived repeat comparisons matched.
The old broader group had 28 raw scheduled successes, 26 launched successes and 22 with material support.
Stride had six raw transfers and no launched strike.
The [original replay](baseline.txt) and [replay after adding the boundary](parity.txt) agree on all group digests.
The old schedules were only used for parity.
The new common clock always requests once at 200 ms regardless of which delivery came in.

The [reservation check](reservations.txt) found no conflict in the reviewed snapshot, local exchange or ten shared holdout ranges.
Timing owned 9867000-9867999.
Each draw used an independent repository generator followed by a matched left and right run.
Controls and both development sets informed selection.
All ranges used here are now replay data.
The [selection](selection.md) and [35 source and five external fingerprints](freeze.json) were fixed at 07:01:11 UTC before opening validation, final or broader starts.

| Round | One change | Ordinary credit of 96 | Wider credit of 96 | Ordinary gains / losses vs fixed | Wider gains / losses vs fixed |
| --- | --- | ---: | ---: | ---: | ---: |
| Fixed | Request at tick 4 | 69 | 8 | 0 / 0 | 0 / 0 |
| 1 | Choose the closest forecast tick | 34 | 10 | 2 / 37 | 6 / 4 |
| 2 | Admit a drive interval using toe speed | 42 | 20 | 2 / 29 | 12 / 0 |
| 3 | Reserve support before waiting one more tick | 66 | 26 | 9 / 12 | 18 / 0 |
| 4 | Estimate the moving toe's lane and combined radii | 78 | 26 | 9 / 0 | 18 / 0 |

The fourth choice recovered twelve ordinary successes but added four wider failed activations versus round 3.
It won on total development credit, 104 of 192.
No post-freeze result selected or modified the controller.

## Independent results

Credit requires the entire feet transfer test, an executed swing on the intended toe and an opposing anchored material point within the pilot's tolerances at impact.
The [measurement record](MEASUREMENTS.md) distinguishes all other cases.
The gate required at least three percentage points net in fully successful mirrored pairs on both independent groups, a net gain over all raw stride passes, no increase in failed activations or unsupported launched hits, several credited launch ticks and the causal, repeat and negative checks.

| Group | Stride raw | Fixed credit | Chosen credit | Chosen gains / losses vs fixed | Chosen go / decline | Failed go fixed / chosen | Unsupported launched hits fixed / chosen |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Named controls](frozen/controls.json) | 2 | 26 | 20 of 60 | 2 / 8 | 30 / 30 | 34 / 10 | 7 / 2 |
| [Validation](frozen/validation.json) | 8 | 44 | 46 of 64 | 2 / 0 | 64 / 0 | 20 / 18 | 16 / 16 |
| [Final](frozen/final.json) | 7 | 88 | 100 of 128 | 14 / 2 | 122 / 6 | 40 / 22 | 20 / 16 |
| [Broader](frozen/broad.json) | 6 | 14 | 52 of 192 | 38 / 0 | 88 / 104 | 178 / 36 | 34 / 24 |

Of 38 broader gains, 32 came from selecting a slot the fixed motor request missed because of its phase.
Both arms used the same original admission check.
The broader result still leaves 140 of 192 attempts without credit, including 104 declines.
On ordinary final starts the chosen policy had four launched first hits with no anchor versus two fixed, even as the combined unsupported count fell.
The longer material screen had zero gains and 15 losses on final and 23 gains and no losses on broader.
All 15 final regressions came from a later request on the same anchor, with contact a median 28.3 ms later and material movement increasing from 2.27 to 9.89 mm.
See [the exact losses](support-loss.json).
All credited final and broader strikes exceeded the pilot's 130 m/s^2 exit-braking warning.
Ordinary stride also exceeds that warning.
Load, torque, recoil and sustained support remain unresolved.

## Evidence and controls

On the right reference the runner saw the ball at (4.240, 0.230) m at time zero.
It waited four decisions and committed at 0.200 s with root X = -0.016 m.
The predicted meeting was at 0.765 s and (2.164, 0.230) m.
The right toe struck at 0.762745 s at tick 15, substep 1, fraction 0.5293845.
The opposite support passed at 0.531 mm over impact and failed at 6.180 mm over the longer span.
The right boot replanted at 1.025 s.
Changing the pass at 0.400 s gave a 1.053 m miss with identical decisions, boots and next step.
Hiding it without changing it preserved the strike.

There were no go decisions on 12 clear negatives across never-seen, one-position, concealed-speed, wide, moving-away and overlead controls.
All ten failed chosen activations on the named cases remain in [controls.csv](controls.csv).
They include both legs on a high ball, the slow approach, a weak exit and two late changes.
The planar tracker cannot observe height.
The control suite had eight losses against fixed because the clock still hit when evidence was hidden, sparse, lost or severely delayed.
Both directions of a diagonal pass crossing the runner were exercised.
A wrong lane still allowed an ordinary opposite-foot deflection.
A genuine broader launch missed by 16 mm.
The [exceptions](exceptions.txt) also preserve a first heel, repeated contacts and a 16-impulse stride following a decline.

A [post-freeze diagnosis](audit-plan.md) held current XY and gait constant but removed the first four images.
At 200 ms, 57 of 95 still-open final attempts and 12 of 114 broader attempts changed from go to wait.
This establishes use of history in the decision.
With 300 ms transport delay, success fell from 100 to 2 of 128 final attempts and from 58 to 10 of 192 broader attempts relative to clear sight.
See [final latency](latency-final.json) and [broader latency](latency-broad.json).
Even on ordinary starts this remains one straight run, exact visible XY, a calibrated starting phase distribution and a single direction.
There has been no test of a second player, running turns, full match transfer or rendering.

## Use the evidence and patch

The assigned [checkout]($EXPERIMENT_CHECKOUT) is on t3/football-17-choose-when-to-strike-a at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Use [timing.patch](timing.patch) alone on that clean base.
It includes the feet prerequisite, including its pure extraction in src/body/controller.ts.
Alternatively apply [the frozen feet patch](../feet/follow-through/feet.patch) and then [timing-increment.patch](timing-increment.patch).
Do not stack the full patch over either of those.
The increment adds nine files under research/phase1/timing and modifies only the lab loop in research/phase1/feet/feet.mjs.
Both routes reconstructed identical bytes for all 20 files in [private-index checks](patch-check.txt).
The supplied checkout already has the experimental edits and has no staged changes.
Shared dependencies, the user's original checkout, the pre-existing .entire directory and remote branches were left alone.
No browser, install, subagent, push, commit or publication was used.
The [last coordination read](coordination-final.txt) matched 38e33b92d94c68ce96c3c90715a6892daf056bcf with no timing or broadcast order outstanding.

Use [the event stream](frozen/events.jsonl.gz) for 10,123 local events across all 1,332 arm paths.
The [main paths](frozen/segments.jsonl.gz) and [failure paths](frozen/edge-segments.jsonl.gz) store two seconds of both toes, heels, anchors and independent ball states, including spin.
The [main index](frozen/segments.json) and [failure index](frozen/edge-segments.json) identify the exact records.
[Main](port-verification.txt) and [exception](edge-verification.txt) replay reconstructed 10,080 physical intervals, 66 impacts and eight contact-free paths.
The [source readme]($EXPERIMENT_CHECKOUT/research/phase1/timing/README.md) explains coordinates, fields and portable commands.

## Recheck on this Mac

Run one command at a time from the assigned checkout.
The wrapper uses agent-process with a 38 second deadline, the shared single-slot limiter and one Node worker.
The import hook resolves only the existing read-only Three.js package.
The following checks do not overwrite frozen data.

    O=$PHASE1/timing
    L=research/phase1/timing
    "$O/job" python3 "$O/freeze.py"
    "$O/run" "$O/baseline.mjs" --after
    "$O/run" --test --test-concurrency=1 --test-isolation=none "$L/timing.test.mjs" research/phase1/feet/feet.test.mjs research/phase1/feet/export.test.mjs tests/body.test.ts tests/small-movement.test.ts
    "$O/run" "$O/replay-round.mjs" 4
    "$O/run" "$O/verify.mjs" controls
    "$O/run" "$O/verify.mjs" validation
    "$O/run" "$O/verify.mjs" final
    "$O/run" "$O/verify.mjs" broad
    "$O/run" "$L/gate.mjs" "$O/frozen"
    "$O/run" "$O/verify.mjs" port
    "$O/run" "$O/verify.mjs" edges
    "$O/job" python3 "$O/package.py" --verify

Use 1, 2 or 3 instead of 4 to replay rejected policies in memory.
All 1,008 development and control rows across the four rounds matched their saved summaries and decisions.
[43 targeted tests](tests.txt) and the [strict controller check](controller-types.txt) passed.
All 1,332 frozen repeats matched, and a separate regeneration matched each saved summary and decompressed row file byte for byte.
See [check corrections](CORRECTIONS.md) for the failing test fixture, helper import, wrapper-order check and rounding corrections.
The frozen decision and score did not change.
The [resource log](compute.jsonl) includes negative checks and failed helpers.
The work started 2026-12-22 at 06:43:59 UTC and the handoff was checked around 07:19 UTC, about 35 of the allowed 85 minutes.
Through the first successful table check the charge was 49.076 s of 140 CPU seconds, counting the larger of child CPU and elapsed time per admitted payload.
The longest measured payload lasted 3.203 s or less.
Waiting for the shared slot is outside the payload and within the 38 s process deadline.
The [final receipt](RESULT.json) contains the exact check time, summary and digests of the two patches and stored evidence.

## Next decision

Use the same arrival twice against a single moving opponent, first a narrow miss and then a changed delivery after commitment.
Pass both achieved boots from both players into one ordered sweep and recompute the remaining ball motion after the earliest event.
Preserve the original chord velocity when using a shortened interval.
Never use the archived impact time, ball exit or a separate swing-speed boost to force contact.
Require the paired comparison to retain the longer support check and expose zero-fraction repeats before considering a match experiment.
