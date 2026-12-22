# Measuring the first incoming touch

The question is whether one asset and the existing movement can predict a viewer's first contact without using the viewer at runtime.
The comparison holds the movement and ball release fixed and asks the same question of the original spheres, a candidate built from the boot, and a separate measurement of the skinned player.
The [source review](SOURCES.md) explains the choice of existing tools, conservative bounds and explicit uncertainty.
The [selection criteria](SELECTION.md) and [code hashes](freeze.json) predate the new cases.

## Keep the incoming path independent

1. Read the actual starting ball, spin, saved movement, command records, both sides, actor order and any recorded stopping condition.
   The encounter source, saved traces and prior pose witnesses are hash checked.
   Reproduce the saved sphere actor, side, part, step, approach speed and pre-impact states.
   Whole incoming states must agree exactly.
   Each incident position, velocity and spin component at the original fractional impulse must agree within 1e-10.
2. Copy the release and advance the project's dry, windless ball at 120 Hz with no shoe.
   For every fractional time use a copy at the preceding whole key and integrate that fraction once.
   Never interpolate between a pre-hit state and a deflected state.
   Recorded later ball samples are irrelevant, including when the candidate predicts a later time.
   In [five tail checks](limits.json), removing every stored ball after the original impact left both first results unchanged.
3. Carry forward only motion fixed independently of the alternative ball.
   Stop at the earlier recorded screen, record end or first possible new decision when a chosen player's command remained open at the original hit.
   A decision tick is six movement steps.
   Reject an earlier rejected impulse split.
   Clear through an unresolved boundary is unsupported.
   No decision is rerun on a changed ball after contact.
4. Work in pitch XYZ with Z up, metres, seconds and m/s.
   Add the fixed 0.110 m radius once to bottom clearance to obtain the sphere centre.
   The old 0.055 m toe and heel radii belong only to the baseline.
   A grounded ball can touch a raised boot.
   Its ground flag, centre height, lowest sole, clearance and surface distance are separate fields.

This construction uses the supplied initial state and achieved movement.
An isolated impulse or post-touch recording cannot recover an unknown initial phase.
Only the first arrival is interpreted.
The roll, bounce or subsequent contacts of a ball that has already met the predicted boot are outside this study.

## Independent observation

The reference uses the existing close-detail actor and its absolute pose reader in memory.
It applies recorded clocks and weights, blends, facing, yaw, clearance and the existing leg solver without a ball target.
No frame is drawn.
There are 1,856 boot triangles per side, including the heel, and 22,124 other triangles per near actor.
The body is screened independently of the candidate.
Its first arrival prevents boot credit.
The experiment also measures the actual lower-detail mesh and the earlier supporting-foot pose convention as separate challenges.

The reference reads the full player's indexed skinned geometry, bind matrices and bone weights.
It evaluates joint-transformed positions relative to the moving ball for the interval search.
A separate scan uses Three's own getVertexPosition and closest triangle code for every face of the reported boot.
This scan recovers the world point, face, normal, material indices, barycentric weights, bind position and sole height at the same time.
The [saved witnesses](final/witness.json) reproduce 28 prior face records with 252 vertex comparisons, zero measured vertex difference and maximum centre difference 2.23e-13 mm or less.
A prior repeated penetration remains useful as a pose witness but cannot become a new first arrival.
The reference never loads the proposed shoe bake or uses candidate hit times to start its search.
The two systems intentionally share motion, asset origin, the physical radius and the free-flight and single-strike laws.

### Catch entry and exit between clear keys

For a proposed time interval, consider a triangle's three vertices relative to the ball centre at each end.
Under linear vertex motion, every material point lies inside the convex hull of these six points.
The closest point on the averaged triangle gives a direction for a separating plane.
The least projection of the six endpoints in that direction bounds the entire triangle from below.
A zero direction rejects nothing.
The plane works even if the closest location moves from an edge to a corner.
A distant root screen and union boxes of the influencing joints reject further empty intervals.
The root screen can be disabled.

The reference subtracts the physical radius and an extra allowance from this lower bound.
For a width w measured in movement steps, the nominal allowance in metres is 0.014 w squared plus 0.0008 w plus 2e-10.
A bounce forces at least eight initial subdivisions with at least six times the variable part of the allowance.
Any interval still in doubt splits left first, with a new posed mesh and reintegrated ball at each interior evaluation.
Normal depth 21 corresponds to at most 0.00398 microseconds in one full key.
A possible overlap alone cannot supply a time.
Require an outside-to-inside sign witness, then verify the result by the direct face scan.
Occupied starts, unresolved tangencies, limits on subdivision, conflicting actors within 0.00024 key or indistinguishable first surfaces cannot earn a contact.
A clear pass is searched again for its closest approach within 30 mm with a 0.01 mm refinement tolerance.
A more distant clearance is a lower bound.

These exclusions bound the affine motion model.
The extra curvature allowance is empirical for the nonlinear rig and free path.
It is not a proof for arbitrary animation, a discontinuity, a mathematical tangent or a different motion asset.
A reported bracket is numerical resolution under this model.
The bracket alone does not establish physical accuracy.

### Validate the event and its direction

Every accepted hit is checked using complete boot scans immediately before and after entry with opposite signs.
At entry every other boot must have positive gap.
The normal points from the contacted material toward the centre.
Differentiate the same three material vertices with fixed barycentric weights.
Changing the nearest point at each derivative sample would include motion of the contact location across the shoe.
The reference compares centred derivatives with the smaller of 1/1024 key and 80 percent of the distance to an adjacent key, then one quarter of that window.
It also checks the signed rate of decrease of distance against the projection of material velocity minus free ball velocity along the normal.
Require a positive measured approach over 0.0001 m/s, an applied strike, absolute surface residual at most 0.002 mm and disagreements at most 0.05 m/s.
A window below 0.000001 key is unresolved.

Use the original strike function once on a private copy of incoming position, velocity and spin.
Compare the angle between contact normals, absolute closing-speed differences, Euclidean material-velocity differences and the three-dimensional exit direction before any ground or second-body response.
Use the same strike function with each detector's own contact data.
The reference is independent of candidate geometry and velocity calculation.
It does not validate the physical coefficients of the shared strike law.

## What the candidate needs

The offline builder in bake.mjs calls the project's existing boot and Surface constructors at their source scale.
It stores 962 vertices per foot, each as XYZ relative to the Foot joint and the source ToeBase influence.
The remaining weight belongs to Foot.
Each side retains its own positions and weights.
An equality check permits sharing one 1,856-triangle Uint16 index buffer.
The two four-float arrays use 30,784 bytes and the shared topology uses 11,136 bytes, excluding small descriptors and temporary working storage.
The [compressed bake](bake.json.gz) is 36,685 bytes.

At runtime, numeric motion tracks, active weights, clocks, facing, ankle XY, yaw and sole clearance determine the two rotations.
The chain proceeds from Hips through UpLeg, Leg, Foot and ToeBase.
Blend the rotations and transform the bind positions using their two original influences.
Get the vertical origin by subtracting the rotated shoe's lowest local point from recorded sole clearance.
This is a coordinate conversion on a private numeric copy.
It never writes the pose, scales the shoe or uses a ball coordinate to choose any joint.
The headless path is choice.mjs, collider.mjs, envelope.mjs, faces.mjs, joints.mjs and path.mjs.
The [plain Node check](checks/final-controls.txt) loads the numeric bake and actual motion binary without the Three resolver and reproduces six unchanged right-swing recordings.

The horizontal ankle bound and joint boxes only reject intervals.
On retained intervals, use eight subdivisions per 120 Hz key.
For each linearly swept triangle, solve the point-to-triangle problem with the Gram matrix and clamped edge projections.
A separating plane gives a safe advance using the largest incident vertex projection.
At a possible touch a quadratic for a fixed material point supplies an inward witness.
Fail unresolved on an occupied start, stalled iteration, tie, nonclosing event or an exhausted 64-iteration search.
Retain the earliest valid boot across players.
Use the incident second-order backward difference of the same material point with a step of at most 1/512 key and no more than half the time since the preceding key.
Require both chord and incident closing speeds above 0.00001 m/s and a successful ordinary strike.
The baked contact point lies on the chord model.
Its visible error is always measured on the reintegrated ball and actual posed mesh, including around a bounce.

## Where the old gap comes from

At the original event the signed distance starts at the interpolated sphere marker on a ball chord.
Change one quantity at a time and take the difference from the preceding signed distance.
The changes telescope exactly to the visible gap within 1e-8 mm.
Positive means air and negative means penetration.
The order is fixed, so these are conditional contributions.
Medians of magnitudes should not be added.

| Replaced quantity at the old event | Median absolute change on 44 in mm | Maximum in mm |
| --- | ---: | ---: |
| Ball chord with actual fractional advance | 0.006000 | 0.008343 |
| Fitted marker endpoints with joint-derived endpoints | 0.004187 | 0.017380 |
| Endpoint interpolation with fractional joint clocks | 0.133690 | 0.290102 |
| Fitted height with actual sole clearance frame | 0.022113 | 0.755450 |
| Predicted ankle with solved ankle | 0.00000153 | 0.0000205 |
| Predicted marker orientation with displayed orientation | 0.0000255 | 0.0000386 |
| Same oriented marker sphere with actual triangle surface | 8.78969 | 16.34100 |

The largest deviation of the joint-axis Gram matrix from identity on the 44 was 3.82e-8.
The retained bind and face witnesses also agree.
There is no evidence that uniform scale accounts for this error.
In the new movement tests the marker-fit and sole-frame contributions can reach 7.740 mm and 5.651 mm respectively.
The ordering therefore matters beyond the original examples.
The prior fixed-face radius spread of 44.538 to 57.477 mm motivated the shape check.
No radius was learned from those eight positions.
See [signed per-row changes](mechanisms.csv) and [absolute and signed distributions](totals.json).

## Additional resolution checks

The frozen rule checks every tenth input, the 44 credits, altered labels, interior arrivals, close gaps, difficult numerical rows, wrong-foot controls and specified large residuals with four initial intervals, doubled allowance, depth 23 and no root shortcut.
It refuses credit if identity changes or differences reach 0.1 microsecond, 0.01 degree or 0.05 m/s for material or closing speed.
Direct witnesses are required on all hits regardless of refinement selection.

- For all remaining saved rows, a separate three-way split with depth 22, double allowance and no root shortcut added 82 [validation](validation-recheck.json) and 105 [broad](broad-recheck.json) checks to the original 69.
  All 256 labels agreed.
  The maximum observed time difference was 0.000139 microseconds.
  Repeated and unaccelerated predictions matched the original event fields.
- [Motion and geometry](motion-recheck.json) used that three-way split on every one of the 100 new movements at both details.
  All results agreed with their respective original measurements, including every unsupported body-first case.
  Seven close misses per detail also passed a direct all-face distance check.
- [Two-player clearances](clear-recheck.json) used two initial intervals, double allowance, depth 22 and no root shortcut on every supported new clear duel.
  All 58 remained clear.
  Ten of 116 actor paths had an in-band minimum and the maximum distance change was 0.000521 mm.
- [Reflection checks](final/reflections.json) reflect pitch X or Y, transform polar velocities and axial spin appropriately and check actor order.
  Across 62 transformations, 42 with mesh contact, first-time change was zero and the largest velocity difference was 2.53e-9 m/s or less.
  Anatomical side changes are a separate test.
- The [fresh replay](checks/repeat.txt) reproduced the complete raw gzip and summary byte for byte.
  These checks establish repeatability and sensitivity to temporal resolution on the recorded cases.
  A different rig, response order or dense crowd still needs separate validation.
