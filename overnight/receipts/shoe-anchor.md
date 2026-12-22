# One radius cannot explain these eight toe distances

The revised display keeps the supporting foot steadier.
On an opposite-foot touch, the revised marker follows its simulated point to within 0.70 mm but the shoe ends more than 10 mm short of the ball.
I checked whether changing the common 55 mm collision radius would remove this discrepancy.

I used the frozen [surface witness](../skinned/stance/contact-witness.json).
The first calculation rebuilt all 252 vertex positions from the stored joint transforms, weights and bind points, then projected the ball centre onto the recorded material face, including edge and corner cases.
Every recorded closest point agreed within 0.000001 mm.
This is an independent calculation on the recorded faces.
The source program selected the faces, so the check cannot rule out a missed closer face elsewhere on the mesh.

## Equal distance at the same instant

The required effective radius at a given instant is the distance to the simulated marker minus the distance to the shoe surface.
Both clearance calculations subtract the same ball radius.
First use the eight toe entries in the revised replay, keeping the four mirror pairs together.
The two wide misses, two heel entries and two existing overlaps cannot support this particular radius test.

| Delivery | Effective radius at the recorded point, mm | Surface clearance, mm | Difference in direction, degrees |
| --- | ---: | ---: | ---: |
| Reference | 57.48 | -2.49 | 9.12 |
| Other foot | 44.54 to 44.65 | 10.34 to 10.46 | 7.55 to 7.64 |
| Far | 51.88 to 51.98 | 3.02 to 3.11 | 2.30 to 2.67 |
| Near | 51.25 | 3.74 | 12.44 |

Clearance is positive when daylight remains between the shoe and ball.
A negative value means the visible surfaces overlap.
The last column compares the directions from the nearest shoe point and from the collision marker to the same ball centre.
It does not measure the eventual flight direction.

For eight fixed poses the required radii span 44.538 to 57.477 mm.
Even the midpoint radius, 51.008 mm, misses one clearance by at least 6.469 mm.
Replacing the simulated target with the displayed marker gives a worst error of at least 6.885 mm under the same test.
This rejects changing one radius as an explanation of the recorded surface offsets at a tolerance of 2 mm.
It does not establish the correct first impact time after changing the geometry, nor does it constrain a point that can move relative to the toe.
For that, replay the incoming ball independently and recheck the moving triangles.
No training or holdout claim follows from these examples.

[Code](shoe-anchor.mjs) and [full calculations](shoe-anchor.json) include the original pose, misses, heels and overlaps.
Use Node 24 to run shoe-anchor.mjs in the receipts folder.
The default verifies the saved digest and all outputs without changing them.
