# Local movement comparison

Does changing the animation controller improve visible movement on identical inputs?
Compare the untouched match adapter with an explicit clip controller and a CPU pose search.
Prioritize visible stance stability, transitions and body mechanics, then check for spikes above a 16.7 ms frame budget.
Use the individual drills for development and the separate validation cut for a generalization check.
Keep one heavy job active at a time.

## Rebuild locally

Run from the existing checkout with dependencies installed.

```sh
node research/trial/get.mjs
node research/trial/bake.mjs
~/.local/bin/agent-process run --name motion-page --ttl 28800 --port 5189 -- node node_modules/vite/bin/vite.js --host 127.0.0.1 --strictPort --port 5189
```

Open http://127.0.0.1:5189/movement-comparison.html.
The first two commands cache converted BVHs and expose the private fitting and IK routines in ignored artifacts only.
The source extraction depends on the current private function boundaries at fa0d8af.
The page needs no external services after import.
Generated measurements and the video live under artifacts/trial.
No game entry, existing asset or simulation module was changed.
The character order on coordination at 38e33b92 covers the shared adapter.
This local trial has no separate inbox assignment.

## Sources

The data used in this project was obtained from mocap.cs.cmu.edu.
The database was created with funding from NSF EIA-0196217.
See the [conversion license](https://github.com/adventuring/mocap/blob/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU/LICENSE-CMU-Mocap.txt) and the existing research/mocap provenance notes.
The conversion permits project use.
Keep the raw database local.
No third-party controller code or Epic assets were imported.

The [Orange Duck implementation](https://github.com/orangeduck/Motion-Matching), [simulation root discussion](https://theorangeduck.com/page/code-vs-data-driven-displacement), [Epic Pose Search](https://dev.epicgames.com/documentation/en-us/unreal-engine/motion-matching-in-unreal-engine) and [Game Animation Sample](https://dev.epicgames.com/documentation/en-us/unreal-engine/game-animation-sample-project-in-unreal-engine) informed the separation of steering and pose retrieval.
The offline import checks pinned Git blob IDs and finite transforms.
The travel log samples lateral and forward metres and heading every quarter second after trimming the reference pose.
16_08 and 16_57 decelerate from jog speed.
16_37 through 40 are shallow veers, 41 through 44 are tighter jog turns and 51 through 54 are faster arcs of varying extent.
Do not interpret any of these as an exact 180 or full sprint brake.
10_01 and 11_01 peak at 11.16 and 14.09 right ankle leg lengths per second respectively.
Use the already fitted 10_01 kick.
11_01 lacks a verified ball contact alignment here and stays out of both controllers.

## Interpretation

A calls matchPlayers.prepare and update on synthetic match snapshots.
Ball drills include synthetic boot phases and contact events for the replay adapter.
B selects a representative clip by speed, braking and heading error.
C scans individual samples at 10 Hz using local ankle positions and differences, contact, hands, head, root velocity, kick intent and projected displacement and heading at 0.2 and 0.5 seconds.
It sees the current command and visible ball only.
Both use a short crossfade, angular limits and a bounded ankle lock with analytic leg IK.
The fitted captures retain limb and trunk rotation and vertical hip movement but remove horizontal hip travel.
Acceleration, sprint stops, defensive shuffles, turns beyond the captured range and receiving are approximations.
There is no learned controller or dynamic balance.
Natural mode uses steering presets with different response limits for the same velocity commands.
Timing differences are experimental assumptions.
Ball travel is a common prescribed replay with an approximate boot gap at event time.
A visible miss does not alter the ball.
Free mode records up to one minute per take.

## Checks

In the page console, await trial.benchmark(method,count) with methods 0 through 2 and counts 1, 6 and 22.
Run serially.
Each row in final-bench.jsonl gives median, p95, p99 and maximum over 150 browser intervals after 30 warmup frames.
CPU covers animation update, submission includes render submission and interval uses requestAnimationFrame.
The JS heap covers the whole page, varies with garbage collection and excludes GPU memory.
The load uses separate close-detail actors receiving synchronized zigzag inputs and no match simulation.
The renderer is hardware accelerated on this Mac.
This does not establish a complete match frame budget.

The drift field in quality.json is already normalized.
It is mean horizontal boot proxy speed in m/s for adjacent frames within 25 mm of the pitch.
Foot roll can contribute.
Depth is worst penetration in metres and air counts frames with both soles higher than 35 mm, including normal running flight.
Snap is maximum local rotation in degrees per 60 Hz frame.
Response is time to change root velocity by 0.25 m/s in milliseconds.
Stops are displacement in metres and turn errors are degrees after half a second.
These root metrics coincide by design in matched mode.
Miss is the positive distance in metres between proxy surfaces at an event.
No force, collision quality or foot pressure is measured.
