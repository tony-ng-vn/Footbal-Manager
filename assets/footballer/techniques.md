# Fitted match player

Open [techniques.blend](techniques.blend) in Blender 5.3.1. The Player mesh has
four influences per vertex at most. Select its armature in the Action Editor.
Each of the ten actions has a left and right version, keyed at 60 Hz.
Focus marks the intended touch. Inspect Plant, Load, Follow and Recover on
either side. The editable actions include travel for standalone playback.

The anatomy, garment fitting surface, joint markers, weights and adult male
targets are derived from the [MakeHuman Community MPFB2 data](https://github.com/makehumancommunity/mpfb2/tree/30c159e4632ce72a6c0c6ec9650987cf432608cc/src/mpfb/data)
under [CC0 1.0](https://github.com/makehumancommunity/mpfb2/blob/30c159e4632ce72a6c0c6ec9650987cf432608cc/LICENSE.md#c-the-license-for-the-bundled-assets).
The fitted character uses the project's 22-joint bind pose. These football
actions were authored for this study. Existing locomotion retains its own
source credits and terms.

## Export

From the repository root, run the following through the usual compute queue.

```sh
blender -b --factory-startup --disable-autoexec -t 3 assets/footballer/techniques.blend \
  --python-exit-code 1 -P assets/footballer/techniques.py
node --test tests/techniques.test.ts
```

Commit the updated source and [runtime asset](../../src/body/athlete.bin)
together. The asset is gzip-compressed JSON. Positions, normals, weights
and local quaternions are stored in units of 1/10000. Rotations are in
bone order, XYZW, after removing Blender's bind roll and converting to Y up.
The exporter omits root translation, cameras, props and review textures.
The match palette supplies team colours and numbers for both fitted shapes.
The close mesh has 11,281 triangles. The viewer builds and shares reduced
meshes for smaller projected sizes.

Development reads the export directly. Both Vite builds store differences
between poses, shapes and successive indices in a separate, content-hashed
download. For equal-length left and right takes, version 3 predicts the left
channels from the mirrored right channels and stores every integer difference.
Unpaired takes keep their own channels.

The version 4 download stores these same data in a binary wrapper before
gzip. It maps signed integers to unsigned values with zigzag encoding and
groups the low bytes together, then the next bytes, and so on. This lets
gzip compress runs of zeros without changing any samples. Colours and other
metadata stay in the JSON header. The reader checks the payload and each
reconstructed pair. It still accepts the original export and versions 1
through 3. The build restores the full export and checks it against the
source. There is no extra file to generate or commit.

## Replay

A resolved strike or touch supplies the time and foot. Technique labels are
visual estimates from the event and nearby recorded ball positions. Neither
a request to kick nor a missing boot can start a performance on its own.
The viewer aligns Focus to the strip clock and blends the take with the
existing stride. Gaze, planted feet and reach still run on the posed rig.
The match keeps its recorded positions, timing and ball trajectory.

If the fitted asset cannot load, the match uses the existing procedural
player and gait. The separate body sandbox keeps its original player.

## Diagnosing movement in a match

Use the [player animation handoff](replay-review.md) to distinguish a
missing player asset, an off-ball stride and a gesture tied to a touch.
It includes a reproducible example of a boot moving abruptly at toe-off.
