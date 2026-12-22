# Two moving players and one free ball

## Decision

Keep this as a local diagnostic and replicate the comparison with a clock subject to the same opportunity to wait for support.
**Private timing earned 13 of 64 mirrored clearances versus 9 for a fixed request.**
All four additional successes came when the motor refused the 0.20 s command and admitted the private request at 0.25 s.
When both requests launched, the score tied at 8 each on 27 ordinary starts and 1 each on 16 wider starts.
The data establish a difference against that specific clock.
They cannot separate the value of private sight from the value of waiting for an admissible gait.
The gate passes only for replication.

**The one-event step fails on an independently held-out encounter.**
On 9868816 both players can reach the delivery in isolation.
B strikes before A by the frozen rule.
A's toe is 0.271 mm clear then enters the deflection about 51 microseconds later, still within step 86.
The next reported impulse is 29.280 mm inside.
There is no credible second touch or winner on that continuation.
The [one-step data](solver-witness.json) and [failure guide](FAULTS.md) give a compact solver regression, a reversed order, a failure that never exceeds 2 mm, and the original 9867857 challenge.
No extra impulse or corrective pose was introduced.

## Start here

- For the replay owner, read [the camera deadline note](VIEWER.md) and [the clip guide](REPLAY.md).
  The [tiny JSON sample](replay/tiny.json) gives both players, the ball, support anchors, a fractional impulse and the expected skinned pose in about 12 KB.
- For the research owner, read [the full comparison](MEASUREMENTS.md), [the original question](PLAN.md), [the final selection](selection.md), [the feedback array](feedback.json) and [corrections](CORRECTIONS.md).
- For the physical response owner, inspect [every first cutoff](failures.csv), [the residual surfaces](residuals.csv) and [the independent arithmetic](solver-witness.txt).
- For source reconstruction, use the patch choices below, [the package proof](package.txt) and [the commands](REPRODUCE.md).
  The [machine-readable receipt](RESULT.json) indexes the verified evidence.

## What happened on the pitch

On held-out 9868503 Right, A launches at 0.20 s in every matched active and stride comparison.
With B absent, A strikes at 0.777785 s.
On ordinary stride B reaches that real deflection at 0.803190 s.
With private timing B launches at 0.15 s and strikes at 0.691476 s, matching its solo contact.
A's unchanged swing misses by 720.939 mm.
Shifting B half a cycle leaves B 109.674 mm clear.
The [stored examples](replay/held-out.jsonl.gz) include both mirrors, the late view, A alone, B alone, a refused fixed request and a failure.
A close exchange after both decisions is a physical intervention.
It does not demonstrate a new decision in response to the ball.

For a genuinely responsive exchange, use 9868602 Right.
A deflects the actual ball at 0.562869 s.
B's camera opens on a preset schedule, receives the new positions at 0.60 and 0.65 s and launches at 0.65 s.
B physically strikes at 1.195378 s.
The one-tick lag leaves B with only one observation by the deadline, no request and 90.265 mm separation.
In the separate development return-Right pair, extending B's external deadline to 0.70 or 0.75 s lets it see both positions.
The unchanged policy then declines at 0.70 s as too late even though the gait check passes.
[All eight deadline outcomes](deadline.json) retain A's original launch and impact.
The sample tests discrete information delivery and an admission rule.
It cannot measure human reaction time.

With the camera open from time zero, the [open block](frozen/open.json) also shows later deliberate responses.
The first deflection there is an unsupported incidental stride touch in step zero.
B sees an initial position before it, and later readings can change B's own launch.
The strict later-action test passes on both mirrors of 3 of 16 open draws.
With the scheduled shutter, 1 of 16 return draws passes both deliberate transfers and the longer support test.
No learning is inferred from ordered gait phases or successive observations.

## Independent results

All starts were drawn before applying their mirror and controls.
There were 96 physical starting draws across four disjoint blocks.
The first two blocks alone address the primary pressure comparison.
Gains and losses count differences on the same paired draws.

| Pressure block | Private | Fixed | Gains | Losses | Longer support | Common clean with B opportunity |
| --- | --- | --- | --- | --- | --- | --- |
| [Validation](frozen/validation.json) | 11/32 | 8/32 | 3 | 0 | 6 vs 4 | 10 vs 8 of 18 |
| [Broader starts](frozen/broad.json) | 2/32 | 1/32 | 1 | 0 | 1 vs 1 | 2 vs 1 of 9 |

The net is 9.375 and 3.125 percentage points respectively.
The latter is one start above a tie.
The longer support screen has three gains and one loss in validation and no differences in the broader block.
Requiring both players to reach the original ball separately in both commands leaves 8 versus 8 of 14 and 1 versus 1 of 2.
The [differing sides](differences.csv) show every private gain and the corresponding refusal.
The [paired table](paired.csv) includes unopposed runs, passive opponents and both-commands-launched comparisons.

As individual sides, active pressure produced 81 clean A-first paths on 128 attempts, 76 with no B touch and positive separation, but only 26 with a reachable B and supported forward clearance.
The corresponding fixed counts were 56, 52 and 18.
With A's complete poses held, eight validation sides and six broader sides had a different B intervention against stride.
A had actually launched on all eight and none of the six respectively.
The [47 condition totals](arms.csv) distinguish those counts from B's private choice, no-contact runs and first sight.
The [return](frozen/return.json) and [open](frozen/open.json) probes are independent of the primary gate.

Across all 2,528 conditions there were 4,544 player attempts, 2,258 requests, 2,124 actual launches, 134 refusals and 305 clean launched misses.
Of the conditions, 2,272 completed credibly, 242 became invalid and 14 ended at conservative body limits.
There were 795 without a conclusion, including 539 complete no-contact paths.
Of 2,492 raw impulses, 1,964 belong to complete paths.
There were 111 paths with repeated touches by a player, 20 among clean completions, and 211 clean exchanges involving both players.
The [attempts](attempts.csv.gz) and [contacts](contacts.csv.gz) distinguish passive contacts from deliberate actions.
The conservative limb envelope can stop a path before the two skins intersect.
An actual arm triangle intersection in the initial tight formation led to withdrawing those earlier close-pair results.
The staggered formation provides real opportunities without walking the two players through one another.

## Physical limitations

The 120 Hz ball step sees both actual toe and heel sweeps together.
It resolves one unambiguous earliest entry using the original strike law and achieved endpoint displacement.
A simultaneous entry stops before any ordered choice.
A nonclosing split is recorded even if it applies no impulse.
The independent audit checks every marker against the incident and outgoing pieces, with an additional 16-piece near-contact observation.
It retains raw diagnostic tails but cuts credit at the first fault.
The archived recordings reproduce all 66 previous impulses across 42 segments, including the 26 later contacts exceeding 2 mm.
On 9867857 Left the path is already unreliable at 0.724063823 s.
The full-chord worst depth is 72.986 mm between regular samples.
The [historical result](historical.txt) includes the other leg and both near controls.

Of 1,964 clean impulses, 525 fail the through-contact support screen.
A total of 1,132 first-contact player transfers earn immediate credit, and all exceed the 130 m/s^2 exit-braking warning.
Only 767 retain longer support.
Median horizontal motion of the best qualifying low material vertex through contact is 0.139 mm across credited transfer events.
The full plant can still roll or skate substantially.
The whole-plant heel marker excursion has median 112.312 mm.
These kinematic indicators leave load, friction and balance unmeasured.
No recoil or two-body response was added.

On all 44 credited pressure sides the opposing skinned boots stayed more than 141.4 mm outside the ball by a conservative endpoint-interpolation bound.
At the striking instant 32 drawn boots remained more than 2 mm clear of the ball and eight intersected it by over 2 mm.
Only four matched the visible surface within 2 mm.
The [separate geometry check](skin-audit.json) leaves the registered sphere scoring untouched.
The viewer must not hide these gaps or move the ball onto a boot.

## Provenance and verification

The worktree is $EXPERIMENT_CHECKOUT on t3/football-18-can-a-second-player.
HEAD stayed at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The exchange directory is $PHASE1/encounter.
The [range check](reservations.txt) found no overlap with the ten shared ranges.
The earlier timing script used 9868000 as an exclusive endpoint.
Development drew only within 9868000-9868399 in addition to named and published challenges.
The [freeze](freeze.json) pins 95 files and 12 evidence inputs before opening 9868500-9868531, 9868800-9868831, 9868600-9868615 or 9868700-9868715.
The policy, motor constraints, kinematic thresholds and selected generators were unchanged after that seal.
The [local source review](research-notes.md) identifies the prior work and sources that changed the controls.
The [last read-only coordination check](coordination-final.txt) found no encounter or broadcast order.

The original solo hit, decline and launched miss on both legs reproduce exactly with or without a distant moving runner and with reversed roster order.
The earlier forced disturbance appears only in historical one-player parity checks.
Each fresh runner receives local delivered XY and age, own motion and anatomical leg.
The schedule and fixed-command control live outside the controller.
No new duel uses a hidden push, future path, outcome bonus, planned impact or requested winner.

All four groups were recomputed independently from the sealed source.
The [validation](verify-validation.txt), [broad](verify-broad.txt), [return](verify-return.txt) and [open](verify-open.txt) checks match complete serialized row hashes and 1,086,822 per-player interval minima.
There were 320 exact repeats, 320 roster reversals and 320 identity exchanges per evaluation.
The [76 targeted tests](tests.txt), [strict controller type check](controller-types.txt) and [original trajectory parity](parity-final.txt) passed.
The [final source check](seal-verified.txt) and [second patch proof](package-verified.txt) also match.
The [independent archive reader](independent-all.txt) and [reverse pose check](replay-proof-all.txt) cover 58 clips, 105 actual splits, 3,329 delivered sightings, 97,972 landmark minima and 325 reference poses.
No full match, full repository suite, browser, video or rendered viewer was run.
The work began at 07:19:26 UTC on 2026-12-22 with an 08:59:26 UTC wall limit.
[Compute accounting](COMPUTE.md) gives the measured payload time, failed attempts, maximum job and conservative charge.
All admitted jobs used the shared one-slot limiter with one low-priority CPU thread.

## Source and next check

Choose exactly one patch route on the reviewed base.
The [full patch](encounter.patch) already contains the complete timing prerequisite.
Alternatively apply the verified [full timing patch](../timing/timing.patch) once, then [the encounter increment](encounter-increment.patch).
Both routes reconstruct the same 51 file contents and tree 6cef705e027b27eab79203602bf224c6e27845b3 in a private index.
The increment adds 31 laboratory files and modifies four laboratory helpers to share the original steps, observer and support measures.
The only src file in the full patch is the prerequisite's existing pure first-crossing extraction in src/body/controller.ts.
There is no new match code in the increment.
The original checkout, shared installation, staging area and unrelated .entire files were left alone.
No commit, publication, installation or remote write occurred.

The next physics test should use the recorded 9868816 interval, its outward reversal, the 1.156 mm shallow case and both 9867857 legs.
Require a shared treatment of the remaining interval before accepting any later strike, while preserving all unobstructed single-hit paths.
Then test the frozen private policy against a clock given the same chance to wait for a supportable gait on new independent draws.
Keep the current timing advantage, visible contact mismatch and braking warning separate until those tests succeed.
