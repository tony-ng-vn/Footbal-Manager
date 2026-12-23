# Could a deliberate step reach the incoming pass?

**Keep the step out of gameplay.**
The private observation let Away 6 cut the shoe gap from 396.422 to 88.368 mm, but the shoe still missed the ball at 6.050787320 s.
The first conditional shoe contact came 11.021 ms later at the left heel, with the right shoe 56.291 mm above ground.
Across five archived development passages the repeated request closed four gaps, produced three late heel entries and earned zero supported touches by the original instant.
Only one late entry retained a material support point.
The [25 paired measurements](trials.csv) and [decision checks](findings.json) include the misses and losses.

**The first physical limitation is off the ball.**
All 231 player pairs clear the clipped release interval on linearly interpolated mesh vertices.
Away 11's hand then crosses Home 7's arm at 5.312671908 s, 6.558 m from the ball, before Away 6's first request at 5.40 s.
The subsequent measurements hold player interactions fixed.
They cannot establish what either player would have done after a collision response.

## What happened on 2201

The [earlier replay check](../gap/HANDOFF.md) measured 370.042495 mm with just the touch cue removed.
That pose still includes the viewer's foot placement adjustments.
This experiment uses the fitted gait with no event cue or visual correction.
It reproduces the other control from that study, 396.421845 mm at the nearest shoe surface.
The independent marker is a sphere of radius 55 mm swept against a 110 mm ball.
All positive distances below are air gaps, in millimetres.

| Clock in seconds | What the test establishes |
| ---: | --- |
| 4.715341770 | Start at Away 11's original outgoing pass, step 565 plus 0.841012460. The 162 intervals to the old instant reproduce position, velocity and spin with zero error. |
| 5.312671908 | The [direct mesh check](results/arm-crossing.json) verifies the same six vertices, opposite edge signs and an interior intersection for zero, single request, retry and phase veto. |
| 5.400000000 | The original request is denied. The predicted right sole is 2.471848 mm high at 500 ms, above the 2 mm plant threshold. |
| 5.450000000 | A fresh private estimate at decision 109 admits a left step on retry. The predicted time to arrival is 526.844 ms. |
| 5.750000000 | The fitted action starts blending. Its first positive endpoint is 5.758333333 s. |
| 6.050787320 | At step 726 plus 0.094478441, gait, zero and the original request leave 396.422 mm at the right forefoot and 404.209 mm at the right toe marker. Retry leaves 88.368 mm at the left heel, 82.339 mm at its marker and 97.692 mm at the nearest other body surface. |
| 6.061802411 | The separate heel marker crosses on the straight chord. It causes no ball response. |
| 6.061808245 | At step 727 plus 0.416989422, tick 121, substep 1, the first closing shoe triangle is left heel face 20684. The next body surface is 29.010 mm clear. The step branch ends here. |
| 6.100000000 | The unassisted branch ends with 226.283 mm at the shoe and 232.057 mm at the marker. This is the end of the command already issued at 6.05 s. |

The old instant is the primary comparison.
A separate conditional branch skips the old impulse and uses only the remaining 49.213 ms of the issued command.
It stops at the first surface, unresolved event, exit or command end.
No later stock observation, recorded touch, future trajectory or new decision is used to extend the branch.
The left sock reported at 6.171200328 s by [Later](../transfer/later/HANDOFF.md) belongs to a different, longer experiment.

## What the player knew

The [receipt](inputs/receipt-2201.json.gz) carries the actual private readings.
Away 6 saw the ball at (1.306028, 10.709782) m and (1.237384, 10.293923) m on ticks 108 and 109.
Their difference over 50 ms gives (-1.372885, -8.317174) m/s, matching the private estimate exactly.
The [older routes](results/route.json) independently agree on both Away 6 passages.
They lack the three other pairs of samples.
The second 2201 receipt segment and short instrumented 2204 and 2205 prefixes supply those observations.
Every launch was checked against the two actual earlier sightings.

The actuator receives its own current body, ordinary boots, physical clock, receive flag and private estimate.
It receives no actor label, destination, true ball, impact time or evaluation cut.
All 22 actors use the same rule.
The existing motor still follows the recorded steering commands.
Positions, velocities, facing, phase and original motor flags match from kickoff to the last available endpoint.
Commands regenerate the remaining endpoints.
The observer alone sees the free incoming ball.
There is no added boot speed, ball attachment, replacement target or outgoing trajectory.

The first trial uses [Transfer's original response](../transfer/HANDOFF.md).
Retry reopens a refused request only when the next fresh observation qualifies.
It retains the original speed, ETA and three support checks at 500, 550 and 600 ms, the mirrored fitted leg motion and the 300 to 800 ms blend.
The ordinary opposite boot keeps its original motion and lock rules.
All recorded opposite ankle, toe and heel displacements from ordinary gait are zero during the blend.
The skinned surface can still move relative to those fitted markers.
The additional phase test can only veto a proposed launch.

Withholding Away 6's delivered track restores the unassisted miss.
Withholding other players' tracks or later readings after launch leaves the same heel entry.
Removing only observation 109 delays the step by one decision, leaves 236.057 mm at the cut and produces a later heel at 6.077263143 s.
These [interventions](results/sight-focal.json) isolate actuator input while keeping perception, steering and other match history fixed.

## Falsification on the same input and other approaches

The [preselection](protocol.md), [decision rule](selection.md) and [freeze](freeze.json) precede the additional trials.
These five incidents are development examples with known earlier results.
Two use different imposed releases in 2201.
They provide no independent estimate of success in a new match.

| Seed and receiver | Cut in s | Zero shoe / marker in mm | Retry shoe / marker in mm | Conditional endpoint of retry |
| --- | ---: | ---: | ---: | --- |
| [2201 Away 6](results/panel-focal.json) | 6.050787 | 396.422 / 404.209 | 88.368 / 82.339 | Left heel at 6.061808 s, 11.021 ms late. |
| [2201 Away 9](results/panel-short.json) | 8.520132 | 269.009 / 279.451 | 269.009 / 279.451 | Miss through 8.550000 s, 202.729 / 207.335 mm left. |
| [2203 Away 6](results/panel-approach.json) | 6.101887 | 340.307 / 348.211 | 187.091 / 192.396 | Miss through 6.150000 s, 74.292 / 79.975 mm left. |
| [2204 Home 7](results/panel-home.json) | 3.185184 | 366.705 / 372.745 | 27.535 / 31.452 | Right heel at 3.193800 s, 8.616 ms late. Marker still 12.052 mm clear. |
| [2205 Away 11](results/panel-away.json) | 3.133269 | 269.901 / 278.002 | 21.698 / 23.313 | Left heel at 3.141215 s, 7.946 ms late. Marker still 5.016 mm clear. |

The single request produced both late heels in 2204 and 2205.
Retry added only the unsupported 2201 heel.
The short negative named Away 8, but Away 9 was the original first player.
The latter got permission only 100 ms before command end, too late to start the fitted movement.
On 2203, retry ended 3.797 mm farther from the ball than gait despite its smaller gap at the cut.
[Dropping tick 111](results/sight-approach.json) changed that cut gap to 438.140 mm, 97.834 mm worse than ordinary gait.

At the focal launch the original cadence was 2.350 cycles/s.
The preceding 50 ms of actual phase motion implied 1.549 cycles/s and predicted support on the other side.
At 550 ms the original forecast missed the achieved phase by 0.454 cycles.
The [agreement veto](results/clock.json) removed both possible Away 6 launches.
Across all five passages it produced one movement, in 2205, and increased that shoe gap by 4.691 mm.

The [timing bound](results/envelope-focal.json) considers one independent launch at each of 27 real fresh receive decisions for Away 6.
It relaxes only ETA for diagnostic purposes.
Six slots pass the original foot gate, ticks 95, 98, 102, 103, 109 and 110.
The first four fall outside the player policy and return to gait by the cut.
Ticks 102 and 103 also exceed the 12 m/s speed warning.
None arrives on time and none of the 17 observable support predictions holds.
Only the final two yield late heel entries.
This bound covers those single launches with this motion and the frozen run.
It says nothing about a different approach or every possible human step.

## Support, ground and earlier obstructions

The [Feet criteria](../feet/follow-through/HANDOFF.md) require a retained opposite anchor and one common material point within 3 mm of the ground moving at most 5 mm.
The supplemental measurements also inspect the last 50 ms before entry at quarter-steps.
The longer centered interval, ground response, load, friction, recoil, exit direction, repeat touches and recovery remain unresolved.

| Case | Support at the first shoe entry | Other failure |
| --- | --- | --- |
| [2201](results/stance-focal.json) | Left sole 93.764 mm and opposite right sole 56.291 mm high. Neither foot holds. | Forward toe speed 2.489 m/s, closing 6.393 m/s, normal z -0.0387. |
| [2204](results/stance-home.json) | Left point 10980 drifts 1.639 mm over the full chord, 0.449 mm up to entry and 3.832 mm in the preceding 50 ms. The anchor holds. | The right toe moves backward at 0.709 m/s. Contact age 643.800 ms lies outside the launch window. Normal z -0.2412. |
| [2205](results/stance-away.json) | Right sole 1.828 mm high, no retained anchor, 7.458 mm drift up to entry and 7.885 mm over the full chord. | Root speed 0.024 m/s, backward toe speed 0.734 m/s, age 641.215 ms and normal z -0.2394. |

All three contacts are heels with the ball on the floor and the normal pointing down.
Each fails the forefoot and 3 m/s forward toe criteria.
The driven toe's peak forward braking from age 550 ms through the available command chords was 173.862, 184.805 and 157.119 m/s^2 respectively, above the 130 m/s^2 project warning.
Neither warning scale is a human limit.
The four active retry blends peak at 8.734 to 11.893 m/s across ankle, heel and toe, with maximum successive changes of 2.303 to 2.824 m/s per step.
All four requested ankles remain inside the 0.831248 m reach during the blend.
Before it, ordinary gait on 2201 exceeds the low-hip screen by 28.298 mm and requests 5.743 mm beyond the posed hip limit.
The actual rig stays within reach, but its opposite toe can differ from the fitted marker by 64.408 mm.
The [motion audit](results/audit-focal.json) and [count correction](CORRECTIONS.md) preserve those distinctions.

The loose 2201 thigh warning at release is 30.325 mm clear under full mesh boxes.
The [remaining number 9 pair](results/release-pair.json) separates under swept face boxes.
The next loose warning at 5.293474 s is a hand near a sleeve.
The [independent four-piece result](inputs/mesh/refined-proof.json) brackets first contact on that model at 5.312671852 to 5.312672170 s.
The [native pose](inputs/mesh/direct-proof.json) proves an intersection inside that interval.
There is no corresponding proof of the earliest unrestricted nonlinear contact.
On 2204 the bounds for Away 9's torso and Home 9's left hand overlap at 2.643014 s.
On 2205 Away 7's right hand and Home 11's left hand warn at 3.099910 s.
Those last two warnings remain unresolved.
No warning involved a receiver, and neither miss had an earlier limb warning.

The [finer sweep](results/refinement.json) kept the same 2201 face and time across 3,608 player intervals without actor culling.
The chord marker leads the material by 5.834 microseconds and the integrated-ball marker by 6.807 microseconds.
Removing the comparison split shifted the local material root by only 0.000146 microseconds.
All three entries survived finer searches and actor-only delivery.
All disappeared when that actor's private input was withheld.

## Decision and handoff

Keep gameplay unchanged.
The next test should predict the opposite plant from the same achieved phase and steering history the motor uses, then require a grounded forefoot approach before granting a step.
Retest the short miss and the 2203 one-observation loss alongside the other passages.
A physical continuation of 2201 also requires resolving the off-ball hand and arm interaction.

The reviewed base is fa0d8af952a83b95c6d4e3617247448be6d6aa90 in $EXPERIMENT_CHECKOUT.
The [research-only patch](step.patch), [checks and commands](CHECKS.md), [20 feedback records](feedback.json), [resource accounting](resources.json) and [aggregate hashes](SHA256SUMS) accompany this handoff.
The trials and repeats ended at 13:22:44 UTC on December 22, 2026.
The original turn was interrupted before packaging.
Only the documentation and final integrity check resumed after the user's request to continue.
