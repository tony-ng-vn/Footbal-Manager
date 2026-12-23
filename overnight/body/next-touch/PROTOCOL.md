# Can a pushed receiver actively return a free ball?

This is a stationary MuJoCo lab on fa0d8af952a83b95c6d4e3617247448be6d6aa90, Team 1.
Registration follows inspection of past records, before new simulation.
The previous validation included a mirrored ready sample that later fell.
Reproduce the exact old rows first and retain this opening as a negative regression.
Confirm that changing shoulder direction alone can change the outcome without changing the delivery or initial body.
Do not use the separate rendered model.

## What can change

Use the same 75 kg, 27-motor player, 0.43 kg free sphere, 500 Hz contact path, gravity, grip priority, torque caps, shoulder impulse and five seconds after onset as the preceding receiving trial.
Use one physical solve and retain exact outcomes even for misses.
The reference is the frozen EarlyBrace with no return command.
Also compare the older Recovery controller from the failed readiness example.
Change only a bounded motor response after feeling a boot touch.
Use proprioception and previously solved tactile samples on the player's own boots.
Do not expose the pass, preferred foot, seed, push, true ball state, friction, future observation or score to the controller.
Supply a fixed lane at the outset and authorize a swing only following actual contact and release on a 20 Hz decision boundary.
Test a contrary lane on the identical pass and push, a cancelled command and an off-line pass.
Run quiet deliveries before pressure in development.
Four feedback-driven measured attempts after baseline, then freeze all controls and evaluation.
No training, optimization sweep, GPU, install, match edit or publication.
Start 07:36:17 UTC, stop before 09:06:17 UTC on 2026-12-22.
Run serial low-priority batches under 45 seconds via the shared slot with a 190 CPU second ceiling to leave margin under 240 seconds.

## Starts

Checked the common holdout registry, all 77 worktree registrations including 18 phase1 research directories, previous experiment records, shared instructions and exchange reservations before selecting.
No overlap found.
Reserve 9851300-9851307 for development, 9851400-9851407 for validation and 9851500-9851531 for final.
These are Team 1 local reservations.
Old openings 9851102, 9851209, 9851210, 9851206 and 9851214, their reversals and quiet probes are development only.
Draw one pass and pressure per seed.
Vary delivery, sampled onset, direction of pressure relative to the receiving boot, grip and strength, including the earlier challenging range and smaller pushes.
Include late counterpressure among final starts.
A mirror reflects the delivery, impulse, shoulder and requested lane.
It never increases the count of independent starts.
Report mirrors, quiet controls and pressure separately.
Test both main and contrary requests against the same passive EarlyBrace.
In the final panel use 32 distinct pushed starts and a separate mirror check.
Split into short serial batches and combine all rows without choosing starts by success.
If validation fails, the frozen final panel can only falsify or diagnose.

## Measures fixed before scoring

- Keep the prior definitions of falling, final stable recovery and maximum loaded sole travel during the first 500 ms from pressure, including the 20 N threshold.
Measure per-sole loaded travel through five seconds as well.
Flag any sole over 50 mm and reject the standing success even if the pelvis never falls.
Measure opposite load at impact and actual swing flight separately.
Report group medians, median of paired changes, increases and decreases, added and saved falls and recovery losses.
Measure CPU per 50 ms block, plus a separate serial 22-body cost.
- Report the actual first body and time in the original arrival window, 60 ms maximum episode length, 100 ms release deadline and any repeat.
Count settled control only after a 200 ms continuous free interval below 0.12 m, within 0.85 m and slower than 1.6 m/s relative to the pelvis during the first 500 ms, before another touch.
Keep this separate from the old readiness label and the new return.
An early kick can preclude settling.
It cannot be called controlled possession.
- Seek a second, distinct boot episode within 500 ms of the first.
Require the designated first boot, at least 40 ms without player pressure and at least 5 mm peak physical clearance from the receiving boot before new contact, no intervening touch, a single returning boot, release within 60 ms and no further player contact for 100 ms after release.
Keep later actions after repeated bounces separate.
Require at least 10 ms of a measured motor change exceeding 5 N m against the neutral request at the same body state, positive swing joint work above 0.05 J before impact and a boot contact point moving at least 0.30 m/s down the requested lane.
Compare world-frame player impulse after the cue against the passive trial over the same interval through 100 ms after release.
Require at least 0.20 N s added down the lane, at least 0.20 N s of excess ball momentum there at the end of that interval, and departure speed along the lane of at least 1 m/s.
Require the added impulse and outgoing velocity each within 12 degrees of the requested horizontal lane, with the primary and contrary lanes at +18 and -18 degrees in the unreflected fixture.
A passive bounce alone cannot pass.
Check actual ball momentum against integrated solver forces, including turf and gravity.
- Require final recovery without a fall, both soles under the slide limit, and opposite load at least 35 percent of body weight immediately before the new impact for a supported directed return.
Record powered attempts that fail support or direction.
Count paired gains and losses in settled control, support, falls and lane outcomes including passive outcomes.
A successful bidirectional demonstration requires both directions on one start with an unchanged passive comparison.
Rank attempts by fewest added falls versus EarlyBrace, most supported directed returns, most paired two-way successes, most powered contacts, then lower median full slip on the same development inputs.
Retain every attempt.
Require a quiet bidirectional demonstration, at least one pushed bidirectional success and more supported lane gains than losses in both validation and final, no new falls, no increase in median paired full slip, valid controls and under 1 ms p95 control per 50 ms before claiming a win.
Even passing does not establish transfer.
Thresholds are lab decisions.

## Prior work informing the test

The prior receiving and support pilots demonstrated that withdrawal can lose support and can speed departure.
Reuse only a limited hip, knee and ankle motion, measure loaded slip and do not infer a kick from a successful pose.
[Ficht and Behnke](https://www.ais.uni-bonn.de/papers/Humanoids_Soccer_WS_2024_Ficht.pdf) motivate a short preparation and drive with explicit follow-through and return.
[Mueller, Laue and Roefer](https://www.b-human.de/downloads/publications/2011/RC-Mueller-etal-11.pdf) separate adaptable strike trajectories from balancing feedback.
These are design ideas, not calibration of this body.
Use [MuJoCo contact forces](https://mujoco.readthedocs.io/en/3.3.7/APIreference/APIfunctions.html#mj-contactforce) and the [split step](https://mujoco.readthedocs.io/en/3.3.7/programming/simulation.html) to measure each solved interval with its own contact frame.
