# A driven ankle at its travel limit

Recorded before trial outcomes on 2026-12-22.
The reviewed base is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Compare the frozen persistent/full.patch, SHA256 2fae8736f28a48b1692120b1f0c9f2f67228480394f589c2a895d001ba8f63c7, with one change per trial in its own scratch tree.
Preserve stock, the parent patch, horizontal geometry, real-time clocks, strike budget and 24-group guard.

Can a one-way stop on the driven foot transmit a real load through the existing impact and support solve, release on unloading, and do only accounted work?
First measure the one-foot zero-hit on-turf case at 1 m/s with locked, free and 2 mm recoil.
Then compare the two-boot 0.2 m/s stop already engaged, inside the step, and unreachable, the exact saved 9871301 and 9873724 inputs, and matched independent challenges.
A stop belongs on the same clock as a hit or an exit.
A pressure impulse, internal ankle impulse or solver iteration never earns a new touch.
Test the actual trajectory and the passive rebound against a second calculation.
Record impulses in N s, angular speed in rad/s, time in seconds, velocity in m/s, displacement and signed gap in metres, energy in J and actuator work including its sign.
Test no drag, zero motion, a separating foot, an unloaded stop, a strict positive gap including the smallest representable increment, and opposing incompatible drives.
Use an internal split of 1, 2, 4, 8, 16 and 32 equal intervals with one motor step, both signs and storage orders.
Check 64 on the minimal continuous case.
Require the unsplit observer to match the public result.
First test the already binding limit, then race a later mechanical stop and real return, then challenge with nonaxial and held-out motion.
Every observed false hit, missed real return, positive-gap reaction, unexplained energy gain, unresolved geometric conflict or exhausted guard rules out adoption.
For feasible axial constant-speed controls require the predicted hit counts, times within 1 microsecond, separate errors below 1e-6 m and 1e-5 m/s, and residual below 1e-6 N s and 1e-6 J.
Flag unrelated differences above 0.1 mm or 0.01 m/s and record all sequence differences including smaller ones.
Check collapse, finite encounters, earlier archived histories, 120 development pinches, reentry, ground, elevated, frame and boundary controls.
Freeze before opening new seeds 9887000-9887999 after checking the registry, prior results and shared reservations.
Include changed normals, stroke, lateral slip, mirrored storage, post and sprint against a player.
Do not tune on those inputs.
Retain an independently testable narrow advance if the composite fails.
Run local only via the single shared low priority slot, at most 105 CPU seconds in batches of no more than 30 seconds, stopping within 69 minutes of 12:06:51 UTC.
The first preflight expired in the admission queue with a 30 second launcher TTL.
The launcher now allows 150 seconds for that queue and the admitted command has a 26 CPU second cap and a 27 second timeout or less.

## Prior art used to select a trial

[MuJoCo's constraint documentation](https://mujoco.readthedocs.io/en/2.3.0/computation.html) treats a joint limit as a unilateral scalar constraint like a contact.
That suggests eliminating only the outward radial mobility, evaluating the sign of the total reaction including tangential impulse, and restoring free response immediately on unloading.
An infinitely heavy boot in all directions would throw away genuine sideways recoil.
[Stewart and Trinkle](https://www.cse.lehigh.edu/~trink/Papers/STicra00.pdf) use integrated impulses and the actual nonpenetration constraint for simultaneous contacts.
That motivated comparing projected distance with achieved position independently of final velocity.
The game needs precise crossing times and attribution, so a whole-step time-stepping replacement loses evidence required here.
The existing coupled solver and pressure path already supply compression and friction, so this trial adds a unilateral drive to that solve.
Neither source supplies football parameters or a measured actuator model.
The prior independent [stop](../stop.json) and [turf balance](../bearing-bound.json) fix the analytic controls.
The [same-step turf examples](../../receipts/speed-notes.md) require checking full incident states after downward impulses.
The [rounded study](../../ball/rounded/HANDOFF.md) supplies exact motor inputs only.
No geometry patch is used.
