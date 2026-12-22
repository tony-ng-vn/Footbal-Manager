# See the decision

Open the packaged See the decision.html offline in a modern browser with hardware WebGL 2.
It starts paused on Dani Sol's private decision.
Select First contact in A, then press B to keep the same time and camera.
Select First contact in B and press A to compare the second instant.
Rewind and press Play to watch the approach stop on the decision.
The screen clock is match time from kickoff.
All events includes simultaneous contacts in order, control changes and swings without a touch.
The animated shoes can anticipate or overlap the ball.
Only the match event log establishes who touched it.

## Rebuild from the reviewed checkout

Start at fa0d8af952a83b95c6d4e3617247448be6d6aa90 with choice.patch applied once.
For an existing candidate checkout with tree e512e3b397bc5f1c1ee56f41ac8f65bfc87c25de, use only choice-after-candidate.patch.
The complete patch already includes Candidate and Joint.
The incremental change adds only this directory.
No change to the original map, engine, match viewer or match configuration is required after applying Candidate.

Use the repository root, Node 24.13.0 and the reviewed dependencies including Vite 8.4.4, Three 0.187.0 and TypeScript 5.9.3.
EVIDENCE is the original common evidence directory, not the choice directory.
It supplies NOTICE.txt, candidate/episodes.json, manager/One instruction.html, manager/evidence.json, manager/checks/pilot.json and receipts/touch-branches-pilot.json.
The scripts pin their digests and treat the map as data.
OUT must name a new directory with an existing parent.
RUN is the local admission wrapper for a new CPU allowance, taking a short name followed by one command.
The handoff describes the local wrapper and its temporary read-only dependency link.

~~~bash
L=research/phase1/choice
LAB_DEPS=1 bash "$RUN" build-choice bash "$L/rebuild.sh" "$EVIDENCE" "$OUT"
bash "$RUN" identical cmp "$OUT/See the decision.html" "$EVIDENCE/choice/See the decision.html"
~~~

Only the resulting HTML is needed to watch.
The other outputs are for inspection.
No server or browser is used to build or check the recording.

## Challenge the same module

Use a separate admission for each line that starts a job.
The two extra inputs come from the frozen Home pressure and Away directness examples.
They test the identical module extracted from the primary HTML.
No second page is produced.
Set I to 1 and then 2 for the four checks below.

~~~bash
FILE="$OUT/See the decision.html"
LAB_DEPS=1 bash "$RUN" "record-$I" node --single-threaded "$L/capture.mjs" "$EVIDENCE" "$OUT" "$I" repeat > "$OUT/checks/source$I.json"
LAB_DEPS=1 bash "$RUN" "compare-$I" node --single-threaded "$L/verify.mjs" "$EVIDENCE" "$OUT" "$FILE" "$I"
LAB_DEPS=1 bash "$RUN" "camera-$I" node --single-threaded "$L/bounds.mjs" "$OUT/clip$I.gz"
LAB_DEPS=1 bash "$RUN" "rig-$I" node --single-threaded "$L/geometry.mjs" "$OUT/clip$I.gz" normal
~~~

After generating all three inputs, check the direct match streams and the original skeletons.
The paired measurement reads only the archived dimensions from the existing hardware receipt.
It does not launch a browser.

~~~bash
LAB_DEPS=1 bash "$RUN" camera-primary node --single-threaded "$L/bounds.mjs" "$OUT/clip0.gz"
LAB_DEPS=1 bash "$RUN" rig-primary node --single-threaded "$L/geometry.mjs" "$OUT/clip0.gz" all
LAB_DEPS=1 bash "$RUN" compare-rig node --single-threaded "$L/integrity.mjs" "$EVIDENCE" "$OUT" "$FILE"
LAB_DEPS=1 bash "$RUN" compare-pair node --single-threaded "$L/paired.mjs" "$FILE" "$EVIDENCE/choice/checks/metal.json" > "$OUT/checks/paired.json"
LAB_DEPS=1 bash "$RUN" compare-overlap node --single-threaded "$L/discrepancy.mjs" "$EVIDENCE" "$OUT" "$FILE"
LAB_DEPS=1 bash "$RUN" types bash "$L/types.sh"
LAB_DEPS=1 bash "$RUN" focused node --single-threaded --test --test-concurrency=1 research/phase1/candidate/cues.test.ts tests/turf.test.ts tests/eleven-shape.test.ts tests/full-player.test.ts
~~~

The initial negative trial in trial.mjs deliberately fails when the old camera and interpolation miss the comparison criteria.
The held argument to geometry.mjs reproduces the fractional-time baseline.
Neither is a release gate.
The audit-only metal.mjs records how the single assigned check was made.
It is excluded from the build and all reproduction commands.
The original hardware allocation is closed.

## Data path and limits

The recording runs both plans from kickoff with the same reference fixture.
The optional Node observer only copies readings, requests, evaluated options and inspected physical steps.
The proof compares its complete stream with a plain run and repeats the original input.
The 3D view receives a static archive, two precise position tracks and one shared list of times.
A timed impact supplies ground coordinates and the active request tick.
Height, heading, phase and speed between physical samples use interpolation.
Gaze, requests and observed players advance at decision rate.
The camera uses both recordings for common framing.
The original body rig prepares from the completed strip and can anticipate a later contact.
These are presentation inputs only.
The illustrated sphere and skin cannot establish physical shoe contact or the quality of a manager setting.
