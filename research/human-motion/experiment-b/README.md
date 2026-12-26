# Experiment B · Automatic football motion capture

**Useful for pose review. Keep out of gameplay and physical imitation targets.** The CPU model follows an isolated player and recovers some dribbling motion through a challenge. Depth, foot support and identity under overlap remain too uncertain. [Local handoff](HANDOFF.md) · [Tool and access review](TOOLS.md) · [Measurements](metrics.json)

## Watch and reproduce

From the repository root on Linux with Node 24, Python 3.12 and FFmpeg, use the existing checkout. In Cloud start with `source cloud/env.sh`. Install repository dependencies with `npm ci` if missing.

```bash
npm run dev -- --host 127.0.0.1 --port 5194 --strictPort
```

Open [the standalone research viewer](http://127.0.0.1:5194/research/human-motion/experiment-b/). Pause, scrub, change view or switch takes. The left skeleton shows filtered targets and the right mesh shows the rig fit. Orange indicates visibility below 0.5. Both disappear when association fails. This uses local assets only.

Replay the frozen detections without video, model downloads or a browser. The only import outside Python's standard library for this step is NumPy 1.26.4.

```bash
D=research/human-motion/experiment-b
A=artifacts/b
python3 -m venv "$A/env"
P=$A/env/bin/python
"$P" -m pip install -r "$D/requirements.txt"
"$P" "$D/reconstruct.py" "$D/detections.json.gz" "$A/replay"
for f in motion drill metrics; do cmp "$D/$f.json" "$A/replay/$f.json" || exit 1; done
```

Run on a new continuous take with numeric start and exclusive end in seconds. Omit the crop for a single subject. The optional crop takes initial normalized hip x, y and full width fraction. The detector sees the full height. Set the optional ball radius in pixels at 540 px image height.

```bash
"$P" "$D/extract.py" "$MATCH" "$A/new.json" 9.916666 11.5 --hz 12 --roi .52 .52 .23 --radius 21
"$P" "$D/reconstruct.py" "$A/new.json" "$A/new"
```

For the full run, stop the viewer first. Set MATCH and DRILL to the respective local file paths. Chromium defaults to /usr/bin/chromium, overridable with CHROME. This regenerates the committed research outputs in place.

```bash
export MATCH='/path/to/second.mov' DRILL='/path/to/first.mov'
bash "$D/run.sh"
```

`node "$D/control.mjs"` independently regenerates both CMU image sequences, camera-space truth and a viewer screenshot under artifacts/b. It also exercises the view and take controls. The extractor accepts a directory of timestamp-named JPEGs instead of a movie. Local movies use ffprobe best-effort presentation seconds paired in order with OpenCV decoding and SHA-256 of the file. Tested that path on a 24-frame MJPEG encode of the frontal control. Check rotation, stream alignment and timestamp origin on unfamiliar files.

## Inputs and decisions

Both supplied Screen Recording 2026-12-21 movies decoded through the attachment reader. Each exceeded the 32 MiB transfer limit. We used decoded frames requested at 12 Hz and 540 px short side, kept the returned sample labels and left source hashes null. These are screen times, including replay speed changes. The reader reports 120 fps for both. Distinct underlying broadcast frames and exact original PTS are unknown. Local MOV inference can differ in sampling, resolution and compression. No footage or weights are included.

| Recording | Size | Container / video seconds | Selected interval | Reason |
|---|---|---|---|---|
| 3.48.03 PM | 3572×1996 | 32.416 / 32.393 | [7,9) | Full-body solo footwork, contrasting with earlier cropped legs |
| 3.49.06 PM | 3596×2004 | 37.228 / 37.210 | [9.916666,11.5) | Close replay of the dark-kit dribbler against white shirts, ending before the cut |

**Question.** Does camera angle change the reliability of recovered pose on the same movement? Hold the extractor fixed and vary azimuth from 0° to 65° on 24 paired samples of CMU 10_01 from 4 to 6 seconds of the fitted recording. Require at least 90% frame recovery, mean hip-relative joint error below 10 cm and support timing within a sample (83 ms) in both views before considering imitation. Missing transitions matter separately.

| View | Poses | Visible landmarks | Joint / ankle error | Matched / missed / extra transitions | Matched timing MAE | Support step with known root |
|---|---|---|---|---|---|---|
| 0° | 24/24 | 99.4% | 11.30 / 15.71 cm | 2 / 6 / 1 | 42 ms | 4.95 cm |
| 65° | 24/24 | 94.3% | 11.24 / 14.88 cm | 5 / 3 / 0 | 83 ms | 6.42 cm |

The inspector's fitted footballer supplies independent joint positions and boot clearance via parseRecordings and soleHeight. Both cameras are level, 5 m from a fixed centre, 32° vertical field of view. Mean Euclidean error uses shoulders through ankles (12 joints) after subtracting the reference hips, without rotation alignment. Reference contact means lowest boot point below 3.5 cm. Pair like transitions per foot once within 250 ms, nearest first for each reference event in time order. Support step measures horizontal ankle movement per adjacent reference support pair with the true root added back. It includes ankle roll. This is one rendered kick, with no force labels. Real match accuracy remains unknown.

**Three development attempts.** Change only crop width on the same 19 match samples, starting at (.52,.52). Select by accepted frames. A hip jump above 32% of crop width or 24% of frame height fails association. The last accepted centre seeds the next crop. The separate drill uses the entire frame.

| Take | Accepted | Rejected / absent | Visible landmarks | Bone CV | Second difference before → after |
|---|---|---|---|---|---|
| 29% baseline | 15 | 4 / 0 | 64.7% | 11.8% | 34.5 → 14.7 cm |
| 23% selected | 17 | 2 / 0 | 74.8% | 12.3% | 38.5 → 13.1 cm |
| 37% | 10 | 8 / 1 | 46.6% | 8.8% | 33.8 → 14.8 cm |
| Solo | 24 | 0 / 0 | 100% | 4.9% | 12.9 → 5.7 cm |

Torso colour spot checks agreed with the selected kit across accepted samples. The baseline picked up a white shirt during occlusion and the gate rejected it. Limb swaps and mixed limbs remain possible. Coverage counts visibility ≥0.5 over all 14 targets and all frames. Bone CV averages standard deviation divided by mean length for eight upper and lower limb segments. The three-frame second difference includes genuine acceleration. A symmetric 1:2:1 filter smooths contiguous samples only. Lower variation can reflect losing difficult frames. No manual landmark edits. Manual work was locating shots, selecting the player, setting ball size and reviewing outputs.

Cloud Linux x86-64 exposed four CPUs worth of quota, 16 GiB RAM, about 30 GiB free disk and no visible NVIDIA GPU. MediaPipe Solutions Pose full 0.10.21 ran single-person detection per image on CPU. Extraction took 0.52–0.77 seconds per video second across the six runs. Peak process RSS was under 292 MiB. This includes initialization inside the extractor and image reading, excludes imports, attachment sampling, rendering and reconstruction. Timings are short-run observations. No GPU measurements.

## Reading motion.json and drill.json

- t is seconds. names indexes joints and visibility. Anatomical Left/Right Arm, ForeArm, Hand, UpLeg, Leg, Foot, ToeBase correspond to shoulder, elbow, wrist, hip, knee, ankle and foot index. These are the rig suffixes after mixamorig. MediaPipe indices are 11–16, 23–28 and 31–32. Visibility is a model score, with no calibrated positional error.
- Raw image landmarks in detections.json.gz use crop-normalized coordinates. crop gives horizontal pixel bounds. relative stores native x,y,z,visibility for all 33 landmarks. Rejected candidates remain there. The two truth arrays are simulated reference poses in camera coordinates.
- Filtered joints use estimated metres relative to the hip midpoint, right-handed X camera-right, Y up, Z toward the viewer. Flip model Y and Z and scale the median thigh plus shin to the rig's 0.83 m. yaw in radians estimates heading from the hip axis. hipUV is normalized image position from top left. No camera motion, zoom, perspective or pitch calibration was solved. root and ballWorld stay null.
- contact is [left,right]. When both ankles are visible, a candidate is within 5.5 cm of the lower ankle and at least 55 cm below the hips. This local floor proxy can mistake flight for stance. relativeSupportStepM measures horizontal movement relative to the hips during consecutive inferred support samples. World sliding cannot be measured from that alone.
- ballUVR contains unverified image circle candidates (x/width,y/height,radius/height). OpenCV Hough circles with brightness, surrounding grass and vertical continuity checks retained 17 match candidates. White shorts caused false positives before gating. No ball search on the drill. Null means unknown. Never use these as touches.

[CMU sources and terms](../../mocap/README.md). No direct resale of converted motion data. Review footage and model rights before distributing derivatives beyond research.

> The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
