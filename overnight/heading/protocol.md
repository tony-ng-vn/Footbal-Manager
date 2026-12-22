# Can progress towards a moving destination change real off-ball motion safely?

Registered before running the baseline, using the cited earlier observations as the question.
Use only the reviewed fa0d8af952a83b95c6d4e3617247448be6d6aa90 checkout and the supplied local development artifacts.
No new datasets, acceptance seeds, downloads, training, display changes, browser or full matches.
Run the stock 20 s Player Lab 2201 prefix only, with its existing roster and observation clock.
Reserve the ordinary 15 s 83167 locomotion passage and a small lateral shift of an outfield start in 2201 for a challenge after a source freeze.
Use neither for choosing the rule.
Use the existing single low priority slot, one thread, 11 s wall and CPU allowance after admission under a 125 s launcher.
Stop below 45 admitted CPU seconds total, target delivery by 13:32 UTC and stop by 13:39 UTC.

## Baseline

Verify the stored stock pose, target and episode hashes and the actual unmodified stream, frame, event and locomotion prefix hashes.
Reconstruct the game-only quiet windows in pose/MEASUREMENTS.md using the same 8-tick position chord, 25 centres, 2.5 m/s floor, speed span at most 1.25 m/s and direction span at most 15 degrees.
Exclude restarts and use the first disjoint qualifying windows on each track.
Use prior requests t-1 versus achieved pose t, with the chord used only in scoring.
Check the five reported rearward windows against actual requests, fresh private sightings, displacement, target progress and the existing runFacing helper.
The windows are descriptive, with no claim of five incorrect tactical choices or a new comparison to human movement.

## One changed input

Only the distance blend in runFacing may change.
Hold its push, leading shoulder choice, head allowance, rate bound, gaze policy, motor, collisions, boot and independent ball fixed.
Use actual consecutive support or cover destinations, achieved self motion and the private view only.
A run interrupted by a new action, stop, reversal, missing evidence or restart cannot borrow history from another run.
First score a request without applying it to anything.
Compare a short stationary destination against the same instantaneous gap after the target has advanced with the player.
Start with shared forward displacement of the target and runner along the current request, limited by both.
Check whether this alters a genuine retreat near a visible opponent as well.
Require a pressure safeguard or reject before trying a physical branch.
Probe both leading shoulders and balls ahead, across and behind, short and long fixed goals, short and long moving goals, a stale or missing sighting and a moving-to-fixed transition.
Use modest deterministic perturbations of the same situation, never new random starts.
Use each round to choose the next falsification.
Retain failures, any change to an achieved first action, and zero responses.

## Decision

For a shadow ask whether more of the existing turn can be directed towards travel without exceeding min(6,9/speed) rad/s or changing an isolated shuffle or close pressured backward action.
Record the achieved angle, speed, progress and physical arrival separately on applied trials.
Never accumulate hypothetical turns on a fixed observation and call that motion.
For controlled runs use arrival within 0.55 m of the same stopped target and time to the same along-path gate.
Use a one-physics-step tolerance for delays.
Look for at least 10 degrees less median body-to-travel separation and useful physical progress (at least one 20 Hz tick earlier at the gate or 0.15 m farther along the same route).
An improved angle alone fails.
Count gained and lost fresh ball sightings separately, actual touches and strikes, first actors, controls, support, acceleration, direction reversals and heading violations.
Require unchanged genuine pressure controls, no lost sightings or contacts, no missed or later arrivals and no new invalid steps.
Preserve the original development windows even if the new motion loses eligibility.
Report how many keep the original speed bin and direction or disappear.
Use the same start in both arms with the usual private sensor active.
Once a new decision changes later play, separate same-state evidence from subsequent divergence.
Reject any unsafe or purely cosmetic result, even with a large angle gain.
Never promote a controller on these dependent development cases.
A distinct human movement comparison would still require the support and context specified by the pose handoff.
Freeze the choice and evaluation code before testing unrelated inputs, preserve a negative control, then repeat a deterministic case.
