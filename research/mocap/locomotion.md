# Locomotion recordings for Body Lab

Run `node research/mocap/locomotion.mjs` from the repository root with the viewer dependencies installed. The first run fetches **three** additional CMU trials (0.93 MB) from the [same pinned BVH collection](https://github.com/adventuring/mocap/tree/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU) as the [four pilot clips](README.md). The shared inspector verifies SHA-256 even on a cache hit and exports Y-up world landmarks under ignored `artifacts/locomotion/`. Only asset authoring needs these files.

## What the recordings show

The windows below compare two similar poses one stride apart, before retargeting, retiming or closing the loop. Frames are zero-based indices in the exported JSON at approximately 120 Hz. The 30 opening frames are outside every window. The exact cut for a game loop can shift to align contacts.

| Trial | Frames compared | Elapsed | Travel | Speed | Pose difference |
| --- | ---: | ---: | ---: | ---: | ---: |
| 16_47 walk | 135 → 268 | 1.108 s | 1.54 m | 1.39 m/s | 1.39 cm |
| 16_36 jog | 43 → 137 | 0.783 s | 2.23 m | 2.85 m/s | 2.89 cm |
| 143_01 run | 33 → 76 | 0.358 s | 2.55 m | 7.12 m/s | 6.11 cm |

Scale each coordinate by the [research body's](../body/player.xml) combined thigh and shin length (0.884 m) divided by the BVH leg length. Travel is the horizontal displacement of the midpoint between hips. Pose difference is the RMS distance between corresponding pelvis-relative landmarks at the endpoints, using knees, ankles, toe proxies, shoulders, elbows, wrists, neck and head. These are estimates on a converted skeleton. The fast run implies 5.6 steps/s at the file's sample rate, so treat it as a pose reference and retime for sprinting.

A low endpoint difference can hide a bad conversion. We excluded 16_45 despite a 4.35 cm pose difference. Its left wrist stayed 16–25 cm **behind** the elbow along the travel direction in all 84 frames from 35 through 118, while the right wrist stayed in front. The pilot MuJoCo fitter also showed self-overlap in this interval. For all clips, infer possible support from sustained low, slow feet and check the result against the retargeted boots. The BVHs provide no force or ball impact labels.

## Rights and alternatives

[CMU's site](http://mocap.cs.cmu.edu/) and [FAQ](http://mocap.cs.cmu.edu/faqs.php) were unavailable directly from this cloud environment. We checked Bruce Hahne's [conversion notice](https://github.com/adventuring/mocap/blob/f80c3e254b375ed1ce5aa47cdcf62c46fb52a7cf/CMU/LICENSE-CMU-Mocap.txt#L162-L176), which adds no restrictions and quotes CMU's commercial-use permission. [FormRig's dated transcription](https://github.com/nodemode-dev/formrig/blob/ed87c64d099289aae420a901b7240c0154f8560c/assets/clips/CREDITS.md#L24-L29) and [Animancer's FAQ extract](https://github.com/KybernetikGames/animancer/blob/6054ec295f98a94f1f51a3045bf22f0a61276758/docs/source/asset-sources.html#L630-L634) reproduce CMU's redistribution terms.

> The motion capture data may be copied, modified, or redistributed without permission.

> You may include this data in commercially-sold products, but you may not resell this data directly, even in converted form.

The quoted terms support retargeting and including the results in the game. Keep these terms with the animations. Do not resell the recordings or conversions directly. CMU requests the following acknowledgment.

> The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

For broader style coverage, [100STYLE's retargeted motion](https://github.com/orangeduck/100style-retarget#license) is CC BY 4.0. Its separate character mesh is restricted to non-commercial research. [Ubisoft LAFAN1](https://github.com/ubisoft/ubisoft-laforge-animation-dataset) uses CC BY-NC-ND 4.0, which excludes commercial use and distribution of adaptations. Neither collection is bundled.

Three cyclic references contain no starts, stops or cuts to search for when changing direction. Revisit motion matching when a licensed library of transitions can demonstrate less sliding or smoother turns on held-out runs than phase-aligned blending.
