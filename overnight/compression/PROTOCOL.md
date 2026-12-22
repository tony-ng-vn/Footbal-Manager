# Compression experiment, 2026-12-22

This is a local experiment on fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Change only the simultaneous ball response, leaving sweep geometry, single impact, frame law, turf, motor, referee and plans fixed.
Does the solver return normal work without reversing gripped slip or letting an unforced support change the material?
The reported symmetric moving boots and the unloaded support must fail on the reviewed base before implementation.
The controls use the current 0.43 kg shell, 0.11 m radius and 2.5 kg translating feet.

## Acceptance before tuning

1. Match the independent two-foot sliding and sticking limits and recoil, including angular momentum and spin.
Keep the exact single-strike and single-passive reference in the limit of an inactive boot.
A separating boot can still load if a different impulse drives the ball into it.
Do not infer energy creation from ball speed.
2. Require positive normal impulse, the combined Coulomb bound, no significant closing at the end, finite states, and bounded system energy.
Sum the ball kinetic energy, its spin and the equal and opposite finite-foot work once per simultaneous group.
Compare integrated impulse work to the kinetic difference, and check the direction of friction relative to final slip.
Validate against exact noncentral single impacts, signed mirror components and independently reconstructed impulses.
Target absolute errors below 2e-6 SI on ordinary analytic examples and below 1e-5 for general residuals, angular, momentum and energy checks.
Check small loads below this scale against a relative analytic control.
Require exact within-build reorder symmetry and unchanged last touch under roster reversal on existing tests.
3. Retain real fixed supports, the skidding and mixed cases, all-negative and near-zero contacts, rolling spin, three or more boots, opposite moving boots, an end reversal, and a no-touch case.
Any physical failure, red old relevant test, non-finite state, solver exception, muted contact or missed wall blocks recommendation.
An unresolved discrepancy is a hold.
4. Use the real stepBall path on independent horizontal controls and a post or angled case, plus a saved pressure input with stock geometry.
Record actual substep impulses, group time, player, sustained loads, repeats, zero-load constraints, maximum count in a half-open 100 ms interval, and finite counts.
Use early 11v11 prefixes through at most 12 s, paired by seed, orientation and lineup.
Record first divergence or exact equality.
Treat raw burst counts as diagnostics, not an objective or evidence of improved football.
Investigate increases explicitly.
Verify ordinary execution against the instrumented path.

## Limits and groups

The working start was 06:39:28 UTC.
Finish before 07:49:28 UTC and 120 total CPU seconds.
Use one small serial batch per admission via run, slot.py and agent-process with no installs or writes outside this checkout and the compression folder.
Reserve 30 CPU seconds for regressions and 20 for holdout and verification.
No browser, new agents, full matches or historical acceptance data.
All existing physics coordination orders were completed at 38e33b92d94c68ce96c3c90715a6892daf056bcf.
The existing ranges and shared holdout registry did not overlap the owner's allocation.
The only apparent research match was a decimal weight -0.9866161.
Use development 9866000-9866399 for analytic perturbations and 9866400-9866401 for natural prefixes.
Historical saved 83167 starts are development controls only.
After at least four investigated challenges freeze the method and solution before reading 9866800-9866899 for changed individual impacts and 9866900-9866901 for changed lineup and direction prefixes.
Reserve the rest unused unless a failed freeze is retired and documented separately.
Record the command, hypothesis, single change, input cases, measured outcomes, failures, feedback, decision and next change after each round.
No patch is to be combined with another contact candidate here.
