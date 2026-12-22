# Movement Lab

Run `npm run dev` and visit `/movement.html`.
The local viewer needs WebGL 2.
The four panels share a timeline in seconds.
A, B and C start with example CMU captures, independent of the video and the Cloud results.

Choose a local video and use each JSON button to open a separate motion recording.
The viewer reads these files in the browser.
It neither uploads them nor stores them across reloads.
Each JSON starts at its first timestamp by default.
Set Start at to place that first sample at a different timeline second, then press Enter.
Go to start returns to that position.
Use Sample to step through the original zero-based sample indices, even without video.
The panel footer retains its original sample time.
These controls shift the displayed start only and cannot correct drift or replay speed differences.
For MOV and MP4 with a supported presentation index, the step buttons use the video's presentation timestamps.
Otherwise they step by 1/60 second, which may differ from a video frame.
Actual frame decoding depends on the browser and codec.
The timeline extends to the longest recording.
Short motion panels go blank outside their time range.

Drag a 3D view to orbit it and scroll to zoom.
The Skeleton switch overlays the fitted joints on CMU examples.
JSON data is shown as a skeleton because positions alone do not specify all joint rotations.
Cyan and orange trails show the past half second of left and right ankle positions.
White shows the ball path if supplied.
Mint rings use a recorded support flag or, for CMU only, less than 1 cm of fitted sole clearance.
A question mark means support is unknown.
Gold projects the hips onto the ground unless a recorded centre of mass is supplied, in which case a gold sphere marks it.
These guides cannot establish forces or physical stability.
There is no live physical controller or disturbance injection in this viewer.

## Local Cloud review

With the two Git objects available, extract only the original exports under ignored artifacts.

```sh
mkdir -p artifacts/movement/cloud
git show a5648f0c35dce769e454f4cce20602e9c0194dc7:research/human-motion/experiment-a/motion.json > artifacts/movement/cloud/a-motion.json
git show a5648f0c35dce769e454f4cce20602e9c0194dc7:research/human-motion/experiment-a/metrics.json > artifacts/movement/cloud/a-metrics.json
git show 63548c6:research/human-motion/experiment-b/motion.json > artifacts/movement/cloud/b-motion.json
git show 63548c6:research/human-motion/experiment-b/drill.json > artifacts/movement/cloud/b-drill.json
```

Open a-motion.json, b-motion.json and b-drill.json using the three JSON buttons.
Keep a-metrics.json for the regression test.
The third panel then shows a second B capture.
For a side-by-side display set all three starts to 12.375 seconds.
This lines up sample zero for inspection only.
The clips have different source labels and no verified shared clock or footage.
Cloud timestamps are approximate decoder labels, independent of the local movie's presentation index.

Inspect A sample 13 at approximately 12.483 seconds.
Sample 14 is the first sample after the simulated left strike with right support.
The ball travels toward the player's right, along negative X in the initial travel frame.
Anatomical sides are inferred through overlap.
Corrected fit 3 remains the export for continuity, although fit 1 now scores slightly better on knees.
Overall ball error exceeds the corrected unfitted baseline.
Its model plants and simulated ball do not establish observed contact.
B shows camera-oriented hip-relative metres without a floor or world ball.
Dimmer dots indicate lower landmark visibility and the footer gives the minimum recorded visibility.
B's ankle-height guesses do not establish support.
Narrow capture samples 10 and 11 are blank because tracking was rejected.
Trails stop at gaps and show relative motion only for B.

Set `MOVEMENT_CLOUD=1` for both checks below after extraction.
The unit check compares both A files byte for byte with the pinned Git revision before checking the strike and trajectory.
It saves `artifacts/movement/cloud.png` and `artifacts/movement/gap.png` before opening any optional video.

## Example motion file

This synthetic example illustrates the format only.

```json
{
  "frames": [
    {"time":0,"joints":{"Hips":[0,1,0],"LeftFoot":[0.1,0.09,0],"RightFoot":null},"contacts":{"left":true}},
    {"time":0.5,"joints":{"Hips":[0.1,1,0],"LeftFoot":[0.1,0.09,0],"RightFoot":[0,0.1,0.2]},"ball":[0,0.11,0.5],"centerOfMass":[0.1,1.1,0]}
  ]
}
```

Use strictly increasing, nonnegative source timestamps in seconds.
An observation is held until the next sample within the recording.
Positions are absolute [x,y,z] metres in a right-handed Y-up frame with ground at zero.
The [Body Lab joint names](../src/body/rig.ts) define the skeleton and anatomical sides.
The importer accepts pelvis, hip, knee, ankle, elbow and wrist aliases including left_ankle.
Use null for missing observations.
Unknown joint names and extra metadata are ignored.
Convert other layouts, scales and time origins before import.

## Checks

Run `node --test tests/movement-lab.test.ts` for timestamp and import validation.
Run `GAME_CHROMIUM=/path/to/chrome node tests/movement-browser.mjs` for a browser smoke check.
Set `MOVEMENT_VIDEO` to an absolute local video path to include playback.

## Live MuJoCo balance experiment

Run `npm install` and `npm run dev`, then choose MuJoCo physics in Movement Lab or open `/mujoco.html`.
The separate page runs the research player in local WebAssembly and draws its collision shapes.
Drag to orbit and use Pause to freeze the simulation.
Reset restores the starting stance and pauses.
Choose an impulse and push the orange right shoulder, then press Play or Step 0.1 s.
While running, a push takes effect immediately.
The contact count includes all model contacts, including several points on one sole.
The motors use the standing controller from `research/body/body.py` and cannot take recovery steps.
The browser uses MuJoCo 4.2.0 and the Python lab uses 3.3.7, so longer trajectories can differ.

Run the local Chrome check with the following command.
It compares the pelvis position after 50 steps to the Python reference and saves screenshots under `artifacts/movement/`.

```sh
GAME_CHROMIUM="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node tests/mujoco-browser.mjs
```
