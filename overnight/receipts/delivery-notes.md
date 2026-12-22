# Independent audit of who actually played next

I rescored 128 stored tapes without importing the pass labels or the research classifier.
The 16 starts each ran against two opposing plans under four versions of the engine.
Each tape includes 60 seconds of attempts and six more seconds of observation.
I checked matching starts, event indices and release times, then compared the recovered action, loss, completion and signed metres against the submitted rows.
The saved event stream is still a shared measurement source.
This is a check on scoring, not a new experiment.

The first pass through the evidence exposed a counting trap.
A simultaneous boot touch and strike at 8.940134791 seconds in the combined low-press 9865501 tape would give the ball to away-2 if the row ordering decided the contest.
Home-11 actually had a foot in the same collision.
The first classifier assigned three such contested balls and located one reception 1.295 m too early by splitting a simultaneous contact.
I retained that failed check in delivery-v1.json.
The second pass treats identical times within 1e-9 seconds as a group.
It clears a previous unopposed contact on a contest, so a later uncontested run starts from the next genuine touch.
Run python3 recount-delivery-v2.py from this folder.
It reports zero differences across 1,578 attempts.
The saved output delivery-v2.json includes tape hashes and per-arm totals.

The next four seconds yielded 975 teammate completions, 307 losses, 213 unresolved attempts, 64 returns to the passer, 11 regains after an intervening control, five restarts for the releasing side and three simultaneous contests at the next play.
Only 206 of 304 cases where an opponent had the first uncontested foot contact ended in this loss category.
Counting every opponent graze as a lost pass would misclassify 98 of these attempts, while missing other types of losses.

## Changes in the possession side's loss rate and signed metres per minute

The first pair in a row uses original turf and the second uses the revised turf.
Each pair compares forecasts on versus off while holding the ground model fixed.
Positive loss means worse.

| Starts | Opponent | Original loss, pp | Original m/min | Revised loss, pp | Revised m/min |
| --- | --- | ---: | ---: | ---: | ---: |
| All 16 | Lower press | +7.29 | -5.81 | -1.71 | +0.37 |
| All 16 | Possession | -13.08 | -2.52 | -1.89 | +1.76 |
| Last 12 | Lower press | +8.33 | -4.90 | -2.56 | +1.12 |
| Last 12 | Possession | -14.13 | -3.59 | -4.26 | +3.62 |

The last 12 starts had not been opened when the project repaired its link between a decision and multiple actual kicks.
Directional conclusions hold there, but these are overlapping checks.
The loss sign changes with opponent on the original ground.
On the shared ground both sample means favour the forecast, with insufficient certainty for the five-point safety and forward-progress checks fixed in advance.
Use delivery/PROTOCOL.md and delivery/EVIDENCE.md for uncertainty and definitions.
Do not promote the changed pass choice.
A future isolated test should separate a physically impossible pass to an immobile point from a moving teammate who can run towards it.
