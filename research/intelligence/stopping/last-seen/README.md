# Did remembering a defender change pass timing?

**It changed 101 swing requests without changing a single direct reception.**
Across 46,194 opportunities in moving 3v3 games, both timing rules started immediately every time a one-tick delay would have gained or lost direct control.
Keep the current controller.

## Where the difference disappeared

Each of 1,024 fresh openings ran on both sides against two unfamiliar defensive setups.
The four one-minute matches share starting conditions.
Estimate each comparison separately, grouping both sides by opening.

| Opponent | Decisions | Rival out of sight | Different score inputs | Different start | Rescues | Losses |
|---|---:|---:|---:|---:|---:|---:|
| Higher | 23,614 | 11,154 | 3,676 | 61 | 0 | 0 |
| Deeper | 22,580 | 10,878 | 3,226 | 40 | 0 | 0 |

A rescue means only Remember received the pass directly.
A loss means only Current did.
No opening changed a direct outcome.
The estimated differences and both 95% intervals were zero for each screen, including 2,000 paired resamples of whole openings.
With no changes to resample, the intervals cannot establish equivalence.
This sample did not resolve an advantage for either timing rule.

| Opponent | Timing rule | Waited | No first strike by passer | Other strike | Pass without direct control | Direct |
|---|---|---:|---:|---:|---:|---:|
| Higher | Remember | 1,573 | 13,182 | 295 | 8,207 | 1,930 |
| Higher | Current | 1,586 | 13,182 | 295 | 8,207 | 1,930 |
| Higher | Start now | 0 | 13,182 | 295 | 8,207 | 1,930 |
| Higher | Wait 50 ms | 23,614 | 13,304 | 284 | 8,521 | 1,505 |
| Deeper | Remember | 1,521 | 12,659 | 262 | 7,317 | 2,342 |
| Deeper | Current | 1,527 | 12,659 | 262 | 7,317 | 2,342 |
| Deeper | Start now | 0 | 12,658 | 263 | 7,317 | 2,342 |
| Deeper | Wait 50 ms | 22,580 | 12,780 | 257 | 7,667 | 1,876 |

Waiting could matter.
Always waiting rescued 105 and lost 530 receptions against the higher screen compared with starting now.
Against the deeper screen it rescued 174 and lost 640.
The two timing rules missed all 279 opportunities for a rescue and avoided all 1,170 losses.

## What reached the ball?

The [additional check](validation.md) covered all 101 decisions where the start differed.
In 48 of these, neither choice produced a qualifying pass strike.
In the other 53 both passes left the boot at the same instant.
Only one pair differed in ball exit speed or recorded ball position over the next three seconds.

* On 78420042 at 30.45 s, the higher screen's number 9 had been out of sight for 650 ms.
  Remember started immediately and Current waited.
  Both strikes came 284 ms later at 7.61 m/s.
  The same opponent intercepted.
* On 78420002 at 24.60 s, the deeper screen's number 8 had been out of sight for 150 ms.
  Remember waited and Current started immediately.
  Neither version produced a strike within a second.
* We also inspected the only changed ball path after scoring.
  On 78420206 at 20.15 s, starting immediately gave 8.02 m/s instead of 6.60 m/s at the same 177 ms contact.
  Opposing number 9 controlled the faster ball and opposing number 8 controlled the slower one.

The [motor](../../../../src/small-match/movement.ts) needs an aligned, planted leg and time to build up swing speed.
A player who still has room to approach can finish preparing under either command.
This could explain the unchanged contact times.
A useful next check is whether an earlier sighting of a still-visible opponent changes the motion estimate in situations where preparation time is short.

## How to read the result

The original [3v3 study](../../../small-match/release/README.md) fitted the scores on teams with the standard 0.42 defensive depth.
Here, the other side supported at 0.25 or 0.60 of the distance back toward its own goal.
These settings were unfamiliar to the release model.
They were used in a separate team study.

Remember keeps opposing players' estimated positions and movement after they leave sight.
Current removes that information from the timing score, preserving the track count.
Both see the same teammates, fresh opponents, ball and pass proposal.
Both compare the frozen scores for starting now and waiting one 50 ms observation.
We excluded the original third option of reconsidering the target.
The delay can still change the eventual pass if the plan expires.

Each trial changes a single request.
The normal controller makes every later decision.
The passer must strike within a second, before a different first strike, someone else's control or a stoppage.
Another teammate must be first to touch the pass at least two metres from the strike and take control within two seconds of it.
An intervening touch by anyone else rules that out.
The teammate can differ from the proposed receiver.
All eligible requests count, including misses and repeated requests in a passage.

The [protocol](protocol.md) specifies both intervals, the [frozen method](results/frozen.json) and the [reviewed validation](validation.md).
The [full totals](results/summary.json) include pressure and stale-track subsets.
A decision still depends on earlier sightings through the shared plan and current velocity estimates.
This study isolates extra information available to the release score.
It cannot establish that a different look direction would help, or how a full 11v11 match would change.

## Checks before confirmation

The default sampler at `d6dc66b` and the new sampler agreed on seed 78400000.
The complete 1,201 frames and 149 events hashed to `a05f3e8919eb833983d7a3421353bfc9f30fc07b64bb0e347a8aaecd50dcd5e9` in both versions.
All 51 outcomes across the same 17 decisions hashed to `a458174e4887dfe60eaf7307d30a862dc02b5dfa163aa8636935d929cf5a9094`.

The [pilot](pilot.ts) checked all 355 decisions on 78400000 through 78400007.
It compared each checkpoint with a full independent match, including the private observations and events after continuing without a change.
Saved state including player memories and leg preparation survived both branches intact.
Development and validation used separate openings.

The confirmation run used seeds 78420000 through 78421023 and one low-priority worker.
Rechecking validation and evaluating the four matches per opening took 629.29 s of elapsed time with 615.82 child CPU seconds.
Rescoring all 64 saved blocks took 0.63 s with simulation disabled.
An independent recount matched the trace, outcomes and interval calculations.
Checking the changed requests separately took 9.32 s.

## Replay

Use Bash, Node 24.13 and Python 3.12 at the project root.
The replay uses the study source in Git, a single CPU worker, and the Python standard library.
The script writes a separate folder under `artifacts`.
It regenerates the decisions without a cache, checks the two published result files and creates a standalone `report.html`.
The report compares the two release inputs and the subsequent positions frame by frame.

```bash
bash research/intelligence/stopping/last-seen/reproduce.sh
```

If the source commit is missing in a shallow checkout, fetch it without changing branches.

```bash
git fetch --no-write-fetch-head --no-tags origin ef286606b8a45c38b363a1aab0582aaa114668cd
```

The original run used `runner.py freeze`, then `validate`, followed by `evaluate` in the existing intelligence environment.
The method and validation were each separately reviewed and published before proceeding.
Evaluation checked the shared ledger for overlapping final ranges and reserved the complete set before its first match.
The [timing check](results/timing.json) came from `timing.py --from-blocks` after verifying the hash of all decisions.
Reuse these openings only to reproduce this result.
