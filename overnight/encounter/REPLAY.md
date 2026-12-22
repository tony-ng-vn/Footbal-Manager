# Replaying an actual exchange

Start with [the handoff](HANDOFF.md) and [the deadline note](VIEWER.md).
All data is local, headless and read-only.
These recordings come from the straight-run laboratory.
There is no match, rendering capture, camera interpolation source or additional controller that needs to run during playback.

## Pick a matched path

The [16 main held-out examples](replay/held-out.jsonl.gz) come from the frozen measurements.
The [short index](replay/held-out-index.json) lists the names, actors, outcomes, times and validity.
The two actor arrays in that short index use status, decision tick, minimum gap in mm, transfer through contact, and transfer with longer support, in order.
The [held-out pose references](replay/held-out-poses.json) are keyed by the same names.
These cases illustrate the scored table and were selected afterwards.
They add no observations to it.

| Clip stem and suffix | Actual event to show |
| --- | --- |
| 9868503-Right-solo | A launches at 0.20 s and hits at 0.777785 s. |
| 9868503-Right-aloneB | B can reach the incoming delivery independently at 0.691476 s. |
| 9868503-Right-stride | A still hits at 0.777785 s, then B's ordinary stride reaches the deflection at 0.803190 s. |
| 9868503-Right-active | Same A launch and poses, but B launches at 0.15 s and strikes at 0.691476 s. A misses by 720.939 mm. |
| 9868503-Right-opposite | Shift only B's gait half a cycle. B declines and stays 109.674 mm clear. |
| 9868503-Right-late | Lag B's delivery by six ticks. B declines at tick 7, then touches the ball on stride. |
| 9868503-Left-active and stride | Mirror of that comparison. Keep the actual fitted left and right motions. |
| 9868500-Right-active and fixed | A's private request at tick 5 launches. The fixed tick-4 request is refused. Only the first path clears B. |
| 9868508-Right-fixed | Unreliable after 0.927181564 s on A's right heel. Never show the subsequent contact as valid. |
| 9868602-Right-active and lag | A strikes at 0.562869 s. With the original shutter, B sees the new path, launches at 0.65 s and strikes at 1.195378 s. With delayed delivery B declines and misses by 90.265 mm. |
| 9868706-Right-active, stride and aloneB | Both cameras are open. An incidental unsupported A deflection at 0.002480 s changes B's actual later action, with a hit at 0.756772 s versus 0.883883 s on stride. B alone declines. |

The [nine additional recordings of 9868816](replay/residual-9868816.jsonl.gz) reproduce a missed opponent contact under actual pressure.
The [event breakdown](FAULTS.md), [index](replay/residual-9868816-index.json) and [seeking references](replay/residual-9868816-poses.json) mark the unreliable frame.
Compare active and outward to see the order reverse while both responses remain unsupported.
For that failure the [single step extract](solver-witness.json) contains the two endpoints and the diagnostic next impulse.

The [33 development and fault clips](replay/clips.jsonl.gz) have a [larger index](replay/clips.json) and [seeking references](replay/reference.json).
Use the common name field across files.
The nominal active, stride and unopposed paths of 9868102 demonstrate a 0.639897 s intervention or a pair of contacts separated by 15.730 ms.
A's own request at 0.15 s stays fixed.
Running B alone on stride in offset_0_0-Right-aloneStride misses the incoming ball by 78.006 mm.
The deflected ball reaches that same moving toe in the stride pair.
The opposite phase misses by 24.629 mm and retreat misses by 3.212 m.
The actual return-Right-active and return-Right-lag pair is explained in [VIEWER.md](VIEWER.md).
Use return-Right-clear to show the immediate decline on seeing the original delivery.
Use lateMiss-Right-active to show an executed swing that misses by 51.063 mm with a complete follow-through.
Use open-Right-active and its controls for a view from time zero.
Its first A contact is an ordinary unsupported step, with insufficient preceding frames to test the longer span.
The close sleeve-Right-active path censors at 0.206693938 s.
The two 9867857 clips deliberately retain a physically invalid suffix.
The offset examples are indexed by i and j, adding 0.03 i metres in x and 0.015 j metres on the signed lateral axis to the original 9868102 B origin.
Use offset_-3_-5-Left-stride for a valid 2.306 ms deflection.
Use offset_-4_-6-Left-stride to show the missed second entry that never crosses the 2 mm threshold.
Use offset_0_-5-Left-stride for the particularly shallow deferred impulse.

## Files and units

Each gzip stream is UTF-8 JSON Lines with one full encounter/1 object per line.
There is one 120 Hz shared frames array and one players array.
The only player in a B-alone clip is at index zero.
Use config.id, never the position in a list, to identify the actor.
World x and y lie on the pitch and z points up.
Lengths are in metres unless a field carries a unit suffix.
Times are seconds, orientations are radians, velocities are m/s, spin is rad/s and braking is m/s^2.

| Field | Meaning |
| --- | --- |
| players[i].config | The lane origin x, y, angle, anatomical swing side, pace, phase, camera opening, delay and control arm. |
| players[i].observations | Local self x, vx, phase and the private sighting or null. A sighting is x, y and age only. |
| players[i].decisions, exit | The policy trace and terminal choice. A wait at the last decision can produce an external window-closed exit. |
| frames[k].poses[i] | World root x, y, facing, vx, vy, speed, gait phase, cadence, idle and kick clock, weights, admission, and both boots. |
| boots[0], boots[1] | Left then Right, with world ankle, toe and heel, clearance, yaw, and plant ID or null. |
| players[i].anchors | Active plant objects. The ID refers to the same material support interval across frames. An ID of zero is valid. |
| frames[k].ball | World bottom position, velocity and spin. Use position.z + 0.11 for the sphere centre. |
| hits, rejected | Fractional applied strikes and separating split candidates. Each stores step k, tick, substep, fraction, player, side, part, normal, achieved velocity, incident and outgoing ball states. |
| checks[k] | One or two spans with from and to in the original step. Each gaps entry is minimum signed gap in metres and the minimizing fraction in the whole step. |
| issues, invalid, stop | All original boot warnings, earliest credibility failure including finer checks or limb veto, and any physical observation stop. |
| measure | Per-person decision and motion statistics plus ordered contacts. Paired opportunity and clearance require the frozen group row. |
| credibleUntil, duration | Earliest uncertainty boundary and last observable simulation time. Only raw diagnostic paths retain later invalid output. |

There are six physics steps per decision.
Compute the frame time as k / 120, the event time as (k + fraction) / 120 and capture time as delivery time minus sighting.age.
A decision tick n occurs at k = 6 n.
The last sample has no further camera decision.
A config angle rotates a local sighting back onto the pitch, followed by translation by the config origin.
Do not convert a local sighting into a new ball path.
The observer cannot use the forecast or measurements in the result record to change the recording.
The pose weights are the requested animation mix after motor admission.
A launched swing is distinct from a go, a material toe impact and an incidental touch.
In the contact array look at active, toeAction, through, sustained, failures and credit separately.
The checkpoints in a terminal body interval include the next pose only to bracket interpolation.
For each player the gap order is Left toe, Left heel, Right toe, Right heel, following players order.
A gap is the distance from ball centre to the landmark minus 0.165 m.
The actual visual sole is measured separately.

## Integration example

Run this from the encounter research directory in a consumer with access to the original project modules.
The snippet assumes the caller has already parsed a single clip and supplies the actual match ball mesh.
Reuse the existing wardrobe in an interactive application if desired.
The headless actor uses the same complete skinned geometry, joint hierarchy, clip conversion and animator without a renderer or materials.

```js
import { actor } from './actor.mjs'
import { seek } from './seek.mjs'

const models = clip.players.map(() => actor())
function display(seconds, ballMesh) {
  const frame = seek(clip,seconds)
  for (const [i,p] of frame.poses.entries())
    models[i].pose(p,clip.players[i].config.side)
  ballMesh.position.fromArray(frame.centre)
  return frame
}
```

The helper calls Animator.pose with the actual weights and the mirrored Kick clip when requested.
It uses no visual contact target or ball-following correction.
The Three root is (x,0,y) with rotation about Y of pi/2 minus facing.
A point on a boot becomes (x,z,y).
The Three ball centre becomes (x,z+0.11,y).
The actor's point and marker helpers return pitch coordinates.
Root pose and boot landings are already in world space.
Never translate either by the lane origin again.
The time reader is absolute, interpolates gait wrap, weights and positions, and reconstructs anchor identity.
At a fractional event it uses the incident state from the incoming side and returns the outgoing state at the split.
The display interpolates existing state without applying another impulse.
Spin is recorded but a textured panel orientation is not part of the laboratory state.

Use t strictly before credibleUntil for a physically interpretable prefix of an invalid path.
At the cutoff, mark the problem and stop advancing.
The third parameter true permits explicit diagnostic playback through a saved raw suffix.
No mode permits seeking past a body stop.
Do not infer a successful clearance from the raw sequence after a cutoff.
For comparison or training use only clean completed arms as specified in the paired criterion.

## Small independent coordinate check

The [12 KB sample](replay/tiny.json) is encounter-sample/1 with two consecutive endpoints and both players, a real event, current sights and exits, its clearance spans and skinned reference.
Its two frames keep the original step numbers for coordinate and event checking.
Use the full recording when seeking from time zero.
The second contact in 9868102-Right-stride is B's left toe at tick 14, substep 5, step 89 plus 0.6342075524607235.
The timestamp is 0.7469517296038394 s.
The pitch ball bottom is (2.2039608167, 0.4115035819, 0.0220261233).
The Three centre is (2.2039608167, 0.1320261233, 0.4115035819).
A's Three root is (1.4660272182, 0, 0) and B's is (2.2442789249, 0, 0.6774503734).
References include resampled hips, head, boot sphere chords, reposed bone markers, nearest points on the skinned boot and signed skin gaps.
A positive skin gap means visible separation and a negative gap means intrusion.
These are distinct from the frozen toe and heel landmark contacts.

[Independent arithmetic](independent-all.txt) checked 13,763 frames in 58 clips, 3,329 delivered sightings, 105 splits and 97,972 landmark minima.
[Backward seeks](replay-proof-all.txt) recovered all 325 reference poses and the sample using the saved bytes.
These are headless checks.
No interactive playback, rendering, camera framing or live match was tested.
