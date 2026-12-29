# Body Lab

Run `npm run dev` and open `/body.html`. Match Lab also lists it under **Scenario**.
The player, kit and ball are generated locally in Three.js. The viewer reads two small local motion files. It needs WebGL 2 and no external asset service.

![Procedural footballer seen from four angles, with a tactical inset](images/footballer.webp)

## Play or inspect

- Click the floor to move, drag to orbit and scroll to zoom. WASD moves relative to the camera. Hold Shift to sprint. Q and E sidestep without changing heading.
- Use K to kick with the right boot. A moving player brakes first. B puts the ball back in front of the player. Shift-click places it anywhere on the ground. Change the offset to see a glance or a miss.
- Choose a movement to demonstrate it. The Kick menu item resets the starting position. The Kick button keeps the current ball.
- Use C for cameras, R to reset, Space to pause, and the arrow keys for one 120 Hz step. Scrub up to ten seconds of recent play. Moving after a seek branches the recording.
- **Mocap review** plays the four fitted trials with their original travel. Front and Side follow the hips. The green foot markers mean the lowest part of a boot is within 1 cm of the floor. They do not measure forces.
- Set the shirt number to zero to hide the print. Each kit has four editable colours. Changes to skin and hair preserve the current pose.
- Choose six or 22 players for a rendering load. The extra players reuse the same motion at different phases. Only the controlled player interacts with the ball.

## Ownership

The [controller](../src/body/controller.ts) runs at 120 Hz with no renderer or DOM. It owns world motion, phase, foot anchors, collision samples and the ball. The swept toe and heel contact the ball through the existing [impact](../src/physics/strike.ts) and [motion](../src/physics/motion.ts) functions. These sandbox contacts have no effect on recorded matches or research trials.

The [animator](../src/body/animation.ts) samples a Three.js AnimationMixer from absolute phase. Walking, jogging and sprinting use the same left-plant convention. Stride and speed set cadence. The hips retain vertical movement and local sway. The mesh root follows the simulation. Captured knee planes guide two-link IK, and lean and gaze are visual adjustments. These are fitted and authored motions. No learned controller runs here.

The [rig](../src/body/rig.ts) is about 1.80 m tall. Names follow the `mixamorig` convention with 22 joints, a relaxed bind pose and neutral local rotations. External clips need rest-pose retargeting. The [packer](../research/mocap/inspector.py) derives hinge order and axes directly from the research body. The [reader](../src/body/recordings.ts) corrects neutral limb directions and matches the lowest sole to the recorded clearance, including airborne frames.

| Research segment | Three.js joints after the prefix |
| --- | --- |
| pelvis, chest, head | Hips, Spine, Neck |
| upper_arm, forearm, hand | Left or Right Arm, ForeArm, Hand |
| thigh, shin, foot | Left or Right UpLeg, Leg, Foot |
| Extra articulation for presentation | Spine1, Spine2, Head, both shoulders and toe bases |

Research forward, left and up map to Three.js +Z, +X and +Y. Match coordinates (x, y, height) map to (x, height, y). Match facing is measured from +x toward +y. Ball height is clearance under the ball.

## Inspect the same rig in a match

- For **autonomous 11v11**, use `/eleven.html?seed=42` on
  [the full match branch](https://github.com/tony-ng-vn/Footbal-Manager/tree/integration/eleven).
  Broadcast follows the play. Wide shows the full team shape. Match kits come from the adapter's team data.
- `/?layout=full&seed=42&tick=160` opens Broadcast on the 105 × 68 m pitch.
  Choose Wide or add `&camera=Wide` to see both goals. C cycles the cameras.
  This 24-second 11v11 motion preview uses the existing scripted positions. It has no autonomous decisions or physical contacts.
- `/?seed=42&tick=916` opens the recorded 3v3 match on its 32 × 22 m pitch.
  Choose **11v11 preview** from the scenario menu to compare the full pitch.

All three use [the Body Lab adapter](../src/body/match.ts) and the local `public/motion/actions.bin`.
Development and tools read the original files. The [full build](../tools/pack-motion.ts) also emits
`motion/actions.v1.bin` and `motion/recordings.v1.bin`. Only Mocap review requests recordings.
The match-only build ships just the packed actions.
After rebaking motion, start a fresh build and deploy the HTML, JavaScript and motion files together.
The browser uses a checksum in each motion URL and [checks the restored bytes](../src/body/motion-data.ts)
before playback. Missing or mismatched motion produces a visible error.
The adapter reuses a rig per ID and selects geometry from projected height.
The preview inspector can force the close mesh. All detail levels use the same pose.

Prepare each recording once with the ordered frames and a loop flag.
Draw using fractional replay time, player ID, team, number, keeper, position in metres, facing and optional speed.
Pitch `(x, y)` maps to Three.js `(x, 0, y)`.
The recorded boot phase controls gait when available. Its XY describes one effective boot centre.
[Contact poses](../src/body/contacts.ts) use player ID and touch or strike time to approach the recorded ball centre.
Support phase and lateral reach suggest a foot. The simulation does not record an anatomical striking side.
The same fitted swing can play on either leg. Bounded IK helps the forefoot reach a recorded contact and the other foot hold its ground.
Ball height is clearance above the surface. [The match stage](../src/match-view/stage.ts) places the centre one physical radius (11 cm) higher. The same radius guides the pose at every zoom.
The preview and recordings without contact events keep their sampled gait.
Movement, contacts, scoring and restarts stay with the simulation.

## Reproduce

From the repo root with Node 24 and the viewer dependencies installed, source `cloud/env.sh` in Bash on Codex Cloud.

```bash
npm test
npm run build
npm run test:browser
npm run test:body
npm run bench:body
```

The last two commands save screenshots and benchmark results under `artifacts/body/`. The benchmark measures real WebGL 2 frames at 960 × 540. The isolated CPU sample excludes GPU submission and presentation. By default Chromium uses software rendering. Use `BODY_GPU=1 npm run bench:body` on a consumer machine and verify the reported renderer before judging a 60 FPS target.

## Use the player in another scene

The match generates the squad from [TypeScript](../src/body/footballer.ts). The files below export the navy number 8 with the same bind pose, skin weights and seven in-place clips. Leave vertex colours enabled. Match-specific timing, planted feet and ball contacts come from the live adapter.

| Asset | Intended use |
| --- | --- |
| [Close GLB](../public/models/footballer.glb) | 25,836 triangles for close replay or authoring |
| [Tactical GLB](../public/models/footballer-tactical.glb) | 2,098 triangles for a player up to 42 pixels tall |
| [Editable Blender scene](../assets/footballer/footballer.blend) | Close mesh, 22 bones, seven actions, packed colour and roughness maps |

In Blender, select the armature and choose a take in the Action Editor. On **Player**, the seven **Edit** vertex groups select the skin, shirt, shorts, socks, boots, hair and facial detail. The UVs address a small palette and shirt print. A separate unwrap would be needed for painted skin textures.

After changing the mesh or kit, run `npm run export:body`. The exporter reloads both GLBs and checks the skin, joints and all seven clips. Then rebuild the packed scene with Blender 4.3. Append `-- --fbx` for a convenience FBX under `artifacts/body/`.

```bash
blender -b --factory-startup --python-exit-code 1 -P assets/footballer/editable.py
```

Only changes to the motion source, rig or boot shape require rebaking. The optional commands below need the [research environment](../research/README.md) and internet on the first run to populate the verified BVH cache. Original motion files and intermediate data stay under ignored `artifacts/`.

```bash
node research/mocap/inspect.mjs --export
node research/mocap/locomotion.mjs
research/.venv/bin/python research/body/retarget.py
research/.venv/bin/python research/body/check_motion.py
research/.venv/bin/python research/mocap/inspector.py
node assets/footballer/bake.ts
npm run export:body
```

## Source and rights

The model and surface details are original procedural geometry. No external human mesh, clothing, portraits or model conversion service are required. See the [recording sources and terms](../research/mocap/locomotion.md) for the motion data. Include this credit with the derived animations. Direct resale of motion data, including conversions, is prohibited.

> The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
