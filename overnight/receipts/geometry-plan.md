# Is the reported 38.947 mm overlap a sphere penetrating a boot?

First check the reporting convention.
The receipt ball/support/metrics.mjs:144 measures a planar separation whenever bottom clearance is at most 0.12 m.
The general ball convention in src/physics/types.ts:1-2 is bottom clearance, not centre height.
This can create a sharp discontinuity at the top of the existing flat model.

Use the two previously reported one-step errors as forensic inputs.
Check the original diagnostic and compare it to a separate geometric hypothesis: a sphere of radius 0.11 m against a vertical circular cylinder of radius 0.10 m and height 0.12 m on level turf.
The cylinder is an interpretation of dimensions, not a measured shoe.
Try to reject a numerical or coordinate mistake using independently implemented signed distance in the locally installed MuJoCo version.
Check symmetry, tangent, separations, penetrations, a 90-degree rotation, a reversed pair and a rim case.
Vary bottom height at fixed horizontal separation and horizontal separation at fixed height.
A nonzero disagreement between the two different geometries does not by itself require changing the shipped model or prove what occurred earlier during the step.
Keep the world state and contact solver untouched.
No full simulation.
Budget 5 CPU seconds.
The upstream API is [mj_geomDistance](https://mujoco.readthedocs.io/en/3.3.7/APIreference/APIfunctions.html#mj-geomdistance).

## What happened

On the two failed endpoints, the horizontal disc test reported 38.947 and 25.054 mm of overlap.
Using a sphere against an upright cylinder at those exact heights gave positive clearances of 20.756 and 28.781 mm.
The independent [MuJoCo sphere and cylinder implementation](https://github.com/google-deepmind/mujoco/blob/3.3.7/src/engine/engine_collision_primitive.c#L288) and a closest-point calculation agreed within 6e-17 m in 780 comparisons including rotations and reversed query order.
On the deliberately chosen 120-position stress grid the planar diagnostic included 23 positions outside the cylinder and missed none strictly inside.
This grid is not a frequency estimate.

The correction to the interpretation matters.
A planar overlap happened in the earlier model.
It is not evidence the physical sphere was embedded 38.947 mm in a boot.
The working hypothesis is that the flat contact trigger produces a very different constraint from the rising edge of a bounded surface.
The next solver experiment must include the path into and out of the contact.
Endpoint distances alone do not rule out an earlier real hit, and the two heights were reached under the old contact law.
No slipping requirement or impulse accounting was relaxed.
See geometry.json and rerun the unmodified diagnostic in the existing research environment using geometry.py.

## Checking the path, rather than just the endpoint

I checked the saved 9855801 and 9855803 incidents against the closed-form solution for a vertical fall with quadratic drag.
The spin axis starts parallel to the fall.
With terminal speed V, initial downward speed u and drag factor b, the drop is log(cosh(g t / V) + (u / V) sinh(g t / V)) / b.
I solved for zero radial clearance against the boots approaching from both sides before either could react.
This avoids both the engine's flight intervals and the numerical collision search.
The falling-rim.py calculation agrees with the independent swept measurement to within 0.16 microseconds.
Reflecting the lane leaves the times unchanged.
Moving the assumed boot top by 10 mm shifts first contact by several milliseconds.
Boot shape is an important modelling decision.

| Case | Original first response | Early height variant | Sphere and cylinder if allowed to keep moving |
| --- | ---: | ---: | ---: |
| 9855801 | 8.333 ms | 3.289 ms | 25.175 ms |
| 9855803 | 8.333 ms | 3.289 ms | 26.834 ms |

In the histories already altered by earlier contact, 44 stock impulses and all 28 from the first height variant occurred with positive sphere clearance from the finite cylinder.
The smallest clearance in the latter was 0.607 mm.
The earlier 39 mm horizontal overlap cannot be read as physical penetration of that three-dimensional surface.
The alternatives make different predictions, and both histories require a later trial with a coherent shape and real support response.
No claim about a measured shoe follows from this comparison.
See falling-rim.json for the source hashes and all four cases.
