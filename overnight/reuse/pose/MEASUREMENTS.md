# Player Lab motion comparison

## Recommendation

Keep the current Three.js player, CMU motion, boot phase and visible glance.
Changing only the look input moved the shoulders closer to the reference by a median 2.805 degrees on eight sustained speed-matched pairs.
Six improved and two got worse.
The [screen set before this test](protocol.md) required 10 degrees, eight pairs and four contributing tracks per side.
The two other stock games each supplied just two comparable sustained runs.
There is no basis here to replace the controller, prescribe a torso lead or change the step period.

The next question is how the player chooses a whole-body heading while moving with the ball off to the side.
A uniform forward-facing adjustment would also affect runners watching play behind them, where the observed difference went the other way.
The sample cannot establish what a particular player intended or whether a viewer would prefer a change.

## Start with the available speeds

Credit goes to [SkillCorner](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/data/bodypose/README.md) for a single 12.32 s counterattack.
It is the only external movement sample in every row below.
The game is the original 20 s Player Lab opening on 2201 unless explicitly labeled otherwise.
No reference player is paired by identity, role or game event.

The 0.5 m/s histograms overlapped by 72.21% for all valid movement measurements and only 30.82% for quiet running.
Overlap is the sum of the smaller of the two normalized frequencies in each speed bin.
Quiet means 1.2 s of consecutive observations at or above 2.5 m/s, with a speed range at most 1.25 m/s and a travel heading span at most 15 degrees.
There are 25 centres on a 20 Hz clock, plus the observations needed for the centred speed estimate.
The earliest qualifying windows per track are disjoint and selected before looking at any limb.
A quiet run can still include action or contact.

The following histogram shows unmatched supply before selecting pairs.
Each # represents one qualifying window and the left endpoint of each bin is included.

```
Mean m/s     SkillCorner             Stock 2201
2.5-3.0       5 #####                 3 ###
3.0-3.5       8 ########              2 ##
3.5-4.0      15 ###############       0
4.0-4.5       9 #########             0
4.5-5.0       3 ###                   1 #
5.0-5.5       3 ###                   2 ##
5.5-6.0       0                      15 ###############
6.0-6.5       1 #                     0
6.5-7.0       0                       0
7.0-7.5       1 #                     0
```

There were 45 runs across 14 reference tracks and 23 across 12 game tracks, with median mean speeds of 3.739 and 5.859 m/s.
The largest common set within each bin and a 0.20 m/s caliper was eight pairs, discarding 37 and 15 runs.
Matching minimizes total absolute speed mismatch after maximizing pair count, without reuse.
Eight reference tracks and five game tracks contributed.
Their median speeds were 3.068 and 3.049 m/s, with median absolute difference 0.073 and maximum 0.090 m/s.
The selected mean-speed histograms coincide, but the within-window histograms overlap by only 79.0%.
Across 200 corresponding centres the median speed difference was 0.119 m/s and the 90th percentile was 0.291 m/s.
Restricting every pair to a within-window 90th percentile at most 0.35 m/s kept six shoulder pairs with a +85.749 degree difference.

## What the bones show

A positive angle difference means the game's forward axis points farther away from its direction of travel.
Every difference below is the median of the within-pair differences of absolute angles, in degrees.
The two separate medians do not generally subtract to that number.
Ranges account for the supplied joint radii conditionally, with fixed observed travel and retained samples.
They are sensitivity bounds and have no stated population coverage.

| Original quiet measure | Pairs | Reference median | Game median | Paired change | Conditional range | Larger / smaller |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Shoulder to travel | 8 | 14.100 | 117.711 | +66.782 | +47.438 to +80.426 | 7 / 1 |
| Pelvis to travel | 6 | 9.019 | 132.229 | +90.990 | +38.463 to +97.426 | 4 / 2 |
| Shoulder to pelvis | 6 | 16.590 | 5.522 | -8.997 | -75.805 to +5.522 | 1 / 5 |

All 200 shoulder centres were retained.
The hip uncertainty mask dropped 26 centres, leaving 174 common centres and only 138 in six pairs with enough consecutive support.
The stricter quality mask kept six shoulder pairs at +61.913 degrees and only two pelvis pairs.
Ignoring front versus back and measuring the acute shoulder angle reduced the paired change to +29.617 degrees.
Five of eight game runs and one of eight reference runs had a median shoulder offset above 90 degrees.
All five game cases were in the 2.5 to 3.5 m/s band and all five meshes pointed rearward too.
The median absolute shoulder-to-mesh angle was 6.316 degrees.
Removing each contributing game track in turn left shoulder differences from +40.161 to +125.741 degrees.
Requiring the ball to stay at least 5 m away left six pairs at +106.774 degrees.
Keeping the speed-estimation margins disjoint left seven pairs at +118.584 degrees.
The scale of the effect depends heavily on who can be compared.

For the display control, a disposable copy passed the achieved body heading as the look input to the original animator.
The independent second sampling changed the left shoulder position at 6,960 of 8,206 live observations.
Every corresponding root, midHip, hip and knee position and the game replay digest stayed identical.
The diagnostic improvement is the reduction in absolute discrepancy from the paired reference shoulder angle, calculated within each pair.
The median 2.805 degree gain had a conditional range of 2.805 to 2.828 degrees.
In 43 brief pairs it was 3.545 degrees, with 30 closer, seven farther and six ties.
With brief travel sectors matched, the gain was 3.266 degrees on 20 pairs and its range included zero.
With relative ball sectors matched, the gain was 1.890 degrees on 25.
This intervention cannot justify suppressing the visible glance or changing gameplay perception.

## Keep the games separate

The comparison code and primary decision were [frozen](freeze.log) before the reversed and swapped-plan games.
These are different Player Lab inputs held out for this comparison.
They reuse the one external phase and do not supply independent human validation.
Joint runs the exact four runtime modules from the approved patch with its own fixture, stream, candidate events and timed reception.
Different game versions select different intervals, so differences across rows are not paired controller improvements.

Each angle cell shows the median paired change in degrees followed by the number of usable pairs in parentheses.
Quiet overlap and counts are measured before matching.
The speed error is the median absolute mean-speed mismatch in m/s across all quiet pairs before masking.

| Game | Events | Quiet windows | Overlap | Paired | Speed error | Shoulder | Pelvis | Strict shoulder | Gain from removing glance |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [Stock 2201](stock.json) | 32 | 23 | 30.82% | 8 | 0.073 | +66.782 (8) | +90.990 (6) | +61.913 (6) | +2.805 (8) |
| [Joint 2201](joint.json) | 30 | 23 | 26.38% | 7 | 0.031 | +46.281 (6) | +28.392 (4) | +3.897 (3) | Untested |
| [Stock reversed 2202](reversed.json) | 32 | 14 | 13.81% | 2 | 0.084 | +0.484 (2) | -1.458 (2) | -45.578 (1) | +4.559 (2) |
| [Stock plans exchanged 9869000](exchanged.json) | 32 | 20 | 10.00% | 2 | 0.028 | +24.176 (2) | +18.705 (2) | +7.463 (1) | +2.999 (2) |

### The actual receiving passage

Each 2201 version independently selected its own pressured reception at event index 9, decision tick 121, event time 6.050787 s.
The three-second approach starts at tick 61 and the last speed centre is tick 117 so its chord ends at tick 121, before contact.
Of 57 possible start indices, 24 end too late, 32 dip below 2.5 m/s and one exceeds the speed range.
Neither version supports even one sustained window.
The secondary 0.60 s analysis yields two pairs per version across a single simulated receiver.
In stock their mean speeds agree within 0.0028 m/s, yet matching individual samples by speed bin gives only 61.54% overlap.
Its shoulder difference was -3.092 degrees with one larger and one smaller, bounded by -21.486 and +9.786 degrees.
Joint also gave -3.092 degrees to three decimals.
Neither version retained a pelvis pair.
Neither reserved stock variation had a qualifying reception under that selector.
No passage was borrowed from another version or substituted for the missing evidence.

### Where the shoulder difference disappears or reverses

Requiring the same signed travel sector or the same relative ball sector in addition to speed leaves just one usable sustained shoulder pair apiece in stock 2201.
Requiring both leaves none.
The following secondary results use disjoint 0.60 s windows of 13 measurements.
The speed-only column reports usable shoulders over all matched windows.
The middle columns independently match on speed and ball sector using the actual ball for scoring only.
The final two columns additionally match on the dominant signed direction of travel.

| Game | Speed only | Ball ahead | Ball across | Ball behind | Speed, ball and direction | Conditional range |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Stock 2201 | +44.901 (43/48) | +11.845 (11) | +36.509 (11) | -93.950 (3) | +17.126 (13) | -1.617 to +26.748 |
| Joint 2201 | +40.535 (49/54) | +14.215 (17) | +36.510 (11) | -85.299 (4) | +22.944 (12) | +4.641 to +36.861 |
| Stock reversed 2202 | +26.906 (39/44) | +3.782 (15) | +43.473 (15) | -86.492 (3) | +1.193 (18) | -16.378 to +8.999 |
| Stock plans exchanged 9869000 | +32.944 (35/39) | +18.243 (12) | +32.117 (12) | -85.446 (3) | +10.421 (15) | -7.440 to +26.234 |

Ball bearing is the median absolute angle to travel, with boundaries at 60 and 120 degrees.
At least 80% of centres must have a detected ball 2 m or farther away.
These groups describe pitch geometry and cannot establish attention.
Only three stock 2201 brief across-ball pairs survive a same-side bearing check within 15 degrees.
The three behind-ball comparisons there share just one reference track.
Front-back ambiguity matters especially there, since folding the angle around 90 degrees changes the behind-ball contrast to +58.072 degrees.

At matched speed and signed travel direction alone, 20 stock 2201 brief shoulder pairs give +16.219 degrees with a range from -1.793 to +24.118.
Along +X, 11 shoulders give +11.316 degrees with a range crossing zero and eight pelvis pairs give just +0.203 degrees.
Along -X none of three pairs retain shoulders.
Along +Y eight give +25.819 degrees, while the only -Y pair gives -10.275 degrees.
The signs are common pitch coordinates, independent of which way a team attacks.
The apparently large pooled shoulder difference cannot support a universal angular correction.

## Timing, knees and arms

Travel-only cuts used continuous 1.2 s runs at or above 1.5 m/s with a single central halfway crossing and 25 to 120 degrees of net turn.
The first and last three headings define the endpoints after unwrapping.
Pairs match entry speed, turn direction and turn size band as specified in the [protocol](protocol.md).
Positive lag means the measured body axis crossed its own halfway angle after the travel vector did.
This timing describes a visible rotation and cannot date a decision.

There were 17 reference turns and 73 game turns, nine pairs across seven and nine tracks, with only one pair in the positive rotational direction.
The median entry speed difference was 0.049 m/s, but the median instantaneous mismatch was 0.897 m/s.
The nine reference shoulder windows had four missing or masked, two opposite, two ambiguous and one with uncertain turn sign.
Only that last window yielded a nominal paired halfway time, +0.25 s in the reference versus +0.20 s in stock.
The apparent difference is one grid step and fails the direction check.
There was no paired nominal pelvis time.
Joint, reversed and exchanged produced six, nine and four matched travel turns respectively.
None of the four games yielded a reliable paired lead or lag for either axis.
Synthetic turns through angle wrap recovered known early and late shifts of 0.15 s.
The lack of a measured lead is missing evidence.

The extra timing signal is half the left-minus-right difference in hip-to-knee projections on travel, each divided by its own 3D segment length.
A return requires three alternating switches confirmed by two consecutive values beyond a +/-0.08 deadband.
Full cycles occurred in eight reference windows and only three stock windows.
The other game windows had one with no switch and four with partial cycles.
The three complete pairs had median periods of 0.575 and 0.600 s and a paired change of 0.000 s.
Two intervals averaged within a window can give a half-tick median.
Changing the deadband to 0.04 kept six pairs at +0.025 s and 0.12 kept one at -0.025 s.
These censored data cannot establish equal cadence or justify retiming.

The 90th minus 10th percentile knee projection range was 0.759 versus 0.465 in the eight quiet pairs.
The paired change was -0.251, smaller in seven.
Tightening the uncertainty ratio from 0.75 to 0.60 retained five at -0.264.
It fell to -0.003 on the two reversed sustained pairs and changed to +0.056 in the two brief stock receiver intervals.
The upper-arm range changed by -0.069 in the travel frame but +0.075 in the shoulder frame.
In 38 brief pairs the arm change of -0.203 became -0.001 in the shoulder frame.
The axis choice changes the interpretation.
Neither motion range supports rescaling the animation, and no limb measure identifies a plant, force, kick or contact.

## Which layer to test next

The [additional request audit](attribution.md) followed the frozen comparison after the games had been examined.
It is exploratory.
The [engine](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/small-match/engine.ts#L128-L149) yields a picture before applying six physical steps.
The check therefore compares the heading requested at tick t-1 with the achieved mesh and measured bones at t.
It rejects a replay cut, missing prior request or different stream.
The official match observer reads the private view and request without changing either.

In [stock 2201](target-stock.json) the preceding request and mesh heading agreed to six displayed decimals across all 200 common quiet observations.
The existing [runFacing function](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/eleven/decisions.ts#L287-L320) reproduced all 200 requested headings using the private ball estimate, self state and issued destination.
Numerical agreement identifies a compatible calculation, without proving which call site executed.
All five runs with rearward shoulders already had rearward requests.
They contributed 75 cover and 50 support observations, with a fresh private ball reading in 122 of 125.
The requested target was behind the requested body heading in 115 of 125.
The median heading offset from travel in those five windows was 140.345 degrees for the request and mesh, 139.987 for the shoulder.
The median within-window shoulder departure from the mesh was 5.620 degrees.

A short target distance did not mean the runner was about to stop.
Every one of these 125 requests placed the destination within the 1 to 6 m range where runFacing blends from watching the ball toward the run.
The median distance was 2.470 m.
For every complete window, the audit projected the change in destination onto the player's net direction between the first and last preceding requests.
In all five rearward windows the action stayed the same and the destination advanced by at least half the player's displacement.
Median travel was 3.595 m and median projected destination progress was 3.586 m, with a median within-window ratio of 0.998.
Only one of the three remaining matched runs met that half-distance check.
The [motor](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/small-match/movement.ts#L31-L48) already targets half pace for lateral and backward requests.
This can concentrate rearward travel near 3 m/s and affect which intervals can be matched.

Counting every eligible simulated run, including these same pairs, the moving-target screen passed in five of five rearward and two of 18 remaining runs on stock 2201.
[Reversed 2202](target-reversed.json) and [exchanged plans](target-exchanged.json) had zero rearward sustained runs and respectively five of 14 and three of 20 other runs passing that screen.
Only 34 of 50 matched quiet requests in reversed 2202 agreed with runFacing, and the largest request-to-mesh difference was 4.391 degrees.
A moving target is insufficient to diagnose a faulty heading.
With speed, ball sector and signed direction matched at once, brief across-ball differences were +43.180, +43.725 and +31.291 degrees in these three stock games.
Only four, four and five pairs contributed, with median speed errors of 0.111, 0.120 and 0.019 m/s respectively.
Even the last group has only two distinct reference tracks.
These results motivate a test and cannot set a human angle target.

### Proposed integration check

First compare two similar remaining gaps in the existing runFacing helper, one from a short shuffle toward a fixed space and one from several consecutive steps toward a moving support or cover target.
Use only the player's past and present private requests, target progress and achieved forward motion to estimate whether the run is continuing.
As a single change, let persistent progress along the intended path contribute to the existing distance blend.
Keep the attainable turn, peripheral view, momentum and motor limits, gaze behavior, boot timing and collision solver fixed.
Use a read-only shadow calculation first, then run the same simulation with the same seeds for both versions if the shadow check warrants it.
Never feed the measured end of a window, future contact or true ball position into a decision.

Test ball across, ahead and behind separately, on both shoulders and with changed teammates, plans and private sightings.
Include stationary destinations and genuine short backpedals, and retain the existing [small-turn and recovery tests](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/tests/eleven-shape.test.ts#L69-L120).
Check matched travel and speed coverage, lost sightings, approach and arrival, body turn reversals, boot support, real contacts and changed outcomes separately.
Reject a change if it only eliminates difficult windows or sacrifices tracking, legal movement or reception.
Require independent observed phases and at least eight reliable pairs from four tracks on each side per protected comparison, median speed error at most 0.10 m/s and a robust improvement of at least 10 degrees before considering a general change.
Those thresholds are research screens.
No gameplay or presentation change was made or validated here.

## Measurement and controls

[Primary references and credits](SOURCES.md), [initial input digests](digests.log), [selection rules](protocol.md), [feedback](feedback.json) and [corrections](corrections.md) preserve the evidence trail.
The current scripts are in the [complete patch](pose-complete.patch).
See [stock.json](stock.json) for the named fields support, speedMatched, quiet, brief, turns, ablation, approach and checks.
Null denotes insufficient observations.
Repeated tracks and windows from one phase are correlated.
No interval in this report is a statistical confidence interval.

The source digest matches the supplied SkillCorner receipt.
All 309 native pose times at 25 Hz, 4,953 detected poses across 21 usable tracks and 143,637 joint observations were verified.
There were also 20 detected rows lacking joints and 4,915 undetected rows across the full roster.
Only the tracks with a pose contribute to the resampled denominators.
Nine landmarks suffice for scoring, with an independent head geometry check used only to verify handedness.
No identity, raw coordinate row, trajectory, picture or animation of an observed person is exported.

The supplied horizontal tracking is already interpolated onto the pose clock from 10 Hz.
The common grid is the absolute 20 Hz grid starting 20 ms inside the phase, with immediate observed brackets only.
Missing native frames split a track even if the grid would otherwise skip the hole.
Of 5,187 possible reference slots at 247 times, 1,234 are missing and 203 more lack a continuous 0.40 s travel chord, leaving 3,750.
The original 8,822 game poses lose 616 observations during 28 restart or cut frames and 176 more at chord boundaries, leaving 8,030.
The match uses six physical steps per observation and a recorded boot phase.

Each version checks its own fixture and hashes of frames, events, full stream and private replay against the [reviewed episodes](../../candidate/episodes.json).
The stream also equals the version recorded without observation.
The existing timeline and matchPlayers cast load the pinned CMU motion with a blank kit canvas in Node.
All 22 skinned actors use their real 22-bone skeletons, post-animation world matrices and recorded playback events at all 401 ticks including both endpoints.
Eleven snapshots reseeked backwards at full mesh detail gave all 242 actor landmarks and roots equal to the corresponding original samples.
The comparison uses bone origins at Hips, Arm, UpLeg, Leg and ForeArm for the centre, shoulders, hips, knees and elbows.
The bind shoulder separation is 0.386 m at the upper arms, versus 0.080 m at the clavicle origins.
The mesh forward column is measured separately for attribution.
No frame pixels, live rendering performance, observer preference or ground contact were evaluated.

Three world points become (X,-Z,Y) and pitch positions become (x,-y) in a right-handed plane.
The forward direction is 90 degrees clockwise from the horizontal right-to-left segment.
Six known bind rotations, 90 degree rotations of paired data and reflection with a left-right exchange check the convention.
In 4,926 eligible native ear and nose geometries the anatomical sign agreed 4,923 times and the wrong sign three times.
An intentionally wrong game conversion without exchanging labels changed the stock median shoulder angle from 117.711 to 62.289 degrees.
The paired difference was still positive at +43.902 degrees, so its sign alone could not validate the transform.

The angular bound is the arcsine of the sum of endpoint radii divided by projected segment width, conditional on both endpoints lying within those radii.
The radii describe relative joint uncertainty.
They do not guarantee simultaneous 90% coverage, root alignment or interpolation accuracy.
Median reported left and right shoulder radii were 5.73 and 5.56 cm and hip radii 7.27 and 7.78 cm.
The observed midHip versus XY offset had median 8.63 cm and 90th percentile 14.60 cm.
Replacing XY travel by midHip travel changed heading by a median 0.979 degrees across 2,218 moving reference samples and 0.610 degrees across 3,904 game samples.
The primary mask rejects implausible widths, unresolved axes, jumps over 60 degrees per grid step, registration over 25 cm and shoulder or pelvis angular bounds over 30 or 60 degrees.
The strict mask uses 15 cm, 20 and 45 degrees.
Each paired axis needs 80% common centres and at least nine consecutive centres at matching offsets.
A turn needs complete axis support.
Continuous travel, numerical uncertainty, body registration and timing censoring are separately counted.

The following sensitivities recompute selection and pairing each time.
They illustrate how a small change in the inputs can change the particular pairs substantially.

| Reference or travel check | Valid reference speeds | Quiet shoulder pairs | Paired change in degrees | Secure paired turn timings |
| --- | ---: | ---: | ---: | ---: |
| Main 0.40 s chord | 3750 | 8 | +66.782 | 0 |
| Exact tracking intersections only | 3681 | 8 | +103.982 | 0 |
| Remove 48 native observations | 3323 | 7 | +87.807 | 0 |
| MidHip travel on both sides | 3750 | 8 | +39.145 | 0 |
| 0.30 s chord on both sides | 3800 | 7 | +45.999 | 0 |
| 0.50 s chord on both sides | 3700 | 8 | +66.900 | 0 |

The exact-intersection check uses every fifth pose frame on the absolute clock, the instants shared by 25 and 10 Hz.
All 990 shared XY anchors agreed exactly.
Other eligible positions differed by a median 4 mm and 71 grid positions lost support.
The controlled omissions removed 67 grid positions and 427 travel measurements.
These are perturbations of the same phase and cannot increase independent support.
