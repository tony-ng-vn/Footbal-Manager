# The support boot moves mainly after the ball leaves

At 120 Hz the lower bound on movement during the original strike interval is only 0.53 mm for the left support and 0.58 mm for the right.
The problem appears after contact.
Over 96% of the bound for either boot is in the following 14 recorded intervals.
The maximum lies roughly 90 ms after the touch.
Checking one frame at impact misses this.

| Support side | Sample rate | Through step 92, mm | From 92 to 106, mm | Full 3 mm band, mm | Allow entire shoe, mm |
| --- | ---: | ---: | ---: | ---: | ---: |
| Left | 120 | 3.07 | 89.65 | 92.72 | 91.21 |
| Left | 240 | 3.07 | 89.70 | 92.77 | 91.21 |
| Left | 480 | 3.07 | 89.89 | 92.96 | 91.20 |
| Right | 120 | 3.29 | 89.85 | 93.13 | 91.63 |
| Right | 240 | 3.28 | 90.27 | 93.55 | 91.63 |
| Right | 480 | 3.28 | 90.27 | 93.56 | 91.63 |

## Why this differs from the earlier 96 mm

The [first check](../skinned/HANDOFF.md) tracked one low vertex throughout the 258 ms plant.
I reproduced the whole archived measurement for both strikes, including the shoe to ball gap, eight continuously low vertices, fixed support reference on steps 75 through 106, and strike at 91.529 steps.
Its bounding box diagonal is 96.33 and 96.83 mm.
Its definition differs from distance travelled.

A real player can transfer support or swivel.
The [new test](sole-plan.md) permits an instantaneous change to any point that could be near the floor, even a point between vertices.
For each step let d be the displacement of a material point in the ground plane.
Choose a unit direction n closest to the direction common to all candidate displacements.
The smallest projection d dot n across the entire allowed set is a lower bound on movement in this direction on that chord.
If there is no strictly positive separating direction the lower bound is zero.
The velocity along each material chord is constant, so even a moving centre of pressure must encounter that much material motion during the step.
Convexifying the candidate set can make the bound smaller and never larger.
This cannot measure the path of a contact point across different material.

The 10 mm band remains above 91 mm with full coverage in every run.
The 1 mm band had one uncovered interval per boot at double frequency and two or three at quadruple.
No interval above 1 mm tolerance was uncovered.
Even allowing the whole boot, including its upper surface, cannot explain the visible motion as a stationary pivot.
The result applies to the rendered triangles sampled and joined by linear chords.
The high rates evaluate the original pose interpolation anew, not fresh physical measurements.
There are only two mirrored animations of the same action.
If the foot was unloaded during the flagged part of the step, the fault could be support timing or foot lift.
The geometry cannot prove that the sole carried weight or that the lower limb could have stayed there.
Do not hold the foot by force, stretch the leg or move the ball to improve this number.

## Reproduce

Use a clean reviewed source with the complete [skinned patch](../skinned/skinned.patch) applied once.
From the game root with installed Three.js and Node 24, set P to this experiment directory and SKIN to the patched research/phase1/skinned directory.
Set DEST to an unused path in the evidence directory or a temporary location.
Run under the usual CPU guard.

    node --single-threaded "$P/receipts/sole-controls.mjs"
    node --single-threaded "$P/receipts/sole-probe.mjs" "$SKIN" "$P" "$DEST"
    python3 -B "$P/receipts/sole-check.py" "$DEST"

The [code](sole-bound.mjs) clips the triangles at both ends and uses the closest convex hull edge to propose a direction, then checks every candidate.
All 137 synthetic cases pass, including a pure slide, a fixed pivot, zero coverage, and a possible support point inside an edge.
A second [check](sole-check.py) verifies every continuously low vertex against the saved direction, nested height bands, original source and archive hashes.
The first cross-check found that a zero bound sometimes carried a direction that could not separate the cloud.
I removed those invalid directions and repeated the test.
The positive bounds were unchanged.
The earlier attempt to resolve the Three.js addon failed before measurement.
Using the root package resolver corrected the import.
See the [preserved samples](sole-scan-03.json), hash f09dd5c30d491e224a045bdb364af223a3157b2eba37479cde2f13fad3ee41db.
