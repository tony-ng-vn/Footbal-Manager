# Can the visible boot redirect a rolling ball?

Yes, for one floor-fitted right-foot step in a private Croqueta recording.
The ball changes course under the existing passive solver.
The character follows a fixed path and cannot yet respond to a command or recover from a miss.
This is a development experiment, with no production entry point or change to match defaults.

## Watch or reproduce

Open the local `artifacts/motion-engine/review.html` directly in a WebGL 2 browser.
The page contains the game model, fitted data and simulation code.
No server or network connection is needed.
Start with the nominal live roll and the +30 cm miss at 1x.
Switch to boot detail and jump to impact to inspect the contact.
Pose fidelity compares the original fit with successive processing stages on the same model and camera.
Knee replay compares poses immediately before and after the historical leg solve.
The 14.1 second `comparison.mp4` shows the whole take and two full passes of each ball condition at 60 fps.

This branch started at fa0d8af952a83b95c6d4e3617247448be6d6aa90, an ancestor of the reviewed snapshot.
The historical runner reads the exact trial and saved measurements from c69344accf7c7aed3f5560dfdc8fe79ef08c5d43 with Git.
The rig, exported model, shoe and ball contact implementation agree across those revisions.
The other changes in the review snapshot were left out.
Coordination was checked at 38e33b92d94c68ce96c3c90715a6892daf056bcf.
This isolated experiment has no outstanding orders.

Use Node 24 or later with project dependencies installed.
The private inputs and generated evidence stay in ignored artifacts.
A fresh checkout needs the reviewed Git object and the local input archive.
Only if missing, fetch the review branch with `git fetch origin review/movement-foundations-full`.
In an empty artifacts directory, restore the archive from the repository root with `tar -xzf /path/to/local-inputs.tar.gz`.
The archive contains the saved viewer inputs and reference images under `artifacts/motion-engine/source` and the fitted historical clips under `artifacts/trial`.
Do not overwrite another trial.
The raw source videos are for local review only.

Run from the repository root.

```sh
node research/motion-engine/history.mjs
node research/motion-engine/import.mjs
node research/motion-engine/run.mjs
node_modules/.bin/tsc -p research/motion-engine
node --test research/motion-engine/*.test.ts
node research/motion-engine/bundle.mjs
~/.local/bin/agent-process run --name croqueta-check --ttl 120 -- node research/motion-engine/check.mjs
~/.local/bin/agent-process run --name croqueta-mask --ttl 120 -- node research/motion-engine/silhouette.mjs
~/.local/bin/agent-process run --name croqueta-film --ttl 300 -- node research/motion-engine/film.mjs
```

The last three commands need local Chrome.
The movie also needs ffmpeg.
The browser check covers all 21 selections and compares browser impact times with the Node traces.
The normal project checks are `npm test`, `npm run build` and `npm run test:browser` with GAME_CHROMIUM set to the installed Chrome binary.

## What survived

The original viewer directory contained the five-second 60 fps source, reconstruction, extraction and adjustment scripts, 300 landmark frames with visibility, frame differences, 120 smoothed and adjusted observations, pixel ball circles, the GLB and 120 RGBA renders.
The source and reconstruction matched the local 07 and 08 videos byte for byte.
The viewer solved local rotations on demand.
There was no calibrated pitch trajectory, measured floor, true support force, independent 3D ball track or measured impact time.
No new extraction or model training was run.

| Input | SHA-256 |
| --- | --- |
| src.mp4 | 98136df7b7aae28fab0ce7da1a4c4ad0bdb4bfca5b91dcfa7ce35819b722d7dc |
| winger.mp4 | 55ecad57a8cc573723feef039f84c3374ee7b98454387edc0614592fd5261029 |
| a.npy | 324ccbdb82cc8498371cb63902d68a5e735503a1f5de81494512a2e2eb5c8f0c |
| data.json | 23e91c4ae435dcf107cbcab7b608890c9e383e0f6fce6bb036cffb1da5cb1cdc |
| adjust.json | 8f0fdb0d5bd2b9272c61ce5bbcf2eb68af33e0cfa509440fbc625721642ac477 |
| balls.json | 706b16bcf508a28a7aae6c724c742127d54b6176b2e8b105fa9560b83bd6fa4b |
| index.html | f506aca2d7f318ef2edb3588fcd7fcb64dac87747637af561b7b707c478b450d |
| footballer.glb | e9bf33d0f9fdf9191bbd4d6318510cb8ca380ec15cfe08c00d735927af20720e |
| trial/clips.json | a072ad2690ca33b18c96d11d7e4ecb36ca0edd82e4658cc84a2e8b47c661d4a8 |

The historical trial uses motion data obtained from mocap.cs.cmu.edu, created with funding from NSF EIA-0196217.
See the [reviewed trial](https://github.com/tony-ng-vn/Footbal-Manager/blob/c69344accf7c7aed3f5560dfdc8fe79ef08c5d43/research/trial/README.md) for conversion and rebuild details.

## Pose fidelity

Keep the original frame indices divided by 60, including the last held sample.
The reference uses the original variable bone translations and scale.
The fixed rig keeps the same local rotations and pelvis but restores bind offsets.
The estimate uses 410 pixels per metre, image centre x = 640 and floor row 684.
Lateral travel belongs to the root once.
Unknown forward root travel is zero and depth landmarks remain hip-relative.
The pose uses Three.js XYZ with Y up and +Z forward.
The solver uses pitch (X,Z,Y) with height last.
Ball circles remain pixel observations only.

- `take.json` stores versioned observations, both fits and backward differences for heel and toe velocity.
- `silhouette.json` compares alpha masks in the original orthographic camera.
  Minimum intersection over union was 0.999972 across all 120 images.
  This checks the port in one projection.
- `stages.json` records per-joint angular changes at 60 Hz, shoe paths and lock targets.
  Across 600 held ankle comparisons the median displacement from restoring fixed lengths was 4.82 cm, p95 was 14.04 cm and the worst was 22.48 cm.
  The fixed rig penetrated the ground by up to 6.8 cm on held samples.
  The right foot already jumped 120.86 degrees at 4.25 s in the original fit.
  Interpolation lowered the peak to 60.43 degrees and added no observations.
- `poses.json` keeps the 120 Hz path and the 60 Hz diagnostic poses.
  The diagnostic adds a 15 degree turn over 0.6 s, a half-weight pose blend, the trial's 0.42 radian limit, ankle targets and the existing two-link leg solver.
  The contact fit branches from interpolated playback before steering.
  It changes only pelvis height to place the lower boot on the turf.
  This assumes continuous support and is unsuitable for jumps.

## One live touch

Keep the right foot trajectory fixed from 2.50 to 3.15 s and start one rolling ball at (-0.58, 0.22) m with velocity (-1.1, 0) m/s and rolling spin.
Use the visible inside forefoot section 12.5 cm forward in bind space.
Fit the horizontal solver disc to the sphere chord at the most exposed point of the skinned inside wall.
Gate sweeps on vertical overlap at both ends.
Check actual surface samples independently on both boots.
Use the existing 120 Hz step, zero swing and ankle compliance.
Reject unrepresented persistent deflection or several impulses in a substep.
This is a one-sided approximation.

The development rule was one passive reversal within 1 cm of the sampled surface, a clear opposite shoe and exact free-roll equality for every negative control.
The first instep proxy failed with 13.6 mm penetration.
Using just the widest forefoot vertex with a height correction still failed by 11.3 mm.
The final fit uses the exposed surface across that section.
These starts were inspected while fitting geometry and give no held-out success rate.

| Change from nominal | Result | Sampled right shoe gap at impact |
| --- | --- | --- |
| None | One touch at 2.674233 s | +0.09 mm |
| +10 cm across the incoming path | One touch at 2.709926 s | +5.64 mm |
| +30 cm | Miss, exact free roll | No contact |
| No ball | No events, no ball state | No contact |
| Collider off | Exact free roll through the shoe | No contact |
| Right ankle lifted 35 cm by leg solve | Exact free roll | No contact |
| +2 m | Exact free roll | No contact |

The nominal ball changed horizontal velocity from (-0.916, 0) to (+0.254, +0.316) m/s.
The opposite shoe stayed at least 3.65 cm clear at sampled ticks.
The +10 cm case shows the disc can still fire early.
A small vertex gap is not proof of accurate anatomy, force or true timing.
The recorded ball never drives the live solver.
See `live.json` for every proposed and executed boot, free ball, live ball, event fraction, normal and velocity.
The outgoing velocity comes from replaying the same substep only up to its first impact.

## Why the old jumps matter

`history.json` reports the p95 of per-frame maxima and five worst final events for each of 28 matched runs.
The individual B and C files contain all local angular changes, clip identity, jump state, lock state, correction distances and cue markers.
The four angular samples are the selected source key, blended pose, limited pose and solved pose.
Locks change targets before the solve and do not independently rotate a joint.

All 28 peaks matched the saved results to within 0.01 degrees.
Every worst joint was a knee and all 14 motion search peaks occurred without a clip jump.
On walk to jog at 2.05 s the left target correction dropped from 6.66 cm to zero.
Knee rotation was 20.79 degrees before the solve and 48.90 degrees afterward.
Some drills share the same opening.
These are repeated observations, not independent viewer judgments.

**Next experiment.** Ease only the release of the ankle target and rerun the same walk-to-jog and validation cut against unchanged inputs.
Reject a reduction in knee peaks that increases planted drift or toe penetration.
Keep the raw source rotation jump as a separate fitting problem.
The 90 cases, responsive steering, two-foot interaction, spectator preference and match integration remain untested.
