# Keep the original 11v11 receiver

**A receiver already can run with a pass and play it on.**
Away 8 in [9886000, event 27](clips/9886000-27.json) gained 5.512 m, approached along the pass, touched it moving at 2.597 m/s with a nearby defender and passed at 19.031993 s.
He never used the wait branch.
The proposed change to that branch does not earn an independent safety repeat.

## Why the player comes back

In [83167](clips/83167-home-7.json), Home 2 kicked at 43.621220 s in tick 872.
Home 7 had already slowed, even before any reaction to the release.
At tick 873 he requested a race 8.023 m back along his estimated ball line.
By his first wait at 874 he was already moving back at 0.440 m/s.
He made 35 wait requests before his touch at 45.521590 s in tick 910.

The wait estimates the time for a ball moving at constant speed to reach a stationary boot.
It then predicts the point at that time with a slowing ball.
The predicted point falls short by 0.75 times the square of the estimated seconds.
The code also puts the body 0.50 m beyond that point after subtracting 0.61 m for contact.
The resulting request is 0.11 m plus that slowing distance back toward the passer, recalculated every 50 ms on these ordinary, unclipped approaches.
All 36 waits on the two original deliveries fit this calculation within 5.78e-15 m using the actual private reads.

On the identical Home 7 pass, correcting the time alone cut the return from 3.505 to 0.867 m.
Correcting the offset alone reduced it to 3.069 m.
Correcting both left only 0.021 m of return, but the player nearly stopped and had no subsequent deliberate play within four seconds of release.
The ball would also have passed 1.906 m to the side of his release position.
The safe conclusion is that the wait request builds in a retreat.
Removing the retreat does not by itself sustain a run.

## Why to stop here

The locked variant keeps positive velocity for one existing 0.25 s motor interval only if its predicted body step, path and later arrival have room.
It can decline on any new observation and never affects a race request.
It changed none of the three historical passages.
It was selected for diagnosis after both shortlisted options failed the adoption rule.

| Frozen comparison | Original | Step |
| --- | ---: | ---: |
| Same releases from 16 new starts | 114 | 114 |
| Named player first to touch | 78 | 78 |
| Opponent first | 21 | 21 |
| At least 1 m back on a named hit | 63 | 59 |
| At least 2 m back on a named hit | 45 | 46 |
| At least 1 m ahead on a named hit followed by team play | 0 | 1 |
| Approaching with the pass on a named hit | 0 | 0 |
| Team makes the next deliberate play | 77 | 78 |
| Teammate touches first, rival plays next | 6 | 5 |
| Next play interrupted or missing | 18 | 18 |

Only 10 of 114 launches used the change, making 108 changed requests.
No fresh opponent was within 5 m during any of those 108 requests.
Six of these launches did have a nearby visible opponent later, before first contact.
The single extra forward gain came after a slow approach without such a sighting.
The improved team action was a different delivery, with the original rival strike only 0.00054 s inside the fixed cutoff.
In selection, seven changed requests overlapped close visible pressure, all in [the new giveaway](clips/9886200-7.json).

Applying the rule to both teams on eight further starts produced no extra useful forward receipts in any configuration.
With ends reversed, opponent first touches rose from 17 to 19, gifts from 6 to 8 and team next plays fell from 52 to 50 in 82 launches each.
With lineups exchanged, opponent first touches rose from 22 to 27 as the volume changed from 88 to 94.
The conditions reuse starts and the games diverge.
Pooling them would hide the loss.

**Next decision.**
Keep the wait change off.
Use a separate diagnostic to ask how much the first mixed pre-kick and post-kick speed observation, the first race request and the lateral correction each contribute to braking.
Begin with the same 83167 release and the original 9886000 run that already works.
Keep the stopped ball, a close visible defender, loss of sight and actual next play as counterexamples.
There is no result here for changing gaze, action priority, race behavior or kick power.

## Evidence and integration

- [Measurements and challenges](EVIDENCE.md) gives exact timings, failure cases, movement, pressure, loss, sensitivity and every configuration.
- [Player Lab index](clips/index.json) contains 14 short clips with a focal body, boot, target, ball, private estimate, highlighted opponent, visibility and exact event times.
  Start with [Home 7](clips/83167-home-7.json), [the interception](clips/9886006-28.json), [control followed by a loss](clips/9886006-40.json) and [the one new gain](clips/9886504-32.json).
  Full 22-player films are alongside this file.
- [Paired plays](plays.csv) gives original and step rows for every one of 244 distinct launches, including misses.
  Use seed and zero-based event index together.
  The last four columns record observations at actual changes.
  [Verification](verification.json), [file checks](file-check.json) and [restored replays](active.json) retain the checks behind the totals.
- [Protocol](protocol.md), [selection lock](freeze.md), [frozen hashes](frozen.sha256) and [feedback](feedback.json) preserve the sequence, including the disqualifying selection loss.
  All inspected starts are used research inputs.
- [Full patch](runline.patch) includes the optional hook, isolated research code, reproduction guide and tests.
  [Minimal patch](target.patch) contains only the same hook and the optional proposal module.
  Apply one patch at a time to the reviewed base.
  Neither enables an option by default.
  [Patch check](patch-check.json) records clean apply, agreement with every working file and reversal to the exact base tree in a private Git index and object directory.

The worktree is `$EXPERIMENT_CHECKOUT` at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
Only [the existing wait target]($EXPERIMENT_CHECKOUT/src/small-match/player.ts:398) and [the runline lab]($EXPERIMENT_CHECKOUT/research/phase1/runline/README.md) changed locally.
There are no commits, remote writes, installations, browser runs or full matches.
The coordination branch remained at `38e33b92d94c68ce96c3c90715a6892daf056bcf` at the last read.

For a compatibility check, use the full patch on fa0d8af and run the serial test command in the lab README through the shared limiter.
The unmodified roster and the fully opted-in match must each agree with their respective instrumented paths.
The one-play command there reproduces event 7 without an entire panel.
For the smaller patch, the opt-in on an experimental profile is `waitTarget: (view, field, meeting) => propose('step', view, field, meeting).target`.
Leave it absent on ordinary profiles.

[Checks](checks.tap) passed 36 tests, [the stop test](stop.tap) passed one, and [the final pressure run](pressure.tap) passed six including four reruns, for 39 distinct passing tests.
[Strict TypeScript](typecheck-pressure.txt) passed for the lab and its imports.
The project-wide release suite was outside this bounded experiment.
The [CPU ledger](cpu.jsonl) records serial jobs from 08:48 UTC after the 08:44:52 UTC start on December 22, 2026.
The longest admitted job took 14.64 s.
The final charge was 217.216 CPU seconds including a surcharge for every job, inside the 230 second allocation.
The [run record](RUN.md) gives the commands, elapsed time and accounting details.
