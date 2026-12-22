# Additional question after freeze

The complete comparison and independent repeats are frozen in pose.patch and audit.log.
The large original shoulder offset in five rearward runs also appears in the mesh heading.
The game already has a runFacing function that considers momentum, target distance, a head turn and the next physically plausible turn.
Before suggesting work on it, test whether those headings are present in the actual game requests.
Do not change the original tools, thresholds, selection or decision.
This is exploratory and uses already examined situations.

Replay the same approved fixture through the original match generator with a read-only observer and verify the same complete stream digest.
The engine yields the current frame before applying six steps of the new request.
For a pose at tick t, compare the request at t-1 with the achieved game heading, mesh and measured shoulder axis at t.
Reject missing, reordered or mismatched samples.
A comparison with the same-tick request would incorrectly use information chosen after that movement.
Use a synthetic abrupt reversal and a reflected angle to test this distinction.
Report per-window medians on the common shoulder mask with equal weight per retained window.
Count the corresponding request actions, prior target distance bands and whether runFacing using only the previous private observation reproduces the requested angle.
Numerical agreement cannot by itself identify a call site or intent.

Keep the original full quiet pairs, then report a within-game diagnostic split by median rearward shoulder presentation over 90 degrees.
This conditional split is descriptive only.
For brief runs compare the same ahead, across and behind subsets again, now explicitly separating the signed travel sector as well.
Require that totals reproduce the core support and median gaps.
Check whether the across-ball result is still comparable.
Use the original opening first, then the already known reversed opening, with identical rules and no parameter search.
A result cannot promote a controller, establish a behavior of a real person or replace the frozen comparison.

## Before checking whether the destination moves

On stock 2201 all five sustained rearward pairs have prior request targets within the 1 to 6 m distance ramp in runFacing.
On reversed 2202 neither sustained pair is rearward.
A nearby destination could mean a shuffle towards a fixed spot or a sustained run with a moving destination.
Measure the target displacement projected onto the direction of the player's net displacement from first to last preceding request in each full window.
Divide that projection by net distance covered and count ratios at least one half as a descriptive screen for a destination moving with the run.
Retain negative and small values, exclude missing offsets and near-zero net movement, and count stable request actions separately.
Check a stationary, advancing, receding and reflected destination synthetically.
Use all motion-qualified game runs separately for a supply check, without creating any new human pairs.
Keep the paired and game-only groups separate.
Check both previous stock cases, then the already tested exchanged-plan opening.
This is an offline description of realized movement.
No future destination may be used to propose a live request.
