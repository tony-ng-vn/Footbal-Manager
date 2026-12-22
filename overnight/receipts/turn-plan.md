# Can the receiver prepare an exit when the ball arrives?

This study uses the existing private readings from post-{seed}.json.gz.
I am diagnosing a match where most first instructions are to regain balance, and skipping one such instruction did not produce a convincing run with the ball.
A receiver can also turn, pass or need to shield.
The [directional trapping study](../SOURCES.md) gives a reason to distinguish turning the torso from placing the boot.

Use all 128 receptions from study 42 and the 98 complete cases with no early intervening event.
A case must keep a missing reading or missing intention as its own outcome.
Use the first request to get behind the ball to carry in the next 24 ticks if available.
Use only its own aim, heading, private ball and runner state for diagnostics.
Compare with the first actual carry request, and a request to line up to pass, in the same way.
An unpowered chase is not itself a strike.
Count people and decision frames separately and retain a noncontact or abandoned action.
Summarize the nearest rival and requested target distance, how long the player takes to line up, movement along the intended exit and angle changes.
Do not infer tactical intent from the following play, or reuse a later action to determine earlier eligibility.

## What can the current motor line up?

- In the original approach to a kick in src/small-match/player.ts, the requested exit makes an angle with the ray from the player to the ball.
  Test the existing around, aligned and lateral thresholds exactly using the private state.
  Check their predictions against the actual recorded request.
  Investigate any mismatch.
- With height zero, an unloaded, undeflected, fully extended marker is 0.4 m from the body centre.
  A first tangency has 0.21 m separation.
  To transfer a powered strike the contact normal must be within 0.6 radians of the achieved facing, and the command within 0.2 radians.
  For each position, compute the gap to the nearest such tangency if the player wants to face the chosen exit.
  Distinguish body yaw, body position and desired strike direction.
  Include a control allowing unrestricted rotation of the contact direction, retaining the same 0.4 m and 0.21 m.
  This is a geometric diagnostic on the observed instant.
  It does not predict a strike in motion or prove whether a human can get there.
  Ignore predicted future help from the opponent.
  Record any ankle deflection and possible overlaps.
- Record an optimistic turn time for the actual body to reach a heading within 0.2 radians of the chosen exit using the existing turn bound.
  Compare the current heading at the request, just before first contact, 0.6 s earlier and at the following 0.2 s if available.
  The latter comparison uses the same exit only for retrospective measurement and is not a control input.
- Challenge a result with a delayed or changing aim, mirror, alternate lookback and a genuine fast-turn witness.
  Retain the early events and isolated controls.
  Reject any practically invisible distance described as a definitive failure.
  Restrict arithmetic to a few seconds under the shared limiter.
  Use new evidence only if coverage or semantics need verification.
  This is independent of the post-reception controller project.
