# Where the transfer test stops

All three cuts stop exactly at the stock contact.
No free ball or score was computed after that instant.
The next experiment may ask about a delayed opportunity within the command that was already issued.
That question needs its own result and a new description of what counts as a delayed hit.

| Stock boundary | k | Fraction f | Last decision | First excluded decision | Endpoint K | Remaining ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Away 6 at 6.050787320338174 s | 726 | 0.0944784405809191 | 121 | 122 | 732 | 49.212680 |
| Away 9 at 8.520131916088214 s | 1022 | 0.4158299305857621 | 170 | 171 | 1026 | 29.868084 |
| Home 10 at 10.691666666666666 s | 1283 | 0 | 213 | 214 | 1284 | 8.333333 |

K is six times the next decision tick.
The endpoint is K / 120 seconds.
Do not interpret f = 0 as the end of the previous interval.
Keep the recorded decision tick even if a timestamp rounds to an adjacent tick.
These three are separate restarts, each conditional on the original incoming path.
A later stock event does not repair an earlier difference.

## Available input

Use the unchanged [portable receipt](receipt-2201.json.gz), unpack() and examples() in the research patch.
The second hit of each query is h.
The [witness](witness.json) names the original requests and measured coordinates.
Verify the fit file hash and the stock receipt result before branching.
The receipt contains all 22 motion streams from kickoff through 11 s, the commands and private gaze and ball samples at 20 Hz, and full 3D ball and impact states.
It is sufficient for the frozen, short, kinematic question below.
It is not a restorable match state.
It has no complete brain memory, formation and coach history, referee, active ankle offsets, spent swing set, controller state or pending decisions.

## Conditional extension with the arrival fixed

1. First establish an unambiguous miss through the exact stock cut.
   Decline to branch past an earlier entry, tie, initial overlap, whistle, exit, post or unsupported state.
   Rebuild all 22 ordinary gait histories from k = 0 with the same sampleBoots options.
   For the last fractional step preserve the same two full-step boot samples at k and k + 1.
   They came from one motor update before contact.
   Never reset the gait clock or apply another full gait update at f.
2. Copy h.incident, including all nine position, velocity and spin scalars.
   This is the ball at the split before the stock impulse.
   Its position.z is bottom clearance.
   Only the geometry calculation adds the ball radius.
   Do not reuse h.outgoing, the recorded end ball at k, later ball samples, rebound, contact events or control labels.
3. To preserve the exact incoming facts, keep the split at f as a numerical boundary.
   In the notation of sweep.mjs the remaining chord uses k, lo = f, hi = 1, start = the copied incident state, end = travel(start, (1 - f) * DT).
   Skip a zero-length remainder.
   Use the original complete marker endpoints, including for velocity.
   The sweep already interpolates the marker at lo and scales only its travel over the remaining duration.
   Passing a pre-interpolated first marker as well would clip it twice.
   An entry fraction returned by sweep is already absolute within k.
   Its signed lag is 1000 times the new event time minus the stock time, with the subtraction performed before multiplication.
4. Use the new free end state as the next start and subsequent whole 1 / 120 s steps through K - 1.
   Use the existing dry match advance with vertical spin rounded once per travel call.
   Keep checking firstExit and frameImpact under the original field and last legal touch.
   Stop at the first boundary, first new geometric entry of any player or foot, unsupported state or K, whichever comes first.
   Report unresolved overlaps and simultaneous contacts.
   The Body Lab crossing is a line approximation.
   Recheck the incident velocity and the signed separation of the re-integrated ball before interpreting an entry.
   Never continue on a post-impact path unless a new response model has been reviewed.
5. Use the 22 root endpoints only through K.
   On this source the motor consumes players, the already-issued requests and the pitch.
   It updates motion before stepBall.
   Recoil, ankle recovery and yieldToBall adjust the single effective boot separately.
   They do not change root motion, facing or phase during those remaining motor calls.
   Reuse only the root motion and those phase inputs to sample the two feet.
   A new controller with a ball-dependent root, ankle feedback or balance response would invalidate that shortcut.
   Hold the last available gaze for the right endpoint and withhold the observation and command at K.
   If testing the separate reaction, carry only its existing internal state and never launch from the next decision.
   Stop before that decision, which could already be different.
   A full continuation would need the pre-decision game and brain states and recomputed observations, events and rules.

The actual unimpeded branch of stepBall normally takes one free step from its previous split.
Removing the proxy contact removes a numerical split too.
The turf update, flight and spin rounding need not compose to the exact same endpoint if the call is divided.
The fixed-incident convention above preserves the measured prefix and should be clearly labelled.
As a separate numerical control, an unsplit no-contact endpoint should begin at the last real split, or steps[k].before when no other event is in that step.
Compare both endpoints and first-hit ordering before trusting a close call.
Do not substitute an unsplit endpoint for h.incident or blend the two paths.
No such continuation was run here.

Source anchors are src/small-match/engine.ts (decision loop and move before stepBall), movement.ts (motor), ankle.ts (proxy offsets), rules/contact.ts (travel, free chord and recoil), turf.ts, and research/phase1/transfer/sweep.mjs.
