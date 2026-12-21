# Experiment A · A dribble touch from one camera

Can hand-read movement cues improve on freezing the opening pose? For this
short passage, yes. Contact is fragile. Treat this as a manually fitted
kinematic example for comparison, with no evidence yet of transfer to a match.

See the [local agent handoff](HANDOFF.md) for three fitting attempts, including the original mismatch.

## Run from the repository root

Use Node 24, the repository dependencies and a WebGL 2 browser.

```bash
source cloud/env.sh
npm ci
node research/human-motion/experiment-a/evaluate.mjs
npm run dev -- --port 5176
```

Open http://localhost:5176/research/human-motion/experiment-a/ and scrub
through 12.48 s. Orbit to see depth. **Compare local video** uses a browser
object URL and seeks the original recording locally. Codec support and seek
latency vary. Pause to compare individual frames. For variants the source
clock shows equivalent phase, while the contact readout uses elapsed seconds.
The clip resets at the end and the endpoints do not join.

Regenerate with `node research/human-motion/experiment-a/evaluate.mjs --write`.
Without the flag it compares both files to a fresh run excluding timing.
The script also checks repeatability, reflection, contact timing, a clean miss,
independence of pose from ball placement, stud drift, floor clearance,
joint steps and bone lengths. No training or source video is needed.

## Reference and interpretation

The supplied screen recording reports 3600 × 1946, 35.6693 s overall,
35.6283 s video and 120 fps. Decoded samples show an opening wide run
(0–3.125 s), another view around 9.375 s, a closer replay around 12 s,
then a different run (18.75–25 s) with further angles around 28 and 31 s.
The close replay gives the clearest view of the feet before occlusion.
12.4583 and 12.470 look virtually identical. There appears to be slow
motion or repeated imagery. The original bytes exceeded the 32 MiB
workspace transfer limit. SHA-256, native presentation timestamps, effective
unique-frame rate and replay speed are unknown. All times use the decoder's
sampling grid. No correction to real match speed was attempted.

| Screen time | Visible in samples | Interpretation used in the rig |
| --- | --- | --- |
| 12.375–12.44 | Near boot low, far heel up, head down, arm rises | Load left support, flex right knee, open right boot |
| 12.458–12.52 | Far boot swings across the ball silhouette. Ball moves left and up the picture. Arms spread. | Right touch bracketed approximately by 12.47–12.52, pelvis turns under shoulders |
| 12.56–12.64 | Advancing boot comes down, trunk inclines and arms reverse | Transfer support to right, lift left ankle, redirect hips |
| 12.68–12.80 | Defender obscures ball, then it reappears. Stride opens and head rises. | Left landing and right recovery, more forward speed |

The camera follows the runner. A diagonal line shifts across the picture.
Foreshortening, blur and overlapping legs make foot identity uncertain.
The pelvis is a proxy for weight shift. Centre of mass, pressure, gaze,
actual braking forces, joint twist and 3D ball travel cannot be recovered
from these marks. The dip suggests loading. The model assumes steady
initial forward speed then acceleration and a lateral change, without
claiming a measured braking profile.

## Method and decision

One clip, twelve manual samples and five perturbations, all development data.
Compare moving versus frozen pose by mean Euclidean pixel distance for the
head and both ankles, with the same observed shorts centre in both.
Keep the demonstration if moving improves on frozen, the simulated strike
falls in the visual window and the wide case misses. This weak baseline
only tests whether movement helps. Revising the arms and trailing boot
after viewing the comparison makes this an in-sample result.

- Use the existing 1.80 m rest body, sole samples, bend solver and generic
  Wardrobe mesh. No running clip, learned pose model or physics controller.
  Smooth steps between footprints and independent foot pitch and yaw
  determine the ankle targets. Leg reach limits pelvis height. Knee poles,
  shoulder counter-rotation, elbow swing and head lift define the other joints.
  Foot locks are imposed. No forces balance the body.
- Transform three rounded samples per boot into the shared strike and
  dry-pitch motion functions. Test overlap at 480 Hz in clip time.
  The initial ball rolls at 0.9 m/s. Its position was fitted manually.
  Subsequent marks never enter the simulation. Discrete samples can miss
  grazing collisions. The boot has no recoil and there is no defender.
- Estimate 75 pixels/m from apparent stature and ball size. Approximate
  an orthographic view at 20 degrees off side and about 19 degrees above
  horizontal. The evaluation removes camera translation and therefore
  cannot test global travel. The viewer uses its own framing.

## Findings

At 454 × 245 the moving body averaged **10.45 px** against **19.69 px**
frozen across 36 marks. Head, left ankle and right ankle means were
12.83, 7.72 and 10.79 px. The simulated ball averaged **22.53 px**
over ten visible marks. Nearest export sample mismatch reached 3.33 ms.
This says nothing about native frame sync or world error. The simulated
touch at 12.4875 s is consistent with the bracket. The right knee still differs from the image and the exit stays crouched.
The simulated ball separates less convincingly than the planted feet.

| Change from fitted run | First impulse after start | Speed after impulse |
| --- | ---: | ---: |
| Fitted | 112.5 ms right | 3.79 m/s |
| Reflect across X = 0 and swap sides | 112.5 ms left | 3.79 m/s |
| Body clock × 1.2, same incoming ball | 90.3 ms right | 6.67 m/s |
| Body and initial spacing × 1.07 | 112.5 ms right | 3.73 m/s |
| Ball 4 cm farther out | 354.2 ms right | 2.15 m/s |
| Ball 55 cm farther out | none | — |

The first setup at X = −0.39 m missed the intended strike and caught
the ball later at 346 ms. Moving it to −0.35 m supplied the fitted run.
The shifted case repeats the original placement after the leg revision.
The taller case preserves relative spacing and the faster case retimes
the whole action. Neither tests autonomous foot placement.

Bone length error and planted sole drift were below 1e-8 m before rounding,
as expected from the constraints. Maximum joint displacement was 10.00 cm
per 1/120 s in the fitted run. Fast hand motion remains a concern.
Node 24.22.3 averaged 3.20 ms per clip over 100 warm runs with 115936 KiB
peak RSS for the evaluation process including retained trials. Rendering
and 22-player cost are unmeasured.

## Integration handoff

Read motion.json directly. Join inferred.frames and simulated.ballCentre
by time in seconds. Use Hips as root and prepend mixamorig to each
src/body/rig.ts joint key. Left and Right are anatomical. Positions are
absolute metres. The native run() in study.mjs also gives world rotations
for reproducing twist. Convert with inverse parent times child as in
viewer.mjs. Hits use seconds relative to the interval start.
observed.manualPixels contains only reference annotations. Never drive
a match ball from the exported centres or apply these strikes a second time.

Next, freeze this fit and annotate another unobstructed touch before
changing any parameters. Test whether a controller can adjust its step
using an earlier ball sighting under the same joint constraints.

Experiment A only. Coordination checked at
38e33b92d94c68ce96c3c90715a6892daf056bcf. No unanswered orders for this assignment.
