# Experiment A · A dribble touch from one camera

Can hand-read movement cues improve on freezing the opening pose? For this
short passage, yes. The left boot cuts the ball across the body while the right supports. Treat this as a manually fitted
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
through 12.48 s. Select **Behind player** for anatomical ankle markers.
Cyan follows left, orange follows right. The white ring tracks the ball
even when the body hides it. These markers draw through the mesh. The approach axis stays fixed. Orbit to see depth. **Compare local video** uses a browser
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
| 12.375–12.44 | Numbered thigh above low boot, opposite heel raised, head down, arm rises | Load right support, flex left knee, open left boot |
| 12.458–12.52 | The swinging boot moves across the ball silhouette. Ball moves left and up the picture. Arms spread. | Left touch bracketed approximately by 12.47–12.52, pelvis turns under shoulders |
| 12.56–12.64 | Advancing boot comes down, trunk inclines and arms reverse | Transfer support to left, lift right ankle, redirect hips |
| 12.68–12.80 | Defender obscures ball, then it reappears. Stride opens and head rises. | Right landing and left recovery, more forward speed |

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

## Corrected findings

The earlier right-foot assignment at b608eee was wrong. At 12.3525 s the
number on the right shorts leg is above the low boot. The raised heel
belongs to the left leg. At 12.415 the left knee passes in front of the
right. The front replay around 8.74–8.90 shows why the right boot can
appear to touch the ball as the left swings through. The defender obscures
part of that view. The replay clocks are separate. No triangulation was used.

Anatomical labels, support and swing targets, stance widths, boot opening
and the ball start were revised together. All three fits were rerun.
The player still raises the right arm. A whole-body mirror would reverse
that arm and the direction of the cut. The starting ball is 0.055 m left
of the approach axis and 0.485 m forward. These are inferred inputs.
A lateral placement sweep around the chosen start was reviewed on the
same marks. All alignment figures are development measurements.

At 454 × 245 the head and ankles averaged **9.10 px** against **19.68 px**
frozen. Knee error averaged 8.99 px. The ball averaged 5.85 px across
ten marks. Registration removes pan, so these numbers cannot establish
world accuracy. Grid mismatch reached 3.33 ms. The fitted pose still
raises the striking knee more than the reference suggests.

| Change | First simulated impulse | Speed after impulse |
| --- | --- | --- |
| Knee priority | 114.6 ms left | 7.61 m/s |
| Reflect and swap sides | 114.6 ms right | 7.61 m/s |
| Body clock × 1.2 | 93.8 ms left | 9.18 m/s |
| Body and initial spacing × 1.07 | 114.6 ms left | 7.97 m/s |
| Ball 4 cm toward player's right | 122.9 ms left | 4.40 m/s |
| Ball 65 cm toward player's left | none | — |

At 12.4896 s the left boot strikes with right support. The simulated
outgoing velocity is approximately (−5.12, −0.54, 5.61) m/s in body-lab
world axes before ground response. Negative X points right relative to
initial travel. The rear view shows this as screen right. The replay
angle shows it moving up and left. Tests check both the contact side and
the direction, including the reflected trial. The 4 cm perturbation still
changes speed substantially. The controller cannot adapt its stride.

Bone length error and planted sole drift stayed under 1e-8 m before
rounding. A plant begins only after both translation and ankle descent
finish. Maximum joint displacement was 10.03 cm per 1/120 s. Node 24.22.3
averaged 3.26 ms per clip over 100 warm runs, peak process RSS 110884 KiB.
Rendering and 22-player cost remain unmeasured.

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
