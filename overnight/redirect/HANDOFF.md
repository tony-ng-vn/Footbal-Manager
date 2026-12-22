# Keep ordinary receiving

An optional receiver can redirect a moving pass to a privately sighted teammate on the first contact in the real 11v11 match.
Keep it research-only.
On the 89 original short moving receipts after selection, six became strict redirects and all six intended players acted next.
Eight incoming receipts were lost, and immediate losses increased from seven to 15.
The next test should protect the ordinary reception while a player steps sideways and should count the cost even if he later cancels.

## What happened on the pitch

At 12.45 s on seed 9880600, away-3 lined up an outlet to away-5 while the pass from away-8 was still rolling.
He started loading at 12.90 s, met the ball at 6.87 m/s and changed its direction by 124.03 degrees at 13.232107 s.
Away-5 touched it 13.91 m away, controlled and passed.
The original receipt led to a carry.
In 9880604, home-6 started a sideways approach, withdrew, missed the incoming ball and gave away-8 a carry.
See [the animation guide](TRACES.md), [the readable index](traces.json), [gain](confirm-gain.json.gz) and [loss](confirm-loss.json.gz).
The four paired exports include all 22 players, duties, ID order, 20 Hz commands, receiver gaze and tracks, and 120 Hz steps with exact fractional contact times.

## Decision evidence

The first 25 seconds of each start supplied releases and another seven seconds allowed follow-up.
Selection on eight disjoint starts with two opposing setups rejected both forecasts.
Immediate impact had five strict gains to four for impact plus skid, so it continued solely as the frozen diagnostic.
All later comparisons retained ordinary play as control.
The 24 unseen validation and confirmation starts were each played against two away plans.
Repeated opponents and multiple feeds from a seed are dependent.

| Open play after selection | Original | Optional |
| --- | --- | --- |
| Named first receipts in 218 open feeds | 131 | 121 |
| Genuine moving first pass strikes | 0 | 23 |
| Declared third player reached at qualifying angles | 0 | 9 |
| Target controlled or acted | 0 | 8 |
| Target took the next action | 0 | 7 |
| Opponent controlled first | 44 | 52 |
| Opposing next action or award | 62 | 71 |
| No action or stoppage within the primary window | 15 | 26 |
| Opposing next action or award within seven seconds of release | 68 | 79 |

The option made 78 plans and 52 positive requests.
The largest confirmation panel produced six strict gains in 78 reference feeds and one in 63 under the changed away plan.
The changed plan's one recipient made no next action in the primary window.
The supported 3v3 had zero strict open gains in 109 feeds and two after restarts.
No real match percentage was a target.
See [results and failures](RESULTS.md), [counts](counts.csv), [independent audit](audit.json) and [selection](SELECTION.md).

## What explains it

- Private history mattered in three of nine wins.
  Hiding stale teammate tracks removed those three and preserved the six using a current sighting.
  Across the whole confirmation set, retaining remembered teammates added two gains, cost two receipts in one repeated seed and added one immediate loss.
- An unloaded foot cannot start a fresh powered strike at the last decision on any of the 131 stock receipts.
  Preparation takes six supported steps and power starts on the seventh.
  At the original body position and time, 52 of 77 proposed headings on ordinary receipts lie outside the free front boot's reach bound.
  Earlier motion can change that result.
- A same-label zero-power test did not redirect the ball.
  A withdrawal still produced a 6.54 m/s physical strike under a chase command with the intended player acting next.
  It received zero credit.
  Both forecasts left the original 2203 tick 1211 receipt alone.
- In the longer matched rolls, one setup worked with a following run on both mirrors.
  No longer roll that started with across velocity reached its intended outlet.
  Only two ordinary match receipts in the post-selection open sample were following runs.
  The rolls have no incoming pass strike and stay outside the match score.

[Mechanism checks](MECHANISM.md) separate information, timing, alignment, reach, cancellation and actual movement.
[Per-pass feasibility](feasibility.csv) identifies the fixed-heading limits.
[Sources](SOURCES.md) include the two passing studies and B-Human's interception design.
[Feedback](feedback.json) records the baseline and 27 measured trials or challenges, including rejected changes.

## Scope and verification

The checkout is `$EXPERIMENT_CHECKOUT` at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
Only the new `research/phase1/redirect` directory belongs to this work.
The pre-existing `.entire` directory was left alone.
The optional decision is a single 160-line TypeScript file.
The rest of [the patch](redirect.patch) provides the Node-only observation hooks, control, scoring, tests and exports.
No gameplay module imports the experiment.
No live rules, motor, perception rate or physical limits changed.
The harness names one receiver from the original passer's command for trial assignment.
The private decision has no access to that name or to future events.
A future general controller still needs a local way to recognize and end each incoming episode without that experimental assignment.

[Reproduction](REPRODUCE.md) gives the commands and files.
All 58 focused tests, the strict decision type check, source-anchor and syntax checks passed.
Both uninstrumented controls matched zero rerouting, 21 archived contact records matched and a fresh eight-game validation replay was byte-identical.
[Patch checks](patch-check.txt) passed against the original tree and current files.
No full shipping suite, long match, browser, GPU, new dependency, remote write or publication was attempted.
The coordination head remained `38e33b92d94c68ce96c3c90715a6892daf056bcf`.
No other checkout or shared installation was changed.

The local session began at 08:53:22 UTC on 2026-12-22, with about 56 minutes elapsed at handoff.
The [timing ledger](cpu.log) records the one-slot jobs with a 42-second cap.
The conservative measured charge was about 187 seconds of the 210 CPU-second allowance, taking the greater of runtime and reported user plus system time per group.
Three compound commands did not report child CPU and were charged their full elapsed time.
The timer was inside the limiter and excludes queueing and wrapper startup.
The longest measured group took 11.33 seconds.
No admission was refused.

## Next decision

Before considering integration, test whether the present single boot can still reach the observed incoming lane under ordinary braking if the proposed turn is abandoned one observation later.
Use the same constraints for a retained receipt, an onward play and an aborted attempt.
Count missing arrivals, unknowns, next opponent actions and deliberate onward contacts on new, disjoint starts with both opponent settings.
Preserve a zero-option replay identical to the unmodified match.
That test remains open.
There is no recommended gameplay patch from this experiment.
