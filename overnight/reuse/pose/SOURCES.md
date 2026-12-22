# Primary evidence and how it changed this check

SkillCorner provided the public [sample description](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/data/bodypose/README.md) and [manifest](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/data/bodypose/MANIFEST.json).
The sample is one short counterattack selected for a tutorial.
The provider's [loading functions](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/src/data/pose_loading.py#L78-L100) convert to a fractional tracking frame.
Their [pitch convention](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/README.md#L49-L53) uses metres along the long and short dimensions.
The native pose records already carry interpolated tracking XY.
An actual 25 Hz pose frame divisible by five aligns with the 10 Hz source.
The first sample is not such a frame.
This changed the first interpolated bracket and motivated a separate check using exact anchors.
Detection and pose can disagree, so an available XY point alone never fills a missing pose.
Reported radii describe relative joint positions.
They do not measure root registration or guarantee a ground height.
All measurement results credit SkillCorner.

[Three.js Object3D](https://threejs.org/docs/pages/Object3D.html#matrixWorld) distinguishes a local transform from the accumulated world transform.
The [bind landmarks](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/body/rig.ts#L3-L43) put the upper arm origins at the ends of the clavicles.
The hip axes use UpLeg origins.
The [match adapter](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/body/match.ts#L108-L151) consumes recorded boot phase when available and samples the same skinned actor at every detail.
The [animator](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/body/animation.ts#L146-L234) mixes motion, lean, support shift, gaze and contact adjustments.
That is why measurement uses bone positions after the cast update.
The [motor](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/src/small-match/movement.ts#L108-L129) evolves the phase used for support and swinging.
A different period in the picture would not, by itself, justify changing that mechanism.
The [recording notes](https://github.com/tony-ng-vn/Footbal-Manager/blob/fa0d8af952a83b95c6d4e3617247448be6d6aa90/research/mocap/locomotion.md) explain the existing retiming and why a captured run is not a turn library.
The data used in this project was obtained from mocap.cs.cmu.edu.
The database was created with funding from NSF EIA-0196217.
No recording, weights or new motion was fetched.

The original and Joint data are checked against the coordinator's reviewed [episode file](../../candidate/episodes.json), [review](../../candidate/REVIEW.md), [recording layout](../../candidate/scripts/record.ts), [cast path](../../candidate/scripts/view.ts) and [event selector](../../candidate/scripts/cues.ts).
The Node-only kit canvas is unpainted, as in the [rig check](../../candidate/scripts/rig.mjs).
No browser, pixels, GPU, real-person animation or second match implementation are used.
