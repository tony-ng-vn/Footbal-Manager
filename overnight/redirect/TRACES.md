# How to replay a gain and a failure

[traces.json](traces.json) is the readable index of the four files.
The first two are inspected development examples using the skid forecast.
The next two are the first strict gain and first new loss in seed and release order from reference confirmation with the frozen immediate-impact forecast.
All four were reconstructed against the saved full result rows, including the shared prefix hash.
Each gzip stream contains one JSON object with both branches.

| File | Delivery and intended onward player | Choice and first positive tick | First subsequent foot | Exact time in seconds |
| --- | --- | --- | --- | --- |
| [archive-gain.json.gz](archive-gain.json.gz) | 2203 away-9 to away-8 to away-4 | 387 and 397 | away-8, step 2422, tick 403, substep 4, fraction 0.8521042799636335 | 20.19043420233303 |
| [archive-interception.json.gz](archive-interception.json.gz) | 2204 away-10 to away-9 aiming at away-11 | 280 and 288 | away-9, step 1759, tick 293, substep 1, fraction 0.9478230854431745 | 14.666231859045359 |
| [confirm-gain.json.gz](confirm-gain.json.gz) | 9880600 away-8 to away-3 to away-5 | 249 and 258 | away-3, step 1587, tick 264, substep 3, fraction 0.8528566228650543 | 13.232107138523876 |
| [confirm-loss.json.gz](confirm-loss.json.gz) | 9880604 home-7 to home-6 aiming at home-5 | 92 and 102 | away-8, step 693, tick 115, substep 3, fraction 0.7209431326279468 | 5.781007859438565 |

Use the event's full-precision time in the index or the exact step and fraction.
The decimal seconds in this table are for orientation.
The last trace has no contact by the intended receiver during this delivery.
Do not animate a kick for home-6.

## Playback

Read `control.frames` and `intervention.frames` on the same absolute clock.
Each frame is a pre-motion observation at tick divided by 20, including the command that will drive the next six steps.
All indices start at zero.
At an event, use `(step + fraction) / 120`, or `(6 * tick + substep + fraction) / 120`.
Do not snap the hit to the nearest 20 Hz frame.
The receiver may begin turning and stepping with no requested swing.
The boot's current speed and the new request are different quantities.

Each frame has 22 `players` rows in `roster` order.
The `fields` array names the columns for movement, achieved body facing, boot position, gait plant and phase, physical swing speed and emitted action.
Roster entries include the player ID, side, number, fictional name and duty.
The receiver's `request` includes the target, reason, facing, original choice tick and requested swing.
`usual` is what the ordinary controller proposed in that branch, which may differ from the separate control after the fork.
`gaze` is the receiver's achieved direction.
`sight` and `outlet` use the five columns in `trackFields`, with age in seconds.
Absence means unavailable.
`decisions` records the additional choice and withdrawal reasons.
`events` includes controls and whistles as well as contacts.
For a single hit, `c` contains the incident state, swept ball, root and boot coordinates, direction error in degrees, effective swing, complete emitted request and the verified exit velocity when recoverable.
`afterStep` includes the remaining turf step.
For a cluster, secondary boot locations may depend on recoil within that substep.
Use the exact event times and positions and avoid inventing missing exit vectors.

Coordinates are in metres, origin at pitch centre, home attacking +x, +y towards the near side and z giving bottom-of-ball clearance.
Use radians for facing, phase and gaze.
Player samples are rounded to 0.00001 and contact records retain their original precision.
The single boot is an effective point in front of the pelvis.
Plant signs do not establish which anatomical foot hit the ball.

## What to look for

In the fresh gain, the overlapping back away-3 requests a change at 12.45 s, loads at 12.90 s and meets a 6.87 m/s ball.
The slowest complete pre-contact frame interval is 6.95 m/s.
It exits at 16.10 m/s with a 124.03 degree change and a 122.61 degree change between the measured chords.
Away-5 touches it 13.91 m away at 14.312839 s, controls at 14.558333 s and passes at 14.605546 s.
The ordinary branch instead has away-3 receive at 13.208042 s and carry at 13.797556 s.

In the new loss, home-6 would normally receive at 5.349948 s and pass at 6.497023 s.
The changed approach ends at tick 104, after a positive swing request at 102.
The ball passes the player, away-8 contacts at 5.781008 s, controls at 6.091667 s and carries at 6.664650 s.
In the archived interception the receiver actually kicks, but home-9 wins it at 16.273731 s, controls at 16.475 s and passes at 18.417285 s.
The historical gain reaches away-4 at 21.077341 s, followed by control and a carry.
Home-11 still passes at 24.532969 s on the longer seven-second clock.
