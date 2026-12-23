# Team 6. Does the player prepare before an observed press and reception?

The local baseline is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Use record, Archive, the real overlapping 11v11 strip, timeline, matchPlayers and CMU Animator with unchanged contacts.
Vary only the movement preparation inputs to this display path.
Use one CPU with the shared slot, no GPU or live services, 600 s maximum per command.
Use 8 to 20 simulated seconds per prefix, up to 4 baseline and 12 development comparisons, then one frozen validation plus exact repeats.
Target the first 45 minutes for implementation and validation with additional time for local evidence and independent checks.

## Before measuring

Reproduce E on seed 83167, ticks 0 through 80 every four ticks, 22 players.
Compare the single tick 64 press cue for home-7 and F's full-intent comparison at tick 27 for away-9.
Do not assume the latest sparse inspection is current.
Measure disagreement with the source action or swing in the unsampled intervals.
Use 83167 and 2201 as historical development prefixes.
Use 9856000 and 9856001 as needed for extra development and changed ends.
Freeze before looking at 9856050 through 9856053, alternating direction, and swap team plans or profiles on the latter pair.
No seed overlap was found in the shared reservation file, local tracked sources, running jobs or phase 1 plans.
Validation seeds 9841000 through 9841099 belong to another team.

Use the fixed home-7 press at tick 64, plus the first team pass reaching a different teammate in the prefix.
For generalisation use the first sustained press of at least four ticks after kickoff, and the first such reception in each prefix.
Also count additional qualifying examples if cheap and describe any missing cases.
Measure a short approach and recovery around the anchor, separating preparation before first touch from contact.
Sample actual recorded time with frame fractions and include the exact event time where present.

## Decision rule

Check accelerator input in m/s^2 against aligned differences of achieved speeds and report spikes and sign errors.
Measure brace (0 to 1), hips height change in mm, torso pitch in degrees and projected displacement from the posed skeleton.
Compare identical times and world roots at the same detail, with reverse seeks, repeated seeks, mirrored pitch or camera and packet and strip boundaries.
A known support should remain at turf level.
For the same planted interval measure world-space drift of sole markers and the lowest visible boot in mm.
Do not reclassify a poor plant away in one variant.
Check visible boot to ball surface gap at the actual contact using the existing triangle probe.
Compare event, pose source, score, gaze and ball records for equality.
Use a constant-speed or missing-cue control, no future decision control, and a non-strike where feasible.

Prefer the smallest causal display change restoring achieved acceleration and the exact current preparation cue.
Accept for review only if the press and reception show a measurable post-rig change in the expected direction before contact, with unchanged match outcomes, no future request effects, no seek dependence and no material worsening of plant drift or contact alignment (1 mm paired increase tolerance).
Report limits of camera scale and any negative examples.
Use exactly recorded action or swing only for stance, never for the contact itself.
If a candidate fails, keep its result and refine or reject it without tuning on held-out starts.

## Additional development check after round 5

The clamp still permits 13.4 degrees of additional pitch reversal in one 50 ms tick.
Count absolute input steps over 9 m/s^2, peak step and incorrect signs for changes over 1 m/s^2.
A smoothed alternative must cut large jumps while keeping a meaningful response to starts and stops.
If it frequently leans the wrong way, prefer a bounded input that can reach neutral at a reversal.
Check both first-derivative accuracy and the cost of treating backwards or sideways motion like a forward run.
Keep this decision on the four development prefixes and existing speed and contact constraints.

## Direction control before round 8

The movement sandbox normally faces travel, but a match player can accelerate sideways or backward.
Use the normalized displacement over the completed interval dotted with current facing for the axial component of the bounded speed change.
Do not add another turn lean.
Measure signs against that component as well as against scalar speed.
Use three controlled directions, missing and constant speeds, and rotated copies of real recorded frames.
A pure sidestep should add no forward pitch and a backpedal should reverse its sign.
Check that the initial paired results, readiness, unchanged outcomes and plant limits still hold.
