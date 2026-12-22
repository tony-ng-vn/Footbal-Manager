# Collision references and decisions

[The earlier audit](../encounter/skin-validation-plan.md) uses endpoints and a conservative enclosing sphere for an opponent.
[The fixed-face calculation](../receipts/shoe-anchor.md) shows why changing one common radius is inadequate at selected poses.
Neither tests the earliest encounter on the incoming pass.
[The saved stance witnesses](../skinned/stance/REPLAY.md) distinguish a material surface from the fitted marker and the supporting plane.
[The other contact study](../contact/HANDOFF.md) tests later responses and pitch work.
Its [ledger](../contact/results/shoe.csv) is a cross-check on first approach, never a substitute for the incident ball or a new law here.

[MuJoCo's collision documentation](https://mujoco.readthedocs.io/en/3.3.0/computation/index.html#collision-detection) describes the convex hull used for ordinary mesh collisions.
One rigid hull could bridge the waist, remove details or miss toe flexion.
Retain the two source joint influences and test the actual connectivity.
[Three's skinned mesh](https://threejs.org/docs/pages/SkinnedMesh.html) and [triangle primitives](https://threejs.org/docs/pages/Triangle.html) already provide independent posing, closest points and material coordinates.
Use these only in the offline reference.
The project already has a mesh simplifier and fitted motion, so no external package is needed.

[Wang et al., 2021](https://continuous-collision-detection.github.io/tight_inclusion/CCD-benchmark-paper-350ppi.pdf) and [Tight Inclusion](https://github.com/Continuous-Collision-Detection/Tight-Inclusion) motivate an explicit resolution limit, minimum separation and an unresolved state for a possible crossing without an inward witness.
A conservative overlap alone cannot establish a touch.
[Li et al., C-IPC](https://ipc-sim.github.io/C-IPC/) and [the open implementation](https://github.com/ipc-sim/ipc-toolkit/blob/main/src/ipc/ccd/additive_ccd.cpp) motivate advancing a candidate by a separation bound for deforming triangles.
These are design references, not external implementations or certified predicates used in this prototype.
All measurements use local sources.
