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

Run `node research/mocap/inspect.mjs` from the repository root after installing the viewer dependencies. On first use it needs curl and network access to raw.githubusercontent.com. It verifies SHA-256 digests before parsing and caches about 3.65 MB under ignored `artifacts/mocap/`. With the cache, the same command works offline. The project includes the inspector only.

The first run computed finite skeleton transforms for 2,810 frames at about 120 Hz. For each ankle, we measured peak world displacement over 50 ms divided by elapsed time and rest leg length. This includes whole-body translation. We skipped the initial 250 ms because the opening reference pose caused a spurious speed peak.

| Clip | Frames | Peak left ankle (leg lengths/s) | Peak right ankle (leg lengths/s) |
| --- | ---: | ---: | ---: |
| 83_66 short sidestep | 673 | 2.16 | 1.52 |
| 83_55 medium sidestep | 737 | 3.51 | 2.24 |
| 10_01 kick | 802 | 5.59 | 11.16 |
| 11_01 kick | 598 | 8.53 | 14.09 |

A sidestep to the right can have a faster left ankle as the trailing leg catches up. Preserve both legs and their timing when fitting the movement. Do not identify the leading leg or the instant of contact from peak speed alone.

## A first training experiment

1. **Screen the clips.** Look for foot sliding, joint flips and unit errors. Record the clip ID, performer, frame time, source and terms. Treat contact estimated from low height and speed as uncertain. A BVH skeleton supplies neither foot forces nor ball contact labels.
2. **Fit our body.** Align the vertical and forward axes, scale by leg length and fit the feet, pelvis and torso to our joint limits. Smooth the solution over time. Check drift of each planted foot and reject impossible poses before training.
3. **Learn a movement prior.** First fit a low-dimensional curve for swing-foot clearance and timing relative to the support foot. Let the existing joint controller track it. Ask the controller for a relative step direction and distance instead of naming a football action. Record failed attempts too.
4. **Practice with physics.** Compare the conventional controller, imitation alone, then imitation with a learned correction under varied perturbations. Reward a stable finish and successful movement. Charge for sliding, excess torque and unnecessary steps. Limit every controller to the same observations and forces.
5. **Check transfer.** Split data by person and session before slicing clips. Both sidesteps come from subject 83, so these two clips alone cannot validate transfer to another person. Keep kick subject 11 separate if using subject 10 to develop retargeting. Use fresh simulated trials when training changes. Report results after five seconds and include recovery failures. Only try a larger network if it improves held-out behavior enough to justify its runtime.

No external GPU or paid dataset is needed to inspect these clips or test a small controller. These four clips are pipeline checks. No mocap-trained player ships in this prototype.
