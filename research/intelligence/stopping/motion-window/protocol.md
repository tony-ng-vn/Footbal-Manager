# Does a longer view of a defender change pass timing in 11v11?

An earlier location may help a passer judge whether a defender is about to close a lane.
It can also describe an old run after the defender turns.
Compare two estimates of movement at the same instant in the same match.
Measure both the timing choice and the accuracy of the lane forecast.

## Compare private observations

Use the [reviewed full-pitch controller](https://github.com/tony-ng-vn/Footbal-Manager/tree/8667a19e28fb907eed5966f78d9a73d415ee8819/src/eleven) in an isolated source archive.
Play the first minute of each seeded match with the reference players, offside, adaptive coaches and contact physics.
Keep the first squad as the focal team.
Swap whole squads between the two sides, retaining the kickoff side and the same seeded variation around each role's starting position.
Set only the opposing plan's press preference, a fraction between zero and one, to 0.64 or 0.86.
These two settings belong to the existing plans.
Both opponents have the same roster and are outside the 3v3 timing study.
This compares two initial pressing instructions within one squad.
The estimates get no team names, seed, press value, coach information or future motion.

Record every focal open-play pass request with positive power, no request for power on the previous frame, no remaining boot power, no recovery or restart and at least three seconds left.
This mirrors the eligibility of the [release decision](../../../../src/small-match/player.ts).
Retain repeated opportunities and requests that never result in a pass.
Count opportunities with more than three rival tracks and proposed passes over 13 m separately to show how far the test departs from small-sided play.

For each passer, keep fresh rival positions from their own view for the last four ticks.
Clear the history at a restart or a gap in observation.
Pair a rival only when visible now, 50 ms ago and 200 ms ago.
Hold the current position fixed.

* Short uses the movement since 50 ms ago.
  Check that this agrees exactly with the native sensor.
* Long uses the movement since 200 ms ago.
* Still assigns zero movement to these same paired rivals as a diagnostic.

For the timing comparison retain all other rival tracks, including stale estimates.
Keep the passer, ball, teammates, plan, current pressure, offside estimate and number of tracks identical.
Only the projected clearance and its change may differ.
Apply the [same frozen go and delay scores](../last-seen/sight.ts) to each view.
Resolve ties by starting.
The players in the actual match continue with the original controller.
This tests the length of a motion estimate after seeing the same positions.
It cannot establish what would happen if the player turned to look sooner.

## Check the predictions and their limits

Count changed inputs, delays, timing disagreements and distinct openings with disagreements for each pressing instruction.
For a one-decision intervention, even a perfect choice between Short and Long can gain at most one direct reception per disagreement.
Divide the number of disagreements by all eligible decisions for an upper bound on the possible gain within the sample.
The observed passes cannot tell us whether changing a request would have helped.

For a separate forecast check, freeze the segment from the observed ball to the proposed aim.
Project each paired rival 250 ms forward at constant estimated velocity.
Use the minimum distance in metres from those projected positions to the finite segment.
Compare that gap with the actual minimum for the same rivals five ticks later, including rivals then out of sight.
Score absolute error, with Long minus Short below zero favouring Long.
Include Still as a reference and report the effect of capping each gap at 4 m as the release features do.
Exclude windows interrupted by a whistle, restart, goal or the ball going out from the forecast scores only.
Report those exclusions.
Keep the forecasts independent of whether the pass was struck, its destination and any subsequent control.
Future positions enter only the scoring step.

## Pilot and decision

Use seeds 78500000 through 78500007 for the pilot.
Group the four matches for each seed together.
Keep openings with no eligible requests.
Use one low-priority CPU worker for at most two hours.
Compare all frames, events, referee decisions and coaching changes with and without the observer.
Check that no timing choice changes without a paired rival.
Run focused tests of missed observations, stale tracks, restarts and forecast geometry.

If either pressing instruction has fewer than two distinct openings with a timing disagreement, defer physical interventions and assess the forecast separately.
Otherwise check the feasibility of replaying matched starts and single-tick holds with identical coaching histories.
Commit a separate plan before further measurements.
The pilot is descriptive and cannot support a gameplay change.

## Run the pilot

Run from the project root with Node 24.13.0, the version used for this study.
Fetch only the missing revisions of the reviewed engine and pilot.
The pilot prints the location of its temporary archive and writes one JSON line per opening to `observations.jsonl` there.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 8667a19e28fb907eed5966f78d9a73d415ee8819
git fetch --no-tags --no-write-fetch-head --refmap= origin 0486d1e449535fefc6924b20330f8bbcfc3932c6
bash research/intelligence/stopping/motion-window/pilot.sh
```
