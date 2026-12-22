# Joint Player Lab

This is a local 11v11 experiment with three corrections.
They change play and do not establish improved football.
Open the packaged Player Lab.html directly in a WebGL 2 browser.
No server, network, setup or external asset folder is needed to watch.
The separately supplied Player Lab - Original.html is the previous Watch file, preserved byte for byte.
The old development route player.html uses the current checkout's engine.

## A quick review

Press Play to follow Luis Reis from his support run to a pass under pressure.
Select First touch and Inspect, then See Blue 10 to compare private readings at the same instant.
Select Ciro Luz and Challenge, then Next event twice to separate the strike, the following touch and control.
At Control step forward four decisions to see Ciro lose the ball from memory.
Select Blue 10 under Requests without contact for a real swing interval that finishes without an impulse.
Use What changed? to jump to the first different recipient, or save the current game's ordered events.
The dialog counts events from one and the JSON uses zero-based indices.

Watch hides the inspector.
Use the picture or Play to toggle playback, R to replay the selected situation and the arrow buttons to step by decision.
An event button stops at the actual time between decisions.
The 3D scene interpolates, while the inspector holds the observation and request from the active 50 ms decision.
At an exact impact boundary, the selected event determines which request was active.
Replay evidence includes the nearest opponent and next recorded event and stays separate from the player's private reading.
All actions includes real incidents beyond the two featured passages.
The inspector's player list covers both teams.

## Rebuild

Use the repository root with its existing dependencies, Node 24.13.0 and a fresh output path.
The recorded tool versions include Vite 8.4.4, Three 0.187.0 and TypeScript 5.9.3.
Set RUN to the handoff's low-priority run.sh or an equivalent local admission wrapper.
The wrapper takes a short job name and a command.
Use the full candidate.patch once at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Alternatively, use candidate-after-joint.patch only where the exact Watch, turf, support-line and rolling-forecast inputs have already been applied once in that order.
Watch already contains the first integration.
Never combine the full and incremental alternatives.

The shortest reproduction uses the independently verified episodes.json as an input.
The packager checks the input digest, computes the actual local opening and compares its event and replay digests.
Only the first differing event pair is embedded for the comparison dialog.
The page computes the match from the original input settings on each load.

```bash
L=research/phase1/candidate
LAB_DEPS=1 bash "$RUN" package bash "$L/rebuild.sh" "$OUT" "$EVIDENCE/episodes.json"
LAB_DEPS=1 bash "$RUN" parity node --single-threaded "$L/verify.mjs" "$OUT/Player Lab.html" "$OUT/episodes.json" > "$OUT/parity-export.json"
```

To regenerate the evidence too, use a different new directory and omit the receipt argument.
Leave HEAD at the reviewed base with the full patch applied as working changes.
The original.mjs hook reads only the four changed runtime modules from that Git commit into the Node process.
No branch, source file or browser state changes.
The original game is never used to produce pictures for Joint.

```bash
LAB_DEPS=1 bash "$RUN" regenerate bash "$L/rebuild.sh" "$NEW_OUT"
LAB_DEPS=1 bash "$RUN" scoped node --single-threaded --test --test-concurrency=1 "$L/cues.test.ts" tests/turf.test.ts tests/eleven-shape.test.ts tests/full-player.test.ts
LAB_DEPS=1 bash "$RUN" reference node --single-threaded --import "./$L/original.mjs" --test --test-concurrency=1 research/phase1/integration/lab.test.ts
LAB_DEPS=1 bash "$RUN" picture node --single-threaded "$L/bounds.mjs"
LAB_DEPS=1 bash "$RUN" geometry node --single-threaded "$L/geometry.mjs"
LAB_DEPS=1 bash "$RUN" continuity node --single-threaded "$L/continuity.mjs" "$EVIDENCE/time-map.json"
```

The old Watch tests describe the original match.
Running those assertions directly on Joint reproduces two differences in 83167.
The former Blue 8 reception disappears in the first 400 samples, and Red 8's contact-free interval now ends at tick 216.
The geometry check preserves the separate endpoint finding.
Adding --compare-unequal reproduces the failed assertion comparing 400 samples with 401.
Both same-length comparisons must match exactly.

## Scope and interpretation

The evidence uses a 20 second opening for 2201, a 50 second opening for 83167, 20 seconds for 2202 with ends reversed and 20 seconds for 9869000 with plans exchanged.
The endpoint is inclusive.
The latter two are deliberate changes to the reference input.
Only 2201 is offered in this particular HTML.
The episode file has complete settings, all events, selected requests, contact fractions, first differences and digest definitions for both versions.
The reading counters there describe the raw sensor state.
The display separately checks the origin of a remembered spot so an aged public announcement cannot appear as a private sighting.
An internal physics boundary has two equivalent descriptions and is marked as ambiguous.
A control event is separate from a touch.
The match still has a single contact marker per player and the existing rig infers the striking foot.
The tests use the same stage, rig, motion, contacts and match timeline.
The geometry check leaves only the shirt texture unpainted and measures actual skinned boot triangles.
No controller, animation correction or replay input reaches a decision.

## Capture and verification

A new capture requires a separate assigned slot, the existing hardware guard, a fresh directory with a verified package and parity-export.json, and an idle, healthy Apple Silicon Mac.
Do not start a session just to inspect the existing film.
The authorized path uses installed Chrome in a new offline sandbox, Apple Metal and hardware H.264 only.
The shared limiter still applies to every check.
Inspect pressure, thermal state, load and browser and encoder processes before and after, then confirm closure and no partial file.
Set GAME_CHROMIUM to the installed Chrome executable only during an authorized capture.
The driver uses the ordinary player controls and the browser's playback clock.
It never injects a player pose or outcome.
The previous software driver is outside this experiment.

```bash
CANDIDATE_HARDWARE=assigned LAB_CPU_SECONDS=32 PARITY=export LAB_DEPS=1 bash "$RUN" capture node --single-threaded "$L/browser.mjs" "$OUT" 1 > "$OUT/browser1.json"
LAB_DEPS=1 bash "$RUN" map node --single-threaded "$L/time-map.mjs" "$OUT" 1 > "$OUT/time-map.json"
bash "$RUN" decode bash "$L/decode.sh" "$OUT" "$EMPTY_STILLS_DIRECTORY" 0 33 60 100 109 152 156 196 230
```

Use a new empty stills directory on a Mac with the system command line tools.
The decoder requires a hardware VideoToolbox session and checks the active timeline cues in the saved film.
View the actual stills separately.
Exact events may share the same film frame even at quarter speed.
Use the HTML marks and Next event for exact inspection.
