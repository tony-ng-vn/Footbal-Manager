# Team 2. Can the runner brake and still chase?

**Keep the stock motor.**
Braking for an approaching destination reduced overshoot from 1.460 to 0.531 m in a fresh drill and kept the sprint and both right-angle chases.
It prevented none of the 80 one-second or 40 two-second returns when switched on at the same original midpoint.
Four previously successful receptions under pressure went to the defender.
Keep this as a reproducible offline experiment only.

## Decision and next test

The motor can brake earlier for a point moving toward the runner.
It cannot infer from the coordinates alone whether the point is a physical destination, an already predicted meeting place or a new instruction.
In 73 of 80 quiet one-second returns the requested point had already moved back before the runner moved back at 1 m/s.
It also did so in 115 of 502 nonreturns.
Those observations do not establish that a particular tactical choice was wrong.

First test whether existing destination producers can identify an observation versus an already predicted point, and whether they already know the time available.
Replay the same kicks with that information recorded and verify that no movement, decision or contact changes during instrumentation.
Only then compare one general way of matching arrival speed against the ordinary point controller on new starts.
Keep a separate test of when a supporting request is withdrawn, beginning before the observed retreat.
The old-point comparison below is diagnostic only.
An urgent new defensive request must still be able to replace it immediately.

## Held-out evidence

The [protocol](protocol.md), [additional controls](additional.md) and [feedback](feedback.json) record the choices and failed attempts.
The [freeze](freeze.json) selected round 8 at 08:38:10 UTC on 22 December 2026 after the six development openings, before either new group.
It explicitly withheld a gameplay recommendation.
The final source and selected input hashes still match.
The [combined counts](held-out.json) sum repeated exposures across eight distinct openings in two directions.
Mirrors, repeated attempts and overlapping windows are dependent.

| Test | Stock | Frozen brake | Interpretation |
| --- | ---: | ---: | --- |
| Quiet one-second returns on each arm's eligible runs | 80/582 | 79/577 | Five fewer eligible runs net, 570 common keys. |
| Quiet two-second returns on each arm's eligible runs | 40/141 | 42/141 | One old key lost and one new key added. |
| Original quiet starts, switch only at the midpoint | 80/582 and 40/141 | 80/582 and 40/141 | No returns prevented or created at either interval. |
| Arrivals at the original support point within one second | 976/2724 | 974/2724 | Eleven lost and nine gained. |
| Sustained arrivals at the currently requested support point | 233/2724 | 232/2724 | One lost and none gained on the original starts. |
| First contact by another teammate after a stable pass | 130/181 | 132/181 | Two mirror copies of a single gain, no lost first actor. |
| Within 5 m after an actual loss | 19/40 | 19/40 | Seventeen entries with a positive contribution from the runner in each arm. |
| First contacts by the receiver on fresh controlled rolls | 106/240 | 142/240 | Forty gains hide four losses to the defender. |

The [compact defence](validation-summary.json) used 9852600 through 9852603 with opponent line -3 and press 0.40.
The [advanced defence](confirmation-summary.json) used 9852700 through 9852703 with line 5 and press 0.95.
Both used signs 1 and -1, the first minute of each opening and no damping.
The [development panel](final-dev-summary.json) used 2201 through 2205 and 83167.
The new starts are in the original team 2 range, clear of the earlier turning and reserved validation ranges.
All have now been seen and belong to development for future work.

## What broke under pressure

The [original positive control](baseline.json) reproduced the earlier 5.3 m/s miss with yaw damping, reducing 15 of 24 to 14 of 24 on side -1.
With ordinary yaw the new pace rule retained the central cue at tick 24 and the home-8 touch at 1.271568250 s.
It kept all 104 original successes across the 240 development deliveries.

The [fresh 5.15 m/s delivery](fresh.json) with a destination approaching at 0.65 m/s exposed the failure.
In the 48 slow approaching trials the receiver went from 28 to 34 first touches, with ten gains and four losses.
The adverse rows are one offset geometry mirrored across both sides, each with two cue times.
For side -1 the offset was +0.22 m and for side +1 it was -0.22 m.
The two cues were ticks 7 and 18.
The [replay](failed-contact.json) verified identical starts, command hashes and ball positions through physical step 142.
The first requested pace reduction occurred at 0.300 s, from 5.688 to 5.038 m/s.
At 1.183333 s the trial boot was 0.209 m farther back and 0.381 m from the ball versus 0.232 m in stock.
The first touch shifted from home-8 at 1.188748432 s to away-4 at 1.289927539 s.
The closest trial boot sample before that interception was 0.226 m against a 0.210 m contact radius.
The production contact event determines the result between samples.
The [faster drift stress](fresh-stress.json) alone would have missed the failure.

## Recovery after a real loss

There were 90 successive changes of settled control in the 16 original openings.
The nearest eligible losing outfielder other than the previous controller was already within 5 m in 50 cases.
All remaining 40 had a matching branch.
Of those, 19 entered, 10 missed over three seconds and 11 ended early at a regain, interruption or recording boundary.
The maximum added delay was 0.000 s for the 19 paired entries, 30 measured sustained movements, eight direction reversals and 14 measurable responses to a new defensive command.
No paired success disappeared or exceeded the 0.20 s allowance.
Only [four](changed-entries.json) pace requests changed before a successful entry.
The sole earlier entry was faster by one 120 Hz step, but a stationary player would have entered still sooner.

With live brains, 16 first stable releases retained the same first actor or lack of contact.
In the 15 openings with a qualifying first loss, all seven entries, three misses and five censored outcomes persisted.
At the loss itself no pace request changed before those seven entries.
A switch one second earlier retained all 15 loss identities and changed the request before three entries, with no added delay.
These results give limited reassurance about an active intervention.
The [measurement notes](MEASUREMENTS.md) separate the signed case, motion, control, support, contact and unmatched live outcomes.

## Delivery and checks

- Worktree `$EXPERIMENT_CHECKOUT` remains on `t3/phase-1-running-braking-and-turning` at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
  The local experiment is uncommitted.
  No publication, remote writes, installs, GPU, browser, additional agents or long games were used.
  Remote coordination was read at `38e33b92d94c68ce96c3c90715a6892daf056bcf`, where all 17 physics orders were done.
- [pace.patch](pace.patch) is self-contained against that base.
  SHA-256 is `3207ed019664683555f932ad7a3adbfc7148126ccfbafd737b4926f0ed71eb00`.
  It includes the prior optional turn hook and eight original research files, the new optional speed hook in `src/small-match/movement.ts`, and the new lab, tests and README under `research/phase1/locomotion/pace`.
  Apply the cumulative patch once to a clean base, without stacking the earlier patches.
  All 17 earlier research and delivery files checked against the initial inventory were preserved.
  The [file list](patch-stat.txt) and [patch verification](patch-check.json) document the scope.
- The ordinary motor stays enabled.
  The experiment passes no turn controller.
  Tactical decisions, offer choice, approach planning, contact, ball and rule code are untouched.
  There is no runtime research dependency.
- The focused TypeScript check passed.
  All [30 focused tests](targeted.log) also passed in the [restored source export](pinned-tests.log).
  All 23 patched files matched byte for byte.
  The [restored replay](verification.json) matched the fresh ten courses, 144 standard roll variants and opening 9852600 with positive direction, including fixed requests, live decisions, event branches and raw positions.
  The full repository suite and full matches were outside this low-load check.
- Work started at 08:06:56 UTC on 22 December 2026.
  The last simulation finished at 08:48:19 UTC.
  [The ledger](cpu.jsonl) records the single low-priority slot, command costs and a 0.12 s allowance per job.
  The longest batch used 11.020 CPU seconds and less than nine wall seconds under a 45 s TTL.
  The 145 CPU second and 80 minute limits include verification.
  See [the final audit](audit-final.json) for the check time and cumulative cost.

## Replay on the same Mac

From the worktree root, use the exact commands in the [lab README]($EXPERIMENT_CHECKOUT/research/phase1/locomotion/pace/README.md) with PHASE1_SHARED set to the exchange root.
Use new output names so the saved observations stay intact.
For an integration check on a clean source copy, run the following before any new comparison.

```sh
export PHASE1_SHARED=$PHASE1
patch="$PHASE1_SHARED/locomotion/pace/pace.patch"
git apply --check --whitespace=error-all "$patch"
git apply --whitespace=error-all "$patch"
```

Run the serial tests and one positive-direction validation replay described in the README.
Compare that replay with [the saved opening](validation/normal/9852600.json).
Use [the pressure trace](failed-contact.mjs) and [the support isolation check](support-check.mjs) only in an evidence copy with new output names.
There is no recommendation to enable this brake in a shared build.
