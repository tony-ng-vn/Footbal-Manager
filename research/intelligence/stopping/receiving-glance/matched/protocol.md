# Does looking earlier help when both players get as many updates?

The [live removal study](../omissions/README.md) withheld some updates entirely.
A receiver may simply need one reading, or two close together to see motion.
Here both schedules offer the same number of readings of the same rival.
We expect later readings to locate that player more accurately at the decision.
The question is whether the extra time to act on an earlier reading advances the pass to the same teammate.

## Fix the schedules before replay

Keep all 90 approaches from the [recorded sightings](../sightings/protocol.md) and verify their input hashes.
The development openings are 78700000 through 78700007, with both sides and press 0.64 and 0.86 against one unfamiliar squad.
The 32 one-minute fixtures use 356cf8e and the receiving player from 4d02730.
We have already seen the original outcomes and the counts below.
This is a retrospective diagnostic on those same situations.

Start from the receiver with access to the glance from the beginning.
Use only genuine sightings on that path from the tick after the trigger through the [common limit](../sightings/protocol.md), inclusive.
A tick lasts 50 ms.
Exclude teammates and anyone freshly visible at the trigger.
Distinguish rivals still remembered at the trigger from those with no track.

- The primary comparison covers initially hidden rivals seen earlier with immediate access than after waiting.
  Both paths eventually saw the rival within the common window.
- Separately examine initially hidden rivals seen only with immediate access in that window.

Run each group separately.
For every eligible rival in the group, keep only the first or only the last of at least two distinct observations.
Then repeat with the first two or last two of at least four observations.
For two, require the same positive gap in both pairs, at most five ticks, the sensor's limit for estimating speed.
Leave ineligible rivals and every other player alone.
A singleton gives no choice of times.
Use the original replay for an empty schedule.

| Rivals | Updates kept | Rival records | Approaches |
| --- | ---: | ---: | ---: |
| Seen by both, earlier with immediate access | 1 | 137 | 54 |
| Seen by both, earlier with immediate access | 2 | 128 | 53 |
| Only seen with immediate access | 1 | 24 | 15 |
| Only seen with immediate access | 2 | 18 | 12 |

Approaches overlap across rows and often share an opening.
Each rival record represents one player in one approach.
Compare early and late within each row.
A difference across rows cannot isolate the value of a second update.

## Separate what the player could know from what the player does

Replay each ordinary control once and verify its original actions and events.
On that fixed physical path, replay the receiver's sensor with the recorded gaze and each schedule.
Require every selected update to be obtained, all other fresh observations and the ball to be preserved, and occlusion, ageing and expiry to remain native.
At the limit compare position and velocity errors against the actual opponent.
Report missing tracks separately and average errors over rival records present on both paths.
Keep the actual state out of decisions.
When the original receiver makes a fresh choice with a visible ball at the limit, repeat its ranking using the two resulting sets of rival tracks.
Keep teammates, ball, abilities, run estimates and every other ranking input fixed.
Report changes to pass options, action, aim, swing or intended teammate.

Next let play evolve separately from kickoff for each schedule.
Use the [same observation and closure checks](../omissions/protocol.md).
Only skip a visible update on the receiver's own sensor.
Never insert a missed reading or move a reading to another tick.
A changed gaze, earlier closure or different movement may prevent a scheduled sighting.
Count actual updates, missed slots and unequal counts by rival.
Retain all such approaches in the main comparison.
Also show timing among pairs that received every scheduled update on both paths.
This last subset can depend on play and cannot replace the full comparison.
Check the same physical history and events through the first different movement command between the two schedules.

Compare the first new kick, first positive pass request, first pass strike and direct reception under the [pilot rules](../protocol.md).
Retain opportunities without passes and show gains and losses in each direction.
For requests and strikes distinguish the same known recipient from a change or an unknown one.
Earlier means early information led to a smaller time since the same trigger.
Report paired timing by press and opening, with inactive controls kept separate.
A different pass, an isolated gain or a small contact shift without a changed request cannot establish improved timing.
Do not select a controller or infer performance against new squads.

Run a pilot on the first opening, then use all eight with one low-priority CPU and a 15-minute limit per run.
Stop on a verification mismatch.
No training, new openings, gameplay changes or release work.
