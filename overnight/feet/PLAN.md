# Feet, Phase 1 project 11

This plan precedes measurements on fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Start is 2026-12-22 05:27:33 UTC.
Stop by 06:52:33 UTC or 1500 CPU seconds, whichever comes first.
Run one Node worker through the shared limiter for substantive runs.
Allow up to 120 CPU seconds each for baseline and each of four development rounds, 300 seconds for validation and repeat, 300 seconds for tests, and the remaining time for diagnosis and handoff.
Stop earlier when the next step requires match changes or another body model.
No neural training or gameplay promotion is in scope.

## Question and one variable

Can a runner use the baked two-foot motion to strike and recover on the same continuous path even when the ball misses?
Verify the stock Body Lab brake-to-kick and a stationary contact before modifying the controller.
The paired moving baseline is the normal walking or jogging stride without a kick overlay, with the same motion, ball, rig, plant rules and 120 Hz collision law.
The one treatment is how the fitted Kick joins that stride.
Use the match motor for a straight approach, the real gait and boot samples for both legs, the existing 3D sweep and standard impact law for every touch.
Do not substitute requested swing or add runner speed twice.
The controller gets a side and a start tick, never the future ball, trial label or contact result.
Inputs are open loop, sampled at 20 Hz.
Keep every first hit and count later hits.
Only the actual path may move the ball.

## Development, validation and fresh groups

Start near jogging pace 2.8 m/s, facing +X, a rolling ball approaching at 3.2 m/s on a 0.23 m outside lane.
Use the preexisting approximately 0.55 s strike timing and the middle of opposite-foot stance for the reference gait phase.
Mirror the lane, striking leg and support phase.
Test no swing, launch shifted by one and three decisions each way, earlier and later ball arrivals, varied incoming speed and angle, off-phase support and a one metre wide miss.
All landed and missed cases continue for at least half a second past the planned meeting.
Include a higher ball or wrong-side test.
Reserve 9861000-9861099 for development, 9861400-9861423 for validation and 9861800-9861847 for fresh evaluation.
Run both sides per draw and count distinct starts separately from sides.
No overlap found in the snapshot, common holdout register, current local Phase 1 folders or assignment list.
Do not use acceptance data.
Perturb the incoming route and cadence independent of the outcome.
Freeze the selected source, rules and starts before validation.
Treat failures as evidence and do not optimize on held-out results.

## Metrics and decision

A qualifying first touch uses the requested forefoot within 8 physics steps of 0.55 seconds after launch, with an opposite plant maintained across the impact interval.
Require moving root speed at least 1 m/s, incoming speed at least 0.5 m/s, measured boot travel forward at least 3 m/s and outgoing speed along +X at least 3 m/s and greater than absolute lateral speed.
Require an absolute centre gap below 2 mm at impact, positive closing, no second touch within 100 ms, and at least 0.5 m of forward travel over the following half second with no stop.
Score all other cases as failures, including an earlier incidental touch.
Count gains and losses against normal stride as well as misses and wrong sides.
Report contact time, side, TOI fraction, ball and boot velocities in 3D, deviation from the fitted local toe path, plant duration, material drift and support limitations.
Check continuity over entry, swing, braking and return, including misses.
Report peak speed, successive velocity change and reach limitations separately from contact success.
Treat 12 m/s world speed and 130 m/s^2 sagittal braking from the prior stroke work as warning scales, not human bounds.
A geometric anchor alone cannot establish balance or dynamic feasibility.

Prefer an approach with both reference sides successful, fewer unsupported or discontinuous swings, then more paired successes on the development variations.
A lab demonstration requires mirrored successes on the reference and at least one paired mirrored success on each independent group, more gains than losses in each, unchanged wide misses, no swept/impact velocity disagreement, and identical repeated motion with the same inputs.
Reject any apparent rescue due to a jump, teleport, duplicate boost or changed collision radius.
Report movement quality failures even if the touch rule passes.
An application to matches would require stable supported strides, force and recovery checks, fair match transfer, cancellation and simultaneous contact handling under the existing referee.
