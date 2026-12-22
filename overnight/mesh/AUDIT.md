# What makes a first player contact defensible?

## Original 2201 passage

The question is whether a warning between two off-ball players makes the later arrival impossible to identify.
The original receipt conditions this question on an observed release.
It does not establish that the fitted boot produced that kick.
The [baseline](baseline.json) matches the earlier [paired result](../transfer/later/results/paired.json) and the full material event in the earlier [refinement](../transfer/later/results/refine.json).
At 4.715341770497051 s the old link test flagged Away 7's right thigh and Home 11's left thigh with their roots 35.349 and 35.887 m from the ball.
The old instantaneous edge test found nothing.
A missed edge alone would leave grazing, an occupied start and events between the samples unresolved.

| Match clock in seconds | What is supported |
| ---: | --- |
| 4.715341770497 | The imposed Away 11 pass starts at step 565 plus 0.8410124596461038. |
| 4.716666666667 | All 231 swept player pairs on that clipped release interval clear. |
| 5.312671852112 | The first unresolved leaf starts on the four-piece model, for Away 11 and Home 7. |
| 5.312671907743 | A fresh native pose has a proper right hand through right arm crossing. |
| 5.312672170003 | An exact same-path crossing supplies the upper bound on the four-piece model. |
| 5.312701924642 to 5.312702433268 | The coarser single-chord model places the same pair's first contact later. |
| 5.313025156657 | A second fresh pose shows a deeper interior crossing with different faces. |
| 6.050787320338 | The original stock comparison is retained only on the separate conditional branch. |
| 6.171200328357 | Conditional motion puts the ball on Away 6's left sock, with the nearest visible heel still 3.958 mm clear. |

The conditional old-time cut is step 726 plus 0.0944784405809191.
The real incident replaces the stock deflection.
The free ball retains its position, velocity and spin, using the ordinary match travel.
The inherited observer checks all historical private views and requests made up to the cut.
Only fresh observations of the unimpeded branch can drive the two later decisions.
Both the routine and refined material scans give zero error across 179 checked ball states.
The scans finish at step 740 plus 0.544039402860291, 120.413008 ms after the old comparison.
The contact is the sock triangle 19590 with indices 10194, 10195 and 10213, influenced by the left foot and leg.
The nearest left heel sphere marker is 0.666 mm clear and the nearest rival surface is 455.131 mm clear.
The [earlier study](../transfer/later/HANDOFF.md) documents the separate marker stop.
No marker or boot is credited here.

## Separation and witnesses

The [protocol](protocol.md), [local test plan](tests-plan.md) and [rounds](feedback.json) distinguish the hypotheses from their results.
The [Tight Inclusion work of Wang and colleagues](https://continuous-collision-detection.github.io/tight_inclusion/) warns about missed collisions in floating point and sampled tests.
That led to a one-sided separation test, explicit unresolved outcomes and a separate exact positive predicate.
This audit does not run their library or claim its guarantees.

Each body uses 13,451 close-detail vertices and 25,836 indexed triangles.
No distant player, head, hand, boot, garment or other indexed material is omitted.
The batched two-weight transform matched Three's native vertex API exactly for [1,775,532 checked vertices across 132 poses](checks/initial-sweep.txt).
The checker requires the current affine rig and weight layout.
A different rig would require renewed validation.
The one-piece height, cell and plane runs had identical all-pair and skinned-vertex hashes.
The terminal face coordinates are read from Three again and checked against the grid cells.

For each clipped motion piece the program treats all vertex coordinates as affine in time.
Every point of a moving triangle is a convex combination of its six endpoint vertices.
The whole-body box therefore encloses every intermediate face.
The height bands admit all six extrema to every potentially visited band, even when no vertex lies in it.
If either test fails, a transverse cell stores a conservative depth range for every potentially intersecting projected triangle.
The final separating planes must order every possible pair of boundary extremes on a single chosen ray direction.
A shared point would put the far boundary of one solid at least as far as the near boundary of the other along that ray.
A separating normal with nonnegative depth coefficient rules out that reversed order for that face pair.
This excludes initial containment for any bounded solid whose boundary is contained in the tested triangles.
A mesh opening supplies no evidence for an unmodelled cap, hidden skin, body thickness or anatomical interior.
The test requires no consistent winding to reject surface intersections.
It does not reconstruct a watertight anatomy or test self-collisions.

Outward uncertainty covers initial half-cell rounding and the extra half-cell if a subdivided endpoint is re-rounded for a plane.
The grid step is 2^-22 m, about 0.2384 micrometres.
Dyadic bisection of the rounded coordinates stays exact to the depth limit of 15.
The normal can be approximate because only the strict integer support inequality decides.
The comparison uses directions with components at most 2^20 and coordinates bounded by 2^29 grid units.
The resulting support differences fit in the exact integer range of binary64.
For the inherited motor disk test the threshold is twice the body radius minus 0.0000001 m.
Its minimum excess through the first risky segment is 11.898 mm.
The much smaller 0.00653 mm minimum is on the diagnostic continuation at step 644.
A positive root gap alone cannot clear a moving arm.

The [first complete release test](height.json) certifies at least 30.324 mm between the originally flagged full-body boxes.
It also clears the second close pair, Away 9 and Home 9, with 2 mm outward allowance per body on each axis.
At 4 mm per body the original height cover fails to separate that pair.
These are sufficient bounds under the stated interpolation, with no assertion of the exact minimum distance.

| Level | Earlier or complete result |
| --- | --- |
| [Whole swept boxes](trial.json) | The original pair clears, but only 230 of 231 pairs clear on the release step. |
| [Height cover over the flight](initial-sweep.json) | The first uncovered interval starts at 4.721189372 s on Away 9 and Home 9. |
| [Transverse cells](columns.json) | The first uncovered interval moves to 5.309383647 s on Away 11 and Home 7. |
| [Single-chord check](principal.json) | 144 complete segments, 33,264 pair checks, then the clear prefix of segment 144. |
| [Four-piece check](refined.json) | 362 complete segments, 83,622 pair checks, then the clear prefix of segment 362. |

The first two development flight scans continued to measure how many projections failed, including the conditional suffix.
Neither count describes a number of collisions.
The frozen observer stops the strict assessment at its first failed leaf, retains every other pair on that segment, and continues only the conditional box and root accounting.
All 231 pair identities are included on all 177 ball intervals and 176 intervening boundary bridges.
The bridges connect the two one-sided poses without anticipating a new gaze.
A failed zero-time bridge would be unresolved.
The four-piece path has 708 motion pieces and the same 176 bridges.
The original-domain counts below include the separate diagnostic suffix.

| Model | Whole boxes clear | Further clear | First failed leaf | Later conditional box overlaps | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| One piece | 81,375 | 58 | 1 | 109 | 81,543 |
| Four pieces | 203,793 | 139 | 1 | 271 | 204,204 |

The unresolved leaf alone provides only a lower bound for the first possible contact.
To obtain an upper bound, the Python reader tests successive points on that same unmodified chord.
It uses exact rational values of the binary64 endpoint coordinates and exact barycentric and orientation predicates.
For a proper crossing the two signed volumes have opposite signs, the segment fraction lies strictly inside the edge, and all three triangle weights are strictly positive.
This does not assert which feature was first to touch.
At grazing, coplanarity, degeneracy or a work limit an absent witness cannot clear the failed interval.
A different player pair could also be unresolved on that segment.
There was no competing pair on either primary path and the ball stop was well outside the two microsecond tie window.

| Posed pieces per step | Earliest unexcluded time in s | Positive by s | Bracket width in microseconds | Coverage |
| ---: | ---: | ---: | ---: | --- |
| 1 | 5.312701924642 | 5.312702433268 | 0.509 | All pairs |
| 2 | 5.312672170003 | 5.312672551473 | 0.381 | Local only |
| 4 | 5.312671852112 | 5.312672170003 | 0.318 | All pairs |
| 8 | 5.312671756744 | 5.312672042847 | 0.286 | Local only |
| 16 | 5.312671613693 | 5.312671883901 | 0.270 | Local only |
| 32 | 5.312671645482 | 5.312671907743 | 0.262 | Local only |

The [local reconstruction](localize.json) uses native endpoint poses for just the two players in step 637.
The [six brackets](brackets.json) include the exact reconstruction inputs and output fractions in conjunction with that file.
The [one-piece proof](principal-proof.json) and [four-piece proof](refined-proof.json) independently match their local brackets.
All six use Away 11 face 22003 and Home 7 face 22349.
The roughly 30 microsecond change with re-posing exceeds any one numerical bracket.
The [native direct sample](direct.json) even intersects before the coarse model's lower time.
No experiment here proves a global lower bound for arbitrary nonlinear rig motion or actual force-bearing bodies.

The direct sample uses step 637, fraction 0.5206289291381836, tick 106, zero-based substep 1.
The original [Three edge search](near-pose.json) and [saved-face replay](checks/native-proof.txt) agree exactly on the two edge endpoints and all three target vertices.
Away 11's zero-based edge 1 joins indices 11462 and 11461, both fully weighted to the right hand.
Home 7's triangle has indices 11618, 11635 and 11634, blending the right upper arm and forearm near the elbow.
The [exact positive](direct-proof.json) lies at (0.5525858394, 17.9725579214, 1.0739358459) m in pitch x, pitch y and height.
Its edge fraction is 0.5594930294 and its smallest triangle weight is 0.0000383767.
The ball is independently at pitch (1.4309753086, 11.4739756031) m.
The direct reader stops before the stock cut with 73 exact ball comparisons and no new decisions.
The [earlier sample](direct-earlier-proof.json) has no positive witness on those faces.
The [second independent sample](crossing.json) at 5.313025156657 s crosses faces 22002 and 22380, with minimum triangle weight 0.03522.
Neither positive changes a pose or decides the ball's next action.

## Support and interpretation

The retained anchor test requires the same plant object at both endpoints of the original 120 Hz step.
It is stronger than merely finding a low boot.
Endpoint clearances below are motor estimates in mm.
The [support observations](near-pose.json) do not measure normal force, available grip, planted duration inside the step or joint compliance.

| Player and foot | Start | End | Anchor |
| --- | ---: | ---: | --- |
| Away 11 left | 174.753 | 169.386 | Absent at both ends |
| Away 11 right | 16.969 | 27.035 | Absent at both ends |
| Home 7 left | 61.420 | 59.062 | Absent at both ends |
| Home 7 right | 0.937 | 2.405 | Present at the start only |
| Away 6 left at conditional arrival | 7.060 | 9.039 | Absent at both ends |
| Away 6 right at conditional arrival | 24.549 | 21.178 | Absent at both ends |

In the early exploratory crossing record the generic striking and other fields mean left and right because the support helper was called with index zero.
There is no shot or asserted striking foot at this arm contact.
For the conditional sock the support summary comes from the nearest left heel landmark.
The left boot surface reaches a minimum height of 8.136 mm at that instant.
An anchor's absence cannot establish that either player was truly airborne.
The support state, gait calibration and unresolved physical response are reasons to avoid carrying this result into gameplay.

## Scope of the ball check

The original cutoff uses the inherited 2.1 m horizontal screen and the same complete non-boot and two-boot material tests as the later study.
The refinement removes the horizontal screen by testing all 22 players, takes four pieces per rolling interval, increases the rolling margin multiplier from one to two, and raises the search depth from 21 to 23.
The inherited airborne minimum of eight pieces and a multiplier of six remains in effect.
Group pruning includes the endpoint hull of every contributing bone box.
The material reader then isolates the first possible moving ball and triangle intersection, tests entry signs with native Three on both sides and measures the speed of a fixed material point.
The original ball radius is 0.11 m and position.z records bottom clearance.
The inherited separation margin is empirical for curved motion between samples.
No claim here converts that margin into a mathematical bound on arbitrary acceleration.
The 0.05 mm near-tie and two microsecond ordering safeguards are unchanged.
Bracketing samples and velocity estimates read the prescribed path on both sides of an instant.
They supply a diagnostic only.
The observer never corrects a pose, advances a branch using a newly inferred collision, or applies a hypothetical output impulse to the live ball.
The first strict player stop always wins over a later conditional material result.

## Frozen comparisons

The [freeze](freeze.json) at 12:42:52 UTC preceded the [archive selection](checks/prior-selection.txt).
All changed cases passed the same 231-pair observer.
Each independent ball endpoint and full branch audit matched its previous result.
For both 9894601 versions all 35 saved material event fields matched as well.
The previous broad warnings and these new times use the same match clock.
Each release remains an imposed condition, even when a previous alternative passage ended in a miss.

| Case | Release in s | Prior player alert in s | First unresolved or confirmed pair | Conditional ball stop in s |
| --- | ---: | ---: | --- | --- |
| [2201 focus](principal.json) | 4.715342 | 4.715342 | Away 11 and Home 7 cross by 5.312702 on the single chord. | Away 6 left sock at 6.171200. |
| [9894601 plans](plans.json) | 1.390353 | 2.645866 | Away 9 and Home 9 are unresolved from 2.664808. | Away 7 left forefoot at 3.239777. |
| [9894601 base](base.json) | 1.389779 | 3.077854 | Away 11 and Home 7 cross by 3.084104 on the single chord. | Away 7 right forefoot at 3.131823. |
| [2201 negative](negative.json) | 8.059232 | None | All pairs clear through the measurement limit. | Miss through 8.770132. |
| [2201 pressure](pressure.json) | 8.520132 | 9.815747 | Away 7 and Home 3 are unresolved from 9.817714. | Miss through 10.941667. |

### Same seed with different plans

Both archived selectors take the first pass by Away 9 to Away 7.
The nearest opponent label is Home 11 in both cases.
Exchanging the plans changes the initial roots, other players and the later situation.
The distance to that labelled opponent changes from 5.427 m in base to 2.198 m in plans.
The selection label changes from open to middle.
Those later labels are used only to choose and report the cases.
These are two related passes with different starting states and realized releases.
One cannot assign the difference solely to a defender or estimate a population frequency.

The [exchanged-plan result](checks/selection-or-original.txt) clears 70,686 earlier pair checks before step 319.
The old Away 9 left hand and Home 9 core alert was early by 18.942 ms relative to the new lower bound.
The [first failed leaf](plans-proof.json) spans 2.664808146159 to 2.664808400472 s.
The recorded first-axis diagnostic is the 1,500,000 candidate product cap.
This conservative lower bound supplies no collision upper bound.
Neither player retains an anchor through this step.
If interaction is ignored, the left forefoot of Away 7 arrives 50.549 ms after the original touch.
The closing speed is 4.522 m/s and the contacting foot retains its plant.
A low, held boot does not remove the earlier uncertainty.

The [ordinary-plan result](checks/same-seed-base.txt) clears 94,710 earlier checks before step 370.
The old alert was early by 6.250 ms.
A [strict same-chord intersection](base-proof.json) brackets first contact between 3.084103902181 and 3.084104410807 s.
Edge 1 of Away 11's left hand face 18720 crosses Home 7's right hand face 22026.
Away 11's left foot retains its plant.
The stock comparison at 3.083262212817 s is already past at this new stop.
The ball-only path reaches Away 7's right forefoot 47.719 ms after the upper witness and 48.561 ms after the old comparison.
Its closing speed is 1.815 m/s and the contacting foot retains its plant.
No claim about the response or anatomical hand stiffness follows.

### The other two original cuts

The [negative control](checks/negative-cut.txt) preserves the pass aimed at Away 8 with Away 9 as the original actor.
All 39,963 pair tests clear at box level.
The motor disk excess is at least 631.298 mm.
Both branches miss through the measurement limit, 250 ms after the old comparison.
The next cut conditions on Away 9's actual touch and has no named receiver.
It does not extend the negative control.

The [pressure cut](checks/pressure-or-poses.txt) tests all 134,211 pair segments.
After 72,072 earlier checks the [first failed leaf](pressure-proof.json) is Away 7 and Home 3 at step 1178 from 9.817713928223 to 9.817714182536 s.
The old sleeve versus hand warning was 1.967 ms earlier.
The stored first-axis diagnostic is the same candidate cap.
Away 7 retains the left anchor and Home 3 the right.
The separate conditional path has no ball contact within the window.

## What the two failed budgets still let us conclude

The [post-freeze diagnostic](diagnostic-plan.md) keeps both original lower bounds intact.
It queries the native whole-pair edge reader from each failed leaf through the remainder of the already issued command.
No later request or score enters the test.
Each query ends at its first positive, with strict rational signs and triangle weights checked independently.
The negative samples carry no clearance credit.

Both positives happened at fraction one of an ordinary unsplit step.
That allowed an extra [endpoint consistency test](endpoint-plan.md).
The [reconstructed samples](endpoints.json) checked the selected input hash, clock, boundary side, support, ball, identical edge and target triangle coordinates and indices, and every skinned vertex on both players.
All 26,902 positions per pair matched Three exactly.
The [intervening coverage](checks/knot-check.txt) excludes every other player pair through each positive, with positive motor disk margins.
Consequently each of these particular native samples is also an endpoint of its own audited affine path.
The [exact endpoint proofs](endpoints-proof.json) supply upper bounds for those paths.
They leave the original narrow failed leaves unresolved.
This is an extra result beyond the frozen classifier and cannot be extended to an arbitrary interior re-pose.

| Case | Earliest unexcluded in s | Positive by s | Width in ms | Positive geometry |
| --- | ---: | ---: | ---: | --- |
| [Exchanged plans](plans-diagnostic.json) | 2.664808146159 | 2.675000000000 | 10.192 | Away 9 left hand face 18146 crosses Home 9 shirt face 13793. |
| [Original pressure](pressure-diagnostic.json) | 9.817713928223 | 9.825000000000 | 7.286 | Away 7 right forearm face 22246 crosses Home 3 right hand face 22035. |

In plans the same pair is the sole overlapping box pair across step 319, the intervening bridge and step 320.
The shirt triangle is weighted to the upper spine and right shoulder.
The segment parameter is 0.98697423 and the least triangle weight is 0.09559313.
The 155 comparisons have zero ball error and no new commands.
In pressure, the positive is on the right endpoint of the first flagged step, 1178.
The segment parameter 0.99998584 is very close to its endpoint.
Its exact opposite signs still show a proper crossing in the sampled geometry, with minimum triangle weight 0.09022509.
The 157 comparisons have zero ball error and no new commands.
Neither a visual overlap nor an edge sign establishes a physical impulse.

## Checking the ordinary-plan hand crossing on the native rig

For 9894601 with ordinary plans, the [same two faces at the affine upper fraction](base-native.json) gave [no positive native witness](base-native-proof.json).
The read ended in step 370 with zero ball error across 206 comparisons.
This directly illustrates the difference between straight interpolation of vertices and re-evaluation of an articulated pose.
The exact transverse crossing on the specified chord remains valid.
There is no evidence from that single negative probe for either separation or a particular nonlinear onset.
The [follow-up question](base-diagnostic-note.md) concerns the whole warned pair only through the end of the already issued instruction.

The [whole-pair check](base-diagnostic.json) supplies a different native positive in that same instruction.
The third sample, step 370 plus 0.546234130859375, is at 3.087885284424 s.
Away 11 left hand face 18092 crosses Home 7 face 22090 at the hand and forearm blend.
Its [exact segment fraction](checks/free-slot-check.txt) is 0.42243175 and the least target weight is 0.01500233.
It is about 43.938 ms before the conditional right forefoot.
This earlier negative and later positive cannot determine the first instant on unrestricted curved motion.
The hand contact itself is observable on a direct rig evaluation.
