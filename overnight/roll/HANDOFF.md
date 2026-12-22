# Private forecast of a stopping ball

I recommend [roll.patch](roll.patch) for the lead's full-match review.
One corrected private estimate in an unmodified 11v11 opening moved Home 7's target by 5.048 m and left Home 8 as the sole challenger.
All 96 shorter paired replays stayed identical.
The tests establish a numerical defect and a repeatable decision change.
They do not establish better football or a physical response to tiny distances.

## The independent witness

The original match at seed 9896823, tick 513 (25.65 s), needed no tactical patch or input perturbation.
Home 7 saw a ball moving at (-0.00975559, 0.00853709) m/s and predicted rest after 0.00864236 s.
A 0.15 s query returned a velocity of (2.16618e-18, -1.89561e-18) m/s in the reverse direction.
That kept the search for a moving interception running.
Home 7 and Home 8 tied at 0.740625 s, so Home 7 pressed.
With rest represented exactly, the times were 0.739642 s and 0.736382 s.
Home 7 covered the central lane and Home 8 kept pressing.
The two input hashes in [the paired run](long-76.jsonl) agree at 2f29c3260a0140e5936fecd9143a105e35cee160c4ef1fb389b5c1e1a5959272.

In [three further replays](one.json), changing just the returned velocity of that one query about Home 8 reproduced the entire corrected 36 s stream.
Changing only the same query about Home 7, or passing through every value, reproduced the original.
[Original](long-stock.json) and [corrected](long-fixed.json) clean replays each gave the same hashes with and without a read-only observer.
The first different player location came at tick 514 and the first different ball location at tick 545.
The first two subsequent contacts were identical, including Away 3 passing at 25.886689 s and Away 10 receiving at 26.704270 s.
The third contact was retimed.
The first player or action change came on contact five, from Away 8 receiving at 31.521300 s to Away 3 receiving at 29.585995 s.
After separation the two records gained and lost 65 and 25 goal-side wait ticks, 24 and 30 reception wait ticks, and 5 and 4 hold ticks respectively.
These later differences only describe two histories that had already separated.

## Frequency and negative results

I froze [the primary study](STUDY.md) and [source hashes](frozen.sha256) before using the assigned block.
The mapping was 9896000 plus the remainder of 137 times k divided by 1000.
The first 72 original openings balanced kickoff sides.
The first eight were reused for each control, keeping the players and their starting geometry for the role exchange.
There were no fresh nudges, custom tactical patches or scripted contacts.
The [primary counts](summary.json) use the first 12 seconds through tick 240.

| Group | Openings | Changed pursuit estimates | Changed paired rankings | Changed requests | Identical complete streams |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original | 72 | 15423 | 3 | 0 | 72 |
| Reversed ends | 8 | 2177 | 0 | 0 | 8 |
| Plans exchanged | 8 | 1674 | 0 | 0 | 8 |
| Home 7 and 10 exchanged roles | 8 | 1823 | 1 | 0 | 8 |

In the original group, 381744 player observations gave 296559 private races and 1055131 original interception calls.
Direct pursuit changed on 11555 observer-ticks, including 10082 visible and 1473 remembered moving estimates, by at most 4.6871 ms per time.
Those observations cover 4505 observer-period pairs and 459 of 795 contested periods between contacts or restarts, out of 868 periods observed.
An additional 383 hidden forecasts changed across 73 periods, with 339 changed time estimates on 275 observer-ticks.
Fixing the remembered estimate alone sufficed for all 339, and fixing the pursuit alone also affected 320.
These groupings overlap and repeated observations are correlated.

The arithmetic check covers common candidates that both searches reached and that both runners would reach only after the first stopped sample.
It uses the existing age allowance and identifier rule.
Four ties disappeared in the primary group.
Three of 29792 such comparisons previously yielded to a slower teammate and none newly did so or overlooked a faster one.
[Replaying all four changed rankings including the role control](comparisons.json) showed that each search then found a genuinely faster number 6.
No actual request, wait, next contact or later order changed in any of the 96 pairs.
The primary group included 2941 reception wait ticks, 4113 goal-side wait ticks and 834 holds.
The [first diagnostic row](repeat.jsonl) repeated byte for byte, including the private input digest.
The [original](clean-stock.json) and [corrected](clean-fixed.json) clean runs on seed 9896000 matched the diagnostic streams in all four configurations both with and without an observer.

Only after seeing the 96 negative results did I register [a separate longer challenge](CHALLENGE.md).
Indices 72 through 79 were eight new 36 s original starts in [batch one](long-72.jsonl) and [batch two](long-76.jsonl).
Seven streams stayed identical.
Through the first altered request inclusive there were 5056 changed pursuit times on 3937 observer-ticks across 157 distinct periods and 172 changed hidden forecasts.
Of 10271 eligible comparisons, one previously ignored a faster teammate and one yielded to a slower one.
Both were corrected.
There was one actual switch, no new missed or extra challenger by the stated rules, no unexplained change and no directly altered wait or receiving decision.
The count of players choosing to challenge on that team went from two to one.
This follow-up is small and its horizon was chosen after the short study.
It is separate from the primary estimate and cannot measure match-wide frequency or tactical quality.

## Cause and limits

The [patch](roll.patch) keeps the original 1.5 m/s^2 private deceleration, clamp, travel calculation and all pre-stop outputs.
Only the returned velocity scale becomes zero at the computed stop or beyond.
Multiplication can still give signed zero, which the existing rest check handles.
There is no tolerance, time buffer, controller change or physical ball change.
Using zero for the distance calculation as well would have shifted 286 tested resting points.
The [initial regression](red.txt) failed before editing and the [final regression](red-final.txt) still fails when run against the saved original.
The simple 0.21 m/s example originally had 2.33147e-17 m/s left at rest and predicted 1.078125 s instead of 1.07745 s for the runner.

- [Boundary checks](boundaries.json) covered 6020 vectors and 42140 queries plus reflected inputs and stationary controls.
  At the endpoint the original left 293 forward and 286 reverse residuals.
  No pre-stop velocity or position changed and no motion survived at or beyond the local endpoint.
  Just before rest both sources already rounded to zero in 687 cases.
  Hidden observations retained the original expiry and reacquisition rules.
- [Pursuit and contact checks](races-final.json) changed 219 of 10827 timed estimates to direct arrivals.
  Untimed estimates, exit flags and coordinates stayed unchanged, and exact symmetric ties kept the identifier rule.
  The 18 separate physical sweeps around the private stop kept contact order on roster reversal with a stationary physical ball.
  They test ordering and the private clock independently.
  Splitting the horizon unevenly still left motion in 1832 of 7218 cases because the second call could be short of its recomputed stop.
  All 7218 local endpoints were at rest.
  Sampling can also still return 150 ms for a runner arriving at 148.33 ms.
  See [related limits](RELATED.md) for the distinction from the turf, controller and earlier [reach](../reach/HANDOFF.md) and [perception](../perception/HANDOFF.md) work.

## Historical development control

Only this control used the frozen [tactical change](../line/decision.patch) in memory on fa0d8af with plans exchanged.
Its SHA-256 was ac517a55298f2e349cb491c49bf0329b46951c9bda506cb8288c413906913c87.
The [extracted input](stock.json) at 9877005, tick 107, produced 8.90475e-17 m/s on y at a 0.547302 s stop.
The [corrected forecast](fixed.json) turned Home 10's 1.528125 s tie with Home 7 into 1.527538 s against 1.524745 s.
[Changing that single teammate estimate](replay-zero.json) switched the press reason and moved the target 3.709939 m.
The first subsequent strike was still Away 6 at 5.802586 s and the second changed after separation.
The [paired control](pilot-confirm.jsonl) lost one goal-side wait on the changed tick.
The [four perturbations](replay-nudges.json) after tick 29, including both signs of 41 nm, already gave continuous times.
Reinserting the residual into those private searches restored the tie.
These are five versions of one development event.
They provide no evidence of physical precision at such scales.

## Reproduce and integrate

The assigned worktree is $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The [gameplay patch](roll.patch) changes only src/small-match/perception/sight.ts and tests/full-player.test.ts.
Its SHA-256 is 9111c6728f7b9914eb265322edfbe5959cfab133f6cbd3353b18df71fca4a2f7.
The [research patch](research.patch) adds only research/phase1/roll, including README.md with exact commands.
For reproduction apply [full.patch](full.patch) alone or apply the two component patches once each.
The [checksums](patches.sha256) and [package log](package.log) cover the three files, forward checks on the unchanged original index and reverse checks on the local edits.
No other owner's code is included.

Run from the reviewed checkout root with Node 24.13.0 and an empty external output folder.
On a Git-free archive set ROLL_STOCK to the original sight.ts or [its saved copy](stock-sight.ts).
The following is the focused check using the shared limiter.

```sh
P=$PHASE1
~/.local/bin/agent-process run --name phase1-roll-recheck --ttl 22 -- python3 "$P/slot.py" \
  node --single-threaded --test --test-isolation=none --test-concurrency=1 \
  tests/full-player.test.ts tests/small-player.test.ts tests/small-gaze.test.ts \
  tests/small-engine.test.ts tests/small-frame.test.ts tests/eleven-keeper.test.ts tests/eleven-feedback.test.ts
```

All [57 focused tests](focused.txt) passed and scoped strict TypeScript checking exited zero.
See [prior rules](PROTOCOL.md), [nine rounds](feedback.json), [failures and controls](checks.md), [run log](jobs.jsonl) and [saved-data verification](verification.txt).
The session started at 10:58:57 UTC on 2026-12-22 and the [last worktree and coordination check](final-check.txt) ran at 11:34:18 UTC.
The coordination branch remained at 38e33b92d94c68ce96c3c90715a6892daf056bcf.
Checks used the single shared low-priority slot with a 22 s lease and an internal 78 s conservative ceiling under the 85 CPU second allowance.
The conservative charge was 75.914 seconds, including one whole timed-out lease and a per-job allowance.
This is an estimate and excludes unmetered startup overhead.
The [receipt checker](verify.py) verifies the saved results from the assigned worktree without simulating another game.
There were no commits, browser runs, installs, remote writes or changes to the main checkout.
The lead owns the full-match suite and integration.
First compare roll alone against fa0d8af on held starts and then measure any interaction with the separately frozen tactical change.
Check matched private inputs, justified early reactions, waits and the next contact before interpreting later match differences.
