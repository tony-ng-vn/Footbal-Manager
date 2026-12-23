# Team 2. Can the motor turn without pulsing the boot?

Recorded before measuring this checkout on 2026-12-22 UTC.
Use fa0d8af952a83b95c6d4e3617247448be6d6aa90 in the isolated locomotion worktree.
Development is 83167 and 2201 for up to 15 seconds each, plus 9857000-9857003 and six controlled movement tasks.
The independent check is 9857100-9857103 with reversed ends and two exchanged plans.
Keep 9857200-9857203 for fresh confirmation on perturbed movement and different fixtures after freezing.
Do not tune on either group.
The shared ledger and tracked research contain no overlapping reservation for this block.
Use one CPU with the batch limiter, up to 600 s per job, four feedback rounds and a maximum of 15 simulated seconds per match passage.
Allow two hours for implementation, paired tests, verification and handoff within the session budget.

## Hypothesis and method

A 20 Hz brain often asks for a small turn.
The 120 Hz motor can spend that request in the first step and sit still for the rest.
Can a turn controller reduce discontinuities without sacrificing arrival, braking, defensive recovery or the ability to face a pass?
Vary only how facing approaches the same request.
Keep the same speed, acceleration, turn ceiling, plant, pace by alignment, distance braking, boot, contacts and reach estimator.
Do not issue different targets, add a turn speed penalty or alter instructions.
Leave the existing motor as the default.
First try closing the remaining angle proportionally over one decision interval.
Use measured feedback to choose the next single change.

Capture unmodified 11v11 match intentions including both teams at each decision.
Feed the complete ordered tape to each motor for six steps per decision, starting with the same bodies and gait.
Check stock body parity with the original samples.
Separately test a short straight run, late 45, 90 and 180 degree cues, a receiving approach and a late recovery.
Measure the runner at 120 Hz, including minimum cut speed, 5 m exit gate time and lateral miss, braking distance, time to get within 0.55 m of a point versus the shared arrival estimate, and facing error.
Check pressure and first touch with a real rolling ball.
Report speed changes and heading separately.
Include the known 83167 reversal, controls with stable facing, starts on the angle seam, changes of side and a short live-policy check.
A changed result on a long, fixed tape does not show how players would react.

## Decision rule

The primary paired measure is RMS change in body yaw rate per 120 Hz step, with counts of jumps above half the 6 rad/s cap and the peak reported too.
Use every player's consecutive physical steps, weighting each passage equally.
Reject a prototype for further integration if it fails to reduce RMS by 40 percent on average, violates the common limits, introduces drift at rest, overshoots a fixed turn from rest by more than 0.01 rad or delays a controlled gate, recovery or arrival by more than 0.10 s.
Also reject if it worsens mean end-of-tick facing error by more than 0.05 rad, increases cut gate miss by over 0.25 m, creates a loss of a clearly reachable clean receiving contact, or breaks repeatability.
Among eligible alternatives prefer lower RMS, then less facing error and simpler state.
Count gained and lost touches separately in contact-sensitive tests.
Report any increase in speed discontinuities or in prediction error.
Use the same guardrails for independent and fresh checks.
Failures stay experimental.
These engineering tolerances are screening choices and do not establish human angular acceleration, clinical limits, improved tactics or match quality.

## Apparatus correction at the first validation attempt

At 05:25 UTC the 11v11 validation tapes had run but the first validation command aborted before reporting results.
A rotated isolated run used the motor's default 32 m pitch.
It put a post directly in the path of the stock cut and violated the free-motion acceleration assertion.
The stock 45 degree run had a 1.558777 m/s step at physical index 357 at (-15.60799, -2.18680) m, with 0.352854 m to the upright and a 0.32 m body radius.
The 90 and 180 degree stock runs hit the post on index 358.
Explicitly supply the regulation pitch for all versions of this free-motion drill and check the development output remains identical.
Keep the post solver and all profile, controller, command, threshold and seed values frozen.
The first validation group is recorded as rerun after this correction.
The confirmation group remains fresh.
