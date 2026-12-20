# Can the foot we see reach the ball that was struck?

**Target**. A physical contact has one time and one place, regardless of team size. First identify the error at that instant. A plausible pose with the wrong timing is still a miss. Run this study outside gameplay. Keep the ball free, including during a failed attempt.

## Freeze the inputs

Use the 120 Hz match motor and contact solver at [62afdf8](https://github.com/tony-ng-vn/Footbal-Manager/commit/62afdf8). Match physics last changed in [#46](https://github.com/tony-ng-vn/Footbal-Manager/pull/46). Leave the recorded 2v1 studies and the character source untouched. Compare the current Match Lab figures, the optional skinned adapter and the phase input on [6f6dba1](https://github.com/tony-ng-vn/Footbal-Manager/commit/6f6dba1) on the **same** snapshots. Character owns the adapter. Gameplay never imports these tools.

Use at most two low-priority CPU workers. Run camera and timing comparisons in isolation where possible. Make all decisions from controlled examples, seed 42 and at most 1000–1031 for development. If a candidate earns a larger comparison, register its exact changes before evaluating 1064–1127. Reserve 3100–3291 for a fresh check after selection. Do not spend these starts on a pose-only smoke check. Do not select by score. Report errors and failures along with successes.

## Smallest demonstrations

For the post-53 investigation use seed 42 event 95 and a descriptive check on 1002. Compare gait only against the exact same replay with event cues. Separately compare swept motion with impulse velocity on every contact. Keep 1003 unread until the conventional execution candidate is frozen. These are development examples. Decisions on the larger selection and confirmation ranges remain separate. Use a single low-priority process.

1. Begin from rest, accelerate, stop, then request 45°, 90° and 180° changes in direction at several approach speeds. Observe travel separately from facing. Report time to speed, forward stopping distance, remaining speed and turning radius where velocity is nonzero. A reversal through rest has no meaningful circular radius.
2. Combine jogging, acceleration, a cut, braking, a planted pass request and running on. Move the initial ball to make the same attempt miss. Put another ball beyond reach. Check the entire sequence without assigning a contact, a recipient or a result.
3. Approach the same ball from several angles. Receive a rolling ball while stationary, turning and running. Hold the incoming ball and skill fixed. Vary lateral error. Test a defender shifting laterally and reversing. Test at least two players converging on one ball.
4. Measure the response to contact and the existing [independent MuJoCo shoulder trial](../body/evaluate.py). Keep frontal separation, changes in speed and recovery to a stable support polygon distinct. A planar root cannot report a joint torque or a fall.
5. Scale the same per-player work from one to six to 22. Separate motor, contact, pose and full-rig research costs. A 22-runner exercise cannot establish full match performance.

## What counts

- Record the signed distance from the actual boot surface to the ball surface at each physical contact. Report positive air gaps and overlaps separately. Use the 11 cm physical radius and state the displayed radius separately. Check the physical event location against the displayed position first. Record the nearest visible contact within a window of 150 ms on either side. Keep misses in the denominator. Report the sampling interval. Check whether apparently successful contacts occur in failed attempts.
- Track movement of the loaded sole in world space through a stance. Break a stance at a new support, pivot, toe roll, recovery step or lift. Report clearance, sinking, leg extension and discontinuities. Separate intended flight from floating, and actual support from a guessed animation phase. Compare the same pose after direct seek and continuous playback.
- Keep the physics replay immutable in any presentation experiment. Compare the same player, seed, event time and camera. A successful correction reduces both median and upper-tail gaps and actual slide without grabbing a missed ball, adding an impulse, extending a leg beyond its reach, or depending on display frame rate. Track jerk and cost separately. Show a failure as well as a success. Check an unfamiliar movement before proposing integration.
- A physical change needs a separate comparison with fresh starts, equivalent commands and real contact resolution. No training until an identifiable error survives a conventional solution and there is appropriate licensed data. Any learned candidate must beat that solution on fresh situations within the same motor limits.
