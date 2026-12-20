# How much control remains after the approach starts?

This pilot asks which physical adjustments can still change reception after the player starts moving and which of those require a new observation.
It does not train a policy or estimate human reaction times.
Use only development seeds 3000000 through 3000999.
Keep all starts, including loose balls and failed kicks.

## Before measuring

- Use the existing 2v1, contact solver, control test, six-second deadline and 20 Hz observations.
  Begin approaching at once.
  Compare the stock strike with the frozen five-response forecast from Experiment 002 as a separate timing reference.
- Replay seeds 3000000 through 3000399 against all five prior runs.
  Repeat the main comparison on 3000400 through 3000499 with the existing longer-pass generator.
  Count each geometry once when estimating uncertainty.
- Request stock, an 8 or 10 m/s swing instead of 9, a 0.04 radian approach correction to either side, or a 100 ms brake then resume.
  Require a two-tick (100 ms) delay before changes can begin.
  Limit changes to prepared swing speed to 10 m/s per second with the first change after another full tick.
  Body motion remains bounded by the engine.
  These parameters describe a motor sensitivity experiment and have no human calibration.
- Compare an opening cue with one 100 ms into the approach.
  Measure the time left to the original kick and whether the kick changes.
  Vary motor delay and report sensitivity to timing uncertainty without injecting random errors.
  Check a sustained cancellation request separately.
- For each identical start, compare the best common adjustment across hidden runs with the best adjustment possible if groups split only on observed history.
  The stricter comparison uses the same delivery time in both arms.
  Also compute perfect hindsight per hidden run.
  The bounds use labels offline and apply only to this small menu, one decision and equal run weights.
  No controller can see the hidden clock, future or outcome table.
- Expect less room for change with later cues and longer reaction times.
  A useful set of controls should allow at least two extra receptions per hundred by hindsight and should produce changes in both directions without relying on failed strikes.
  Treat at least one extra reception per hundred from observed-history splitting over the common opening choice as grounds to pursue a new information model in this drill.
  Smaller limits warrant reporting even if no learned controller can exploit them.
  These are development screens, not significance tests or integration criteria.

Probe steering separately on 3000500 through 3000599 with signed commands from -0.08 to 0.08 radians.
Use actual post-kick horizontal velocity in the first replay frame after contact.
Count reversed or non-monotone responses and inspect abrupt changes.
Probe sustained braking in one-tick increments to locate the boundary between possible cancellation and contact.
For the 100 ms cue, vary motor delay from 50 through 250 ms in 50 ms steps.

## Additional diagnostics after inspecting the pilot

Both fixed turn directions gained many more standard receptions than clean receptions in the first run.
Repeat each bound using clean receptions and the independent audit's direct reception proxy.
The proxy requires no defender touch, the receiver as the next contact and at least 0.32 m estimated horizontal clearance to the defender's centre.
It cannot diagnose real body collisions.
Keep the same seeds, motor settings and standard outcome.
This is a sensitivity check on exposed data.

At the 100 ms cue, also hide the exact latency from the best-action calculation.
Cross the same openings and runs with 100, 150 and 200 ms motor delays.
Require one common response per visible history across these delays, then compare with summing the three known-delay optima.
All copies still represent only 400 independent openings.
