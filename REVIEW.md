# Football movement review

This branch is a snapshot for review.
No movement changes were made during consolidation.
The production reference is [main at f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989](https://github.com/tony-ng-vn/Footbal-Manager/tree/f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989).
The last integrated experiment is [f1d1ce84](https://github.com/tony-ng-vn/Footbal-Manager/tree/f1d1ce84f51ea0f3cec4a45ace7f4dcf92baf258).
The review tip retains that experiment's source tree, including the direction-aware gait.
Running the default viewer here is therefore different from checking out production.

Start with the [character comparison](review/video/mesh.mp4), then the [11v11 replay](review/video/broadcast.mp4).
At about 13 seconds in the character comparison the fitted human kick keeps rotating after the player's forward motion slows.
Both simulated bodies settle early.
The [three-controller film](review/video/comparison.mp4) answers a different question about animation selection.
Motion matching is absent from both sides of the 11v11 replay.

## What went wrong

- Both matches model one effective boot per player, nominally 40 cm forward with compliance.
  A prepared strike depends on support, timing, relative motion and contact angle.
  Playback has to infer an anatomical striking foot, support foot and reachable pose from the resulting history.
  A small final ball gap can conceal large adjustments.
- A signed fallback clock was superseded by unsigned recorded phase during backward travel.
  The body could move backwards while playing a forward stance.
- Heading could reverse from +6 to -6 rad/s in one decision interval.
  On seed 42, home-9 stopped recovering from a touch and then crossed an approach threshold while still aiming for the same pass.
  The motor and the decision both contributed.
- Estimated turn and preparation time omitted missed support windows.
  A planner that held the request constant and started the ball with zero spin could predict a strike the live controller never executed.
  Several impulses can be one sustained graze.
  See the [causal replays](research/foundation/causes.md) and [turn trace](research/foundation/turn.md).

## Which implementation runs

| Revision or entry | What is active |
| --- | --- |
| f56db29e | Production TypeScript motor, contact solver, seven-action body, replay and Three.js. |
| fa0d8af9 | Prior physical-player review with the three cloud studies, walking, recovery, browser physics and body inspection. See [study index](research/human-motion/README.md). |
| 3109b502 | Direction-aware longitudinal pose sampling and ankle sampling. Present on this review branch in ordinary match playback. No gameplay decisions change. |
| 267de09f and 6572c2fa | Gait ablations, turn limits, first-contact forecasts, compute measurements and alternative language probes. These run only through research commands. |
| d3cb865f and f1d1ce84 | Opt-in grounded motor, optional replay load buffer, footprint and trunk response, predictor, private observation experiments and rendering. [Ground runner](research/foundation/ground.mjs) selects original, grounded and grounded with forecast via in-memory hooks. Default matches still use the original motor. |
| 5538d6f7 | Original local A/B/C trial captured on fa0d8af9 and merged as a separate page. A uses the adapter at checkout time. B selects clips explicitly. C searches pose and trajectory samples on CPU. Neither B nor C participates in the ground experiment. |
| [ce2d9841 and 12cfcf7f](https://github.com/tony-ng-vn/Footbal-Manager/tree/12cfcf7ff88dcf24d0ad21410620dbbc83a70d9e) | Separate continuous motor with placeable boot, then whole-passage motion assembly. History-only second parent of aa490242. Inspect this tree independently. |
| [91440ba1](https://github.com/tony-ng-vn/Footbal-Manager/tree/91440ba1d76eb8ee8a19f8e0329f1174c21f9608/overnight) | Complete overnight archive retained as second parent of d6c2ddb9. Selected [animation](overnight/animation), [reuse](overnight/reuse), [body](overnight/body), [locomotion](overnight/locomotion), [feet](overnight/feet), [mesh](overnight/mesh), [step](overnight/step), [contact](overnight/contact) and [reach](overnight/reach) evidence is also visible here. Archived patches are unapplied. |
| e35b6d72 | [Blood scratch probe](review/blood-smoke/motor/lib.blood) only exercises arithmetic and the Wasm interface. No scratch controller, ball model or comparison exists yet. It is separate from the earlier real visibility benchmark. |

Use a full Git clone.
A ZIP or shallow checkout may omit source revisions loaded by the evaluation scripts.
Use a detached worktree for each historical variant instead of merging competing motors.
The deliberate history-only merges are for review, not a proposed integration into main.

## From intention to screen

1. [Sight](src/small-match/perception/sight.ts) estimates velocities from private observations at 20 Hz.
   [Small-match decisions](src/small-match/player.ts) and [11v11 decisions](src/eleven/decisions.ts) request a destination, heading and swing.
   A request does not guarantee a touch.
2. [Engine](src/small-match/engine.ts) executes six 120 Hz steps per observation.
   [Movement](src/small-match/movement.ts) owns position, velocity, facing, phase, support and preparation.
   In grounded mode it projects a mid-stance foot placement, limits force changes and yaw, releases an exhausted stance and advances a free leg even at low translation speed.
   A cloned motor can test the incumbent and three alternative leads using perceived rolling velocity and the same swept ball solver.
   The score includes a short period after first contact.
3. [Ankle compliance](src/small-match/ankle.ts) and [ball contacts](src/small-match/rules/contact.ts) resolve actual impulses.
   Player collisions, recovery, contact and subsequent control are separate events.
4. [Recording](src/eleven/recording.ts) stores pose rows, sparse beliefs, fractional events and optional grounded load data.
   [Presentation](src/eleven-view/presentation.ts), [timeline](src/match-view/timeline.ts) and [playback](src/playback.ts) reconstruct padded strips and interpolate the recorded path.
   Replay lookahead is unavailable to the live player.
5. [Match adapter](src/body/match.ts), [gait controller](src/body/controller.ts) and [contacts](src/body/contacts.ts) select and mix motion, infer a strike side and request footprints.
   [Animation](src/body/animation.ts) applies captured rotations, load response, leg IK and sole corrections to the [rig](src/body/rig.ts).
   [Three.js character](src/body/footballer.ts) skins the resulting pose.
   Display corrections do not feed impulses back into the match.

## Evidence and rejected choices

- [Gait study](research/foundation/README.md) and [paired results](review/measurements/results.csv).
  Backward pre-IK target correction fell from 25.12 to 15.03 cm on seed 71593.
  Abrupt reversal increased transition jumps.
  Full reversal improved that target metric but elevated more supported feet.
  The partial blend retained on this branch still increased reach flags.
  Lowering the pelvis further worsened jerk.
- [Turning](research/foundation/turn.md).
  Isolated yaw limits delayed preparation by up to 92 ms.
  The grounded variant subsequently revisited finite yaw together with support and prediction.
- [First forecast](research/foundation/forecast.ts) and [live trial](research/foundation/live-plan.ts).
  On disturbed unseen approaches, committing once lost powered passes, while replanning improved them in controlled trials.
  In the autonomous evaluation all 131 fast 3v3 repeats examined were passive.
  Changed scores alone do not disprove a physical change.
- [Ground study](research/foundation/ground.md).
  Late braking caused overshoot, long stances exceeded reach and distance-only swing timing allowed extended unsupported travel.
  The revisions changed braking anticipation, stance duration, release and swing timing.
  The original ground result files preserve interim runs, not a separate code commit for every parameter sweep.
  On the two final fresh 11v11 starts, abrupt reversals went from 38 to zero and strikes from 28 to 21.
  Immediate repeats decreased in 11v11 but increased in 3v3.
  The controlled receive and carry lost close control.
  The trial is not validated for default play.
- [Physical principles and alternatives](research/foundation/mechanics.md), [motion coverage](research/foundation/data.md), [external experiments](research/foundation/human.md) and [compute decision](research/foundation/compute/README.md).
  Existing Kimodo output and DeepPhase data were inspected.
  No new model was trained or generated.
  Blood, C++, Rust and TypeScript visibility masks matched on the benchmark fixture.
  The full match gain was too small to justify a migration.
  TypeScript and Three.js remain in use.

## Reproduction

Use Node 26 as tested, npm, Git and WebGL 2.
Run one heavy job at a time from the applicable checkout root.
The original evidence is under [review/measurements](review/measurements).
New runs write under ignored artifacts.
For historical runs use the specified commit before installing dependencies.

```sh
git worktree add --detach ../production-player f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989
git worktree add --detach ../animation-trial 5538d6f79706016c329bf473e5c398816d811bd0
git worktree add --detach ../natural-player 12cfcf7ff88dcf24d0ad21410620dbbc83a70d9e
npm ci
mkdir -p artifacts/foundation
node --test --test-concurrency=1 tests/*.test.ts simulation-engine/*.test.ts research/trial/path.test.ts
npm run build
npm run dev -- --host 127.0.0.1
```

Open /eleven.html?seed=42 for match playback, /body.html for [Body Lab](docs/body-lab.md) and /movement.html for [Movement Lab](docs/movement-lab.md).
Run npm ci and npm run dev in the production worktree for the actual original actor.
The [browser walking](docs/browser-walking.md), [recovery](docs/browser-recovery.md) and [step choice](docs/browser-step-choice.md) studies have their own prerequisites.
The [physical-player index](research/human-motion/README.md) links individual offline procedures and adverse outcomes.

### Animation selection

In ../animation-trial use the following commands.
The importer verifies the pinned CMU conversions and generates the private IK adapter locally.
The same commands work here but panel A then includes the direction-aware gait.

```sh
npm ci
node research/trial/get.mjs
node research/trial/bake.mjs
npm run dev -- --host 127.0.0.1
```

Open /movement-comparison.html and select the continuous drill, individual scenarios or free controls.
Use matched trajectory to isolate pose selection.
Natural mode uses response presets.
Ball paths here are scripted.
For the 1, 6 and 22 actor benchmark use the [trial protocol](research/trial/README.md).
For the search-only benchmark run node research/foundation/compute/search.mjs . in the review checkout after importing there.

### Simulation, replay and video

Run these in the review checkout.
For an exact historical gait and angular study use 6572c2fa in a separate worktree.
The Mac render scripts use Chrome, playwright-core, ffmpeg and Pillow with macOS fonts.
Set GAME_CHROMIUM to the Chrome executable if needed.

```sh
mkdir -p artifacts/foundation
bash research/foundation/run.sh
node research/foundation/turn.ts > artifacts/foundation/turn.json
node research/foundation/forecast.ts > artifacts/foundation/forecast.json
node research/foundation/live-plan.ts > artifacts/foundation/live.jsonl
node research/foundation/causes.mjs > artifacts/foundation/causes.json
node research/foundation/walk.mjs
node research/foundation/human.mjs
node research/foundation/ground.mjs
node research/foundation/coordination.mjs
node research/foundation/broadcast.mjs --mesh
node research/foundation/broadcast.mjs
python3 research/foundation/film.py
python3 research/foundation/film.py --slow --overlay
bash research/foundation/pacing.sh
```

Open /research/foundation/review.html after run.sh for the original gait comparison.
See [film protocol](research/foundation/film.md), [human probes](research/foundation/human.md) and [native and Wasm builds](research/foundation/compute/README.md) for separate inputs and clock definitions.
For the unfinished Blood smoke probe, run mkdir -p review/blood-smoke/public then run BLOOD=/absolute/path/to/blood bash review/blood-smoke/build.sh from the root with the documented Apple Silicon linker setup.
Its exported advance function only evaluates square root, sine and cosine.

### Alternate passage controller

In ../natural-player run npm ci and node --test tests/natural.test.ts.
Run node research/natural/scene.ts scan 30 to find paired receptions.
For example, run SEED=4242 node research/natural/scene.ts save drive 5374 130.
The [scene manifest](review/natural/inputs.tsv) lists seed, absolute switch tick, subsequent frame count and hashes of both saved JSON files.
The original ignored BVHs and fitted binary are not bundled.
The [clip index](review/natural/moves.json) records 126 fitted segments.
Obtain the corresponding permitted CMU BVHs using the [conversion sources](research/foundation/data.md), preserve filenames and run node research/natural/bake.ts /path/to/bvh-folder artifacts/natural/moves after creating artifacts/natural.
Open /natural.html via Vite and use its window.study interface.
Exact source folder contents and byte parity of this historical bake have not been independently verified.

## Assumptions and outstanding failures

The horizontal pelvis proxy, scalar yaw inertia, force envelope, grip, swing clock and approach speed are approximations.
No measured force plate, independent anatomical impact solver or full segment momentum validates them.
The forecast omits opponents, deflections and ankle compliance and only revises a subset of actions.
Grounded recordings can still disagree with event-driven foot placement.
The CMU kick has no synchronized ball or known contact time.
Its peak toe speed aligns the views, and the approach speeds differ.
Low toe motion includes foot roll and is not a direct slip measurement.
A few seeds, an offline render and one Mac cannot establish population-level realism, sustained performance, cross-browser determinism of the experimental policy or a perceptual preference.
The [asset and video manifest](review/ASSETS.md) distinguishes rendered observations from inputs and links all review films.
