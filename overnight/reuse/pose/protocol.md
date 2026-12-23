# Before the comparison

Started 2026-12-22 11:58:26 UTC.
Finish by 13:12 UTC, at most 65 CPU seconds total, one admitted process at a time, at most 30 CPU seconds or 35 wall seconds per command.
Use the low-load slot, Node 24.13.0 with --single-threaded, UV_THREADPOOL_SIZE=1, no browser, GPU, install or training.
Keep the previous study and checkout files intact.
Do not export any SkillCorner trajectory or identifier.
This is a diagnostic, with no changes to play or animation.

## Question and controls

Can the visible run be distinguished from one anonymous SkillCorner counterattack after matching the speeds we can actually observe?
If so, is the useful next variable gait timing, arm travel, or orientation during a cut?
Use the existing 20 s Player Lab opening at 2201 on fa0d8af952a83b95c6d4e3617247448be6d6aa90 with all 22 players, boot phases, remembered sightings, contacts and actual Three.js skeletons.
Check its frame, event, observation and stream digests against the approved episode.
Report a separate focal pre-reception passage on its own event clock in each available game.
Keep Joint separate and conditional on the frozen input and a successful identity check.
Never transfer an event by time or actor between games.
Hold out the reversed 2202 original and exchanged-plan 9869000 original until the method and decision are frozen.
These are known Player Lab variations withheld here, not new human validation.
Do not use acceptance seeds.

The development baseline is consecutive travel support and speed before any pose comparison.
Take XY from the supplied interpolated positions on their real 25 Hz pose clock.
Start at the first absolute 50 ms grid point inside the clip and interpolate only immediate observations.
Do not bridge a missing observation even if a 20 Hz sample skips it.
Measure travel from a centred 400 ms chord on the same clock in both sources.
Reject edges, unresolved pose/travel, game restarts and discontinuities.
Use whole opportunities in the denominators, half-metre-per-second speed bins, histogram intersection, common counts and residual speed differences.
Use non-overlapping 1.2 s runs (25 measurements each, plus travel margins) with continuous speed at least 2.5 m/s, speed range at most 1.25 m/s and total heading span at most 15 degrees.
These motion-only tests define quiet, not an absence of decisions or contacts.
Do not condition eligibility on whether someone faces forward or how fast a knee cycles.

1. Change only speed selection from pooled to one-to-one without replacement.
   Within a 0.5 m/s mean speed bin, maximize cardinality then minimize summed absolute speed differences, with a 0.20 m/s caliper.
   Report what was lost by side and speed.
2. Challenge comparability with the provider's uncertainty and pose-to-XY discrepancy.
   Report distinct loss reasons, exact clock anchors and consistency of acute and signed offsets.
   Use horizontal right-to-left joint segments rotated clockwise by 90 degrees in a right-handed pitch frame.
   Verify with independent anatomical chirality, rotated and mirrored controls, gap injections and the wrong handedness.
   Mask ill-conditioned horizontal axes using width, sudden flips and endpoint radii, not closeness to travel.
3. Measure alternating knee timing and upper arm travel on the same eligible runs.
   Require complete cycles from observed changes of side with a deadband.
   Count missing cycles, partial boundaries, retained coverage and both directions of paired differences.
   Do not label contacts, feet, forces, attention or actions from the provider.
4. Challenge a lead or lag during turns selected by travel alone.
   Match entry speeds, turn sense and magnitude, count no-turn, ambiguous, opposite and censored support as well as resolved events.
   Require synthetic recovery of early, late and wrap-around controls before interpreting timing.
   Treat the 50 ms grid and smooth travel derivative as resolution limits.
5. Recheck direction, travel clock, missing observations, speed variation and measurement choices that could erase the signal.
   Use at least one motion timing negative control and a deliberate coordinate mistake.
   Check the real frozen Joint case separately.
   Freeze before withheld openings and repeat at least one complete result.

For each attempt log the preceding observation, the one comparison changed, both gains and losses and the next test.
Diagnostic priorities are median absolute shoulder-to-travel and pelvis-to-travel offsets in degrees, inter-shoulder versus pelvis twist, full alternating knee period in seconds, and robust within-run upper-arm excursion divided by upper-arm length.
Use medians of per-window values, paired differences and support by speed and direction.
Require at least eight matched quiet windows from at least four tracks on each side, residual median speed difference at most 0.10 m/s, a stable sign on two other game inputs, no reversal on the higher-quality subset and a difference of at least 10 degrees, 0.10 s or 0.15 normalized excursion to prioritize one general knob.
Treat timing as a complete-case diagnostic if support differs by more than 10 percentage points or fewer than eight pairs resolve.
For turns require at least eight resolved pairs and a lead larger than one grid step surviving uncertainty and travel-window checks.
Test each metric on its own support.
Report exceptions and failures even if that yields no overall recommendation.
These are screening thresholds, not estimated human tolerances or publishable effects.
Do not recommend a replacement or a calibrated human target from this one phase.

## Before interpreting orientations

The first baseline command expired waiting for the shared slot.
No result or threshold was taken from that attempt.
The tested rig mapping uses Arm origins at the glenohumeral landmarks (0.386 m apart in bind) and UpLeg origins at the hips (0.200 m).
The clavicle origins called Shoulder are only 0.080 m apart.
Use the 2D horizontal radius sum divided by projected width and its arcsine as a conditional angular envelope.
Both endpoints would have to lie in their own 3D uncertainty balls.
Do not infer independence, simultaneous 90 percent coverage, or certainty after interpolation.
Reject vanishing baselines or radii as wide as their baseline, shoulders outside 0.18-0.65 m, hips outside 0.10-0.50 m, shoulders over 30 degrees conditional uncertainty, hips over 60 degrees and consecutive orientation jumps over 60 degrees in 50 ms.
Retain the higher quality stratum of at most 20 and 45 degrees separately.
Record the body versus XY offset, then check the apparent gain against a midHip travel estimate and a stricter root alignment stratum.
Do not reject an orientation because a player points away from the direction of travel.

The second baseline attempt also timed out in the queue without admission.
The launcher now allows a 150 s queue deadline and an independent 30 s alarm after slot admission, with the same 26 s CPU cap in effect.
No pressure guard was bypassed.

## Paired support after the duration challenge

The 0.6 s sensitivity was selected because the first focal lead did not contain a complete quiet 1.2 s opportunity.
Keep speed calipers, quiet thresholds and non-overlap unchanged.
Use a minimum of 80% common positions and a continuous 0.40 s block for each orientation in both windows.
A hip mask must not censor a valid shoulder comparison.
Apply the same spatial plausibility tests to the game as to the reference, with zero observation radius on exact rig points.
Baseline registration excludes midHip offsets above 0.25 m.
Compare a stricter stratum with offsets of at most 0.15 m and the 20/45 degree masks.
Report angular envelopes for the reference and use acute axial angles as a left/right ambiguity check.
Include the paired direction of differences, between-track support and loss of usable samples.
Within-window speed matching is imperfect even where means match, so separately require the 90th percentile of the centre-by-centre absolute speed difference to be at most 0.35 m/s.
Keep this quality check separate from the direction and radius checks.

## Limb signals before looking at limb outcomes

Project each hip-to-knee vector and shoulder-to-elbow vector onto the horizontal direction of travel.
Divide each projection by that same segment's 3D length, then use half the left minus right difference to cancel common lean.
No absolute vertical reference, joint ID or phase command enters the signal.
Measure the p90-p10 excursion and use a normalized +/-0.08 deadband requiring two consecutive samples beyond the new sign.
A full cycle requires three sign transitions with the first and third in the same direction.
Record interval timings in 50 ms steps with no sub-frame interpolation.
Retain speed matching and the previous 1.2 s windows.
Exclude a window for timing or amplitude when its corresponding signal is unresolved anywhere.
Mask implausible segment lengths, radius sums over 75% of segment length, or midHip registration above 0.25 m.
Measure shorter-window excursions as a separate sensitivity only.
Challenge the results with +/-0.04 and +/-0.12 deadbands, a tighter 60% error ratio, an independent body-local forward axis and synthetic cycles that are too short, constant, delayed, missing or time-reversed.
Do not label a cycle as a foot plant.

## Turn clock before measuring turns

Independently sample turns on continuous 1.2 s windows with speed at least 1.5 m/s.
Choose using travel alone.
Use the first and last three points for entry and exit heading and entry speed.
Unwrap relative to the preceding sample.
Require 25 to 120 degrees net travel change with the halfway crossing at least 0.30 s inside both ends, one supported crossing and under 15 degrees heading range within each endpoint block.
Among competing overlapping windows keep the largest turn, then the one with the most central crossing, then the earliest.
Match one-to-one on entry speed as before, turn sign and absolute angle bands of [25,45), [45,75), [75,120].
Do not require similar body motion for selection.
Measure each observed axis separately with full support, same direction and at least 15 degrees net body change.
Use first and last three-sample means in unwrapped degrees.
Require a single crossing of its own halfway level sustained for two samples, with at least 0.10 s margin.
Classify missing or censored, small, opposite, non-unique, uncertain and resolved explicitly.
The direction of yaw change has an additional uncertainty check.
Subtract the first and last conditional bounds from net yaw before calling the direction secure.
Use earliest and latest possible crossings within the angular envelopes to bound timing.
Score both a nominal and an uncertainty-aware count and withhold any general lead when evidence is scarce or times span zero.
Do not infer first neural or motor intent from a halfway crossing.

## Direction and context challenge

The shoulder contrast is much larger than the arm result, is more stable under the radius check than the hip difference and reverses in the short receiver split.
Before seeing the direction subsets, split the motion-only candidates by travel along the long pitch axis or across the field using the dominant component of the centre heading.
Also test the four signed cardinal sectors at the same speed.
Use actual pitch axes, not a relative side chosen to make the groups agree.
Re-pair independently within each sector with no replacement.
Report the slower (below 3.5 m/s), middle (3.5 to under 4.5) and faster bands separately.
Use absolute off-axis medians, the fraction over 90 degrees, and a 180-degree label reversal diagnostic.
A large rearward fraction at the game's half-speed plateau could be legitimate tracking of play, a movement request, or a rendering problem.
Do not infer a cause from the mean alone.

As an additional independent confound check, use the ball position only for scoring.
At each sample take the absolute angle from travel to the horizontal root-to-ball direction.
Ignore a provider ball that was not detected, a distance under 2 m, or a missing interpolation bracket in this comparison.
Require 80% usable samples in each window and split by median angle below 60 degrees (ahead), 60 to under 120 (across), or 120 and above (behind).
Compare like bins after speed matching.
No future event, label or information about the observed people is used to form either a motion or a game request.

## Separating two observable rotations

The ball-context split reduced the difference and reversed its direction behind the runner.
An off-axis shoulder could be caused by the whole mesh orientation, the local animated bones, or both.
Measure the horizontal forward column of the post-update mesh matrix, independently of the two measured bone axes.
Use the common reliable offsets of the existing matched windows.
Report shoulder and hip departure from mesh heading and how often a rearward presentation also has a rearward mesh.
Test a diagnostic neutral-axis substitution without modifying or driving any body or request.
It is an accounting check, not a proposed rendering method.
A small shoulder-to-root angle alone cannot justify a change in movement policy.
Separately, retain only prior ball-sector pairs whose median bearings agree within 15 degrees and whose signed side is the same.
Do not move window starts to improve this comparison.

## Source and clock checks before running them

Recompute windows without changing the threshold or selected opening under each perturbation.
Use only the every-fifth-pose exact XY intersections and linear interpolation between them, preserving all gaps.
Compare that result with the primary full set of supplied XY values on pose time.
Use the motion of midHip as an alternative horizontal root on BOTH sides, and report angular difference from supplied XY heading at common supported positions.
Separately compare travel chords of 0.30 and 0.50 s.
Drop exactly one native clock phase per 100 in each observed track, staggered by track order, before resampling.
Report support lost, paired changes and turn censoring for each perturbation.
Reflect both full geometries with a matching left/right exchange, and contrast an intentionally wrong game conversion that flips the axis with unchanged anatomical labels.
No sensitivity test can be substituted for the prespecified primary estimates or used as another independent sample.

## One display-only rejection test

The original stock shoulder has only a 6.3 degree median offset from the whole rig in the eight matched quiet runs.
The existing animator distributes part of an observed glance to the chest.
Test the claim that the glance adjustment alone explains the shoulder differences.
On an independent sampling of the same game recording, change only the look input in a disposable array for the cast, setting it to the recorded body heading.
This removes the local glance term using the original animator and keeps the replay and every decision untouched.
It is a negative control, never a proposed replacement or a new gameplay engine.
Continue to score the actual world-space left and right bones.
Check that roots, midHip, hips, knees and the complete source replay hash remain identical.
Compare the same windows, selection and masks, including both closer and farther cases.
Compute improvement as original absolute error minus neutral absolute error relative to the per-window reference median.
A positive value means closer on this diagnostic alone.
The two endpoint bounds give the conditional interval for improvement since the difference of the absolute errors is monotone between the two simulated values.
Reject a gaze-only fix if the median improvement falls below 10 degrees, 8 matched windows or 4 tracks on either side are missing, or a protected context loses support or reverses sign.
Even a pass would require separate checks for lost attention cues.
Reserve the original reversed and exchanged-plan runs until code freeze.

## Exposure controls before freeze

The previous comparisons establish direction and quality sensitivity on one opening.
Require all of the following variants to stand on their own.
First, keep only motion-only windows with a detected horizontal ball at least 5 m away at every sample, on both sides.
Use this as a stricter off-ball sensitivity, not a claim about pressure, sight or intent.
Second, impose eight more centres of separation between accepted windows so the +/- four-sample speed margins never overlap.
Third, use a simultaneous speed, cardinal travel sector and relative ball sector match.
Fourth, check selection leverage by removing each contributing anonymous track in turn from the selected pairs, without substituting a different person.
Record the min and max leave-one-track-out paired shoulder differences and remaining counts, with no individual results.
Use the original 1.2 s and secondary 0.6 s definitions.
The eight-pair minimum still applies.

## Planned freeze and final decisions

Retain the actual game and its skinned presentation.
The proposed gaze-only intervention has already failed the development screen.
Do not promote it based on a more convenient subset.
Keep the 2201 Joint opening entirely separate.
The reserved original openings are case index 2 (reversed 2202) and index 3 (exchanged plans 9869000).
Each uses its own 20-second inclusive recording, exact episode stream and own event selector.
Run one command for each after freezing, using the same 25 Hz phase as the only external reference.
Obtain independent clean-process repeats for the original and Joint development openings.
A new game is an input challenge only, not another real counterattack.
The summary must call out support failure in the combined conditioning and any held-out reversal or disappearance.
Score only supported estimates, never replace a missing angle, phase or lag with zero.
Keep the patch uncommitted and separate from prior untracked research.
