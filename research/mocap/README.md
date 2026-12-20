# Motion examples for the same body

Can a foot placement learned from an ordinary sidestep help a player recover, shield the ball and change direction? A planned sidestep is evidence about movement. It cannot tell us when an unexpected push calls for a step.

## Where to start for free

| Source | Practical use | Constraints |
| --- | --- | --- |
| [CMU Graphics Lab BVH conversion](https://github.com/adventuring/mocap/tree/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU) | Short and medium right sidesteps (83_66, 83_55), soccer kicks (10_01, 11_01). Inspect locally on CPU. | [Conversion notes](https://github.com/adventuring/mocap/blob/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU/LICENSE-CMU-Mocap.txt) quote CMU's permission for research and commercial projects and add no conversion restrictions. The original site was inaccessible here. Confirm current terms before releasing data or learned weights. |
| [Ubisoft La Forge LAFAN1](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) | Contains push, stumble and recovery examples. | CC BY-NC-ND 4.0. Exclude from the game's training inputs unless separate rights are obtained. |
| [FreeMoCap](https://github.com/freemocap/freemocap) with existing cameras | Record voluntary changes of direction, stopping and foot plants. Use several calibrated views with the feet visible. | Record consenting adults with permission for training and intended distribution. Review software and model terms separately. Keep the capture tool separate from the game. |

The [CMU motion index](https://github.com/AtelierCircle/CMU-MoCap-10-14/blob/7cdbc42e86b5c1d6ca38486f0b53d913eb2ab058/CMU-INDEX.md) identifies the actions. Bruce Hahne's conversion retargeted them to a different skeleton and warns of possible hip errors, joint flips and foot sliding. The archive's conversion note requests this acknowledgment.

> The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

## Reproduce the free CPU check

Run `node research/mocap/inspect.mjs` from the repository root after installing the viewer dependencies. On first use it needs curl and network access to raw.githubusercontent.com. It verifies SHA-256 digests before parsing and caches about 3.65 MB under ignored `artifacts/mocap/`. With the cache, the same command works offline. The original clips and intermediate marker files stay local. [Body Lab](../../docs/body-lab.md) includes the fitted inspector poses and a separate set of in-place actions under `public/motion/`. See the [sources and redistribution terms](locomotion.md).

The first run computed finite skeleton transforms for 2,810 frames at about 120 Hz. For each ankle, we measured peak world displacement over 50 ms divided by elapsed time and rest leg length. This includes whole-body translation. We skipped the initial 250 ms because the opening reference pose caused a spurious speed peak.

| Clip | Frames | Peak left ankle (leg lengths/s) | Peak right ankle (leg lengths/s) |
| --- | ---: | ---: | ---: |
| 83_66 short sidestep | 673 | 2.16 | 1.52 |
| 83_55 medium sidestep | 737 | 3.51 | 2.24 |
| 10_01 kick | 802 | 5.59 | 11.16 |
| 11_01 kick | 598 | 8.53 | 14.09 |

A sidestep to the right can have a faster left ankle as the trailing leg catches up. Preserve both legs and their timing when fitting the movement. Do not identify the leading leg or the instant of contact from peak speed alone.

## Fit the clips to our player

After preparing the [research environment](../README.md) and npm dependencies, run these commands from the repo root.

```bash
node research/mocap/inspect.mjs --export
research/.venv/bin/python research/body/retarget.py
research/.venv/bin/python research/body/check_motion.py
research/.venv/bin/python research/body/preview_motion.py
```

All output stays under ignored `artifacts/mocap/`. Open the generated `preview.html` locally to scrub the fit from the front and side. The blue points are anatomically adjusted targets, and green points show the fitted MuJoCo segment origins. The original motion may differ from both. Keep this local file out of distributions because it embeds motion data.

- `--export` adds a JSON file per clip with timestamps, world landmark positions, leg length and source up axis. Toe points are end-site proxies.
- Fitting removes the initial 30 frames per clip, aligns heading, scales the markers to the target body and uses inverse kinematics to solve for joint poses. Each compressed NumPy file contains `times` in seconds from the retained start, `qpos` in MuJoCo order, `targets` in metres and corresponding body `names`.
- Check joint limits, quaternion norms, left/right alignment, speed, ground clearance and body overlap. Near-floor travel during a 100 ms window can include a legitimate lift or pivot. Confirm support before interpreting it as sliding.
- Kinematic playback sets a pose at each frame. It cannot establish what forces held a person upright, whether our simulated player can follow the sequence or when a boot hit a ball. See [training design](../movement.md) for the next step.

### First fit on the 1.80 m player

All 2,690 retained frames stayed within joint limits. Maximum sole penetration and enabled self-overlap both measured 0.00 cm at the reported precision. The fitter limits hinge speed to 20 rad/s as a smoothing heuristic. Both kicks reached this limit.

| Clip | RMS position error over 15 adjusted targets | Near-floor foot travel over 100 ms (95th percentile / maximum) |
| --- | ---: | ---: |
| 83_66 | 0.51 cm | 0.74 / 2.23 cm |
| 83_55 | 0.76 cm | 1.20 / 4.29 cm |
| 10_01 | 1.50 cm | 2.31 / 8.40 cm |
| 11_01 | 1.71 cm | 3.36 / 18.45 cm |

To fit our box-shaped boots, the solver moved each sidestep ankle outward by roughly 5 cm. Comparing the fitted ankles directly to the aligned, scaled source before these adjustments gave RMS errors of 4.96 cm and 4.58 cm for the two sidesteps. Check this stance change when varying body proportions. Inspect the faster kick's near-floor movement before using it to teach foot placement.

## A first training experiment

1. **Screen the clips.** Look for foot sliding, joint flips and unit errors. Record the clip ID, performer, frame time, source and terms. Treat contact estimated from low height and speed as uncertain. A BVH skeleton supplies neither foot forces nor ball contact labels.
2. **Fit our body.** Align the vertical and forward axes, scale by leg length and fit the feet, pelvis and torso to our joint limits. Smooth the solution over time. Check drift of each planted foot and reject impossible poses before training.
3. **Learn a movement prior.** First fit a low-dimensional curve for swing-foot clearance and timing relative to the support foot. Let the existing joint controller track it. Ask the controller for a relative step direction and distance instead of naming a football action. Record failed attempts too.
4. **Practice with physics.** Compare the conventional controller, imitation alone, then imitation with a learned correction under varied perturbations. Reward a stable finish and successful movement. Charge for sliding, excess torque and unnecessary steps. Limit every controller to the same observations and forces.
5. **Check transfer.** Split data by person and session before slicing clips. Both sidesteps come from subject 83, so these two clips alone cannot validate transfer to another person. Keep kick subject 11 separate if using subject 10 to develop retargeting. Use fresh simulated trials when training changes. Report results after five seconds and include recovery failures. Only try a larger network if it improves held-out behavior enough to justify its runtime.

No external GPU or paid dataset is needed to inspect these clips or test a small controller. These four clips are pipeline checks. No mocap-trained player ships in this prototype.
