# Team 6 animation handoff

Stopped at the user's low-load request on 2026-12-22 at 05:38 UTC.
No active jobs belonging to this work were found.
The base is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The local worktree is $EXPERIMENT_CHECKOUT.
The uncommitted animation.patch contains just the two runtime edits and tests/eleven-preparation.test.ts.
Patch application has not been verified.

The replay adapter records one extra byte per player per decision for preparation, about 2.27 MiB per 90 minutes.
It uses the last issued cue and projects changes of speed onto the facing direction.
The shared match player can also show acceleration in other recordings with adjacent speed samples.
No motor, outcome or UI code changed.

The audit and measured rounds 1 through 8 are in audit.txt and feedback.json.
The scoped test and development probes ran before the stop.
See r8.json, r8b.json and controls-r8.json for the latest measurements including seeking and mirror controls.
At seed 83167 home-7 pressed at 3.200 seconds and away-11 received at 3.133450842 seconds.
Brace rose from 0.017 to 0.139 and from 0.319 to 0.804 respectively.
Hip height fell about 6 mm and 23 mm.
These are pose cues, not a measured center of mass.
Ground drift used approximate sole markers.

The earlier paired.png and opposite.png under artifacts/phase1/animation in the worktree show round 7 only.
The renderer layout edits after those captures remain untested.
One earlier software Chrome render briefly used several CPU cores.
The research scripts are preserved locally under research/phase1/animation and excluded from the small patch.
Final round 8 frames, full stud drift, normal and slow playback, the miss example, exact hashes, held-out validation, full suite and build remain incomplete.
Do not run further local jobs under the current stop instruction.
