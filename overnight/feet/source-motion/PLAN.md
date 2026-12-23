# Source motion and the braking warning

This protocol precedes opening new BVH motion or computing any new kinematics.
Start 2026-12-22 08:13:06 UTC, stop by 09:33:06 UTC or 120 CPU seconds.
Allow 15 CPU seconds for provenance and setup, 45 for fits, 30 for diagnosis and comparison, 30 for verification.
Use one low priority job at a time through slot.py under agent-process with 39 second child timeout.
Stop an inadmissible test without looping.
Keep the old evidence, player code, fitted binaries, prior controls and ball outcomes frozen.
No browser, installs, training, public writes or video.

## Prior and separation

The original 130 m/s^2 was a scale taken from a fitted clip.
The lab's reference exit peaks were 158.053 and 159.420 m/s^2 at step 100, using a 120 Hz first-difference-of-forward-velocity measure.
First reproduce those peaks and the source stationary reference over the identical phase.
Compare ordinary stride, stationary fitted Kick, the fitted Kick transported on the same moving root, the earlier plant return and the frozen quintic follow-through.
Use common subject A's first clip (10_01), then the other A repeats 10_02, 10_03 and 10_05 for development.
Do not inspect the motion of 10_06 before freezing the analysis.
Treat 11_01 as a separate previously documented subject B check, never a sixth independent athlete.
Use the six permitted pinned paths only.
Read cached copies when present and verify against pinned Git blobs, SHA-256 and known inspector digests.
Persist anonymized summaries only in patches.
Do not infer ball impulse, force or real support from a bare clip.

## Challenges

1. Compare raw 120 Hz, 25, 50 and 100 ms velocity and braking on the identical paths, with a constant-speed and analytic parabola control.
Use nonoverlapping adjacent chords of length h for acceleration, sampled on every 120 Hz knot.
Anchor the derivative centres to the same samples for all h.
The legacy exit includes k=launch+66 through launch+108, where k is the end of the second 8.33 ms chord.
The centred knots are therefore launch+65 through launch+107, with inclusion of a pre-event sample explicit.
Also check a strictly post-event interval and report peak times, normalised marker speeds, full 3D speed and forward braking separately.
2. Compare world ankle joint paths in capture and reduction at matched scale, resolution and direction.
Use the game thigh plus shin rest length for primary comparison, and retain pelvis-relative and native leg-length checks.
Use an ankle because the BVH end site is a direction proxy, not a measured boot.
Report the end site and fitted forefoot separately, and where feasible compare an equal lever proxy.
Skip the 30 startup frames and flag truncated windows instead of padding.
Use the stance ankle crossing on a low, forward drive with contralateral low displacement and a preceding backswing and following extension as a candidate only.
Record side evidence and approach from pelvis movement before the crossing.
For 10_01 report the fixed source correspondence of the baked action independently (534+66), even if the geometric centre differs.
Report start/return clips, conversion caveats, fitting constraints and the sensitivity to smoothing.
3. Distinguish the independent reduced research fit from the authored action and separate the contributions of root motion, source leg, return blend, and plant/release.
Test the diagnosis on both sides and accepted and failed prior runs.
Verify the original peak timing and check whether it coincides with a true boundary or occurs inside the blend.
4. Test one representation or measurement correction if justified and challenge it on new situations without altering the frozen experiment.
No credit for an apparent improvement due solely to averaging, moving the window, disabling a miss, changing delivery, or hiding a bad stance.
Preserve the standard impact and time, all ball and miss trajectories, and plant onset and release samples when testing any alternative.
Report gains and losses, include adverse examples, and keep a null result if the evidence rejects a correction.

## Decision

No data-dependent threshold or human safety claims.
Separate the validity of the warning from a measured defect in the trajectory.
Treat a speed or brake peak as a diagnostic that must name its marker, axis and temporal support.
Check the frozen method on A's unseen action and B independently with no retuning.
Use 9872000-9872023 as fresh paired simulated starts only if needed for new checks.
Keep the other assigned seeds unused.
Require a deterministic independent rerun, byte checks on the original artifacts and patch reconstruction on the exact parent base.
