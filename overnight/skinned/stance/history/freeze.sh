set -eu
python3 "$S/add.py" < "$S/round8.json"
shasum -a 256 "$A/stride.mjs" src/body/animation.ts src/body/boots.ts src/body/controller.ts src/body/rig.ts src/body/movement.ts public/motion/actions.bin "$L/replay.mjs" "$L/mesh.mjs" "$L/audit.mjs" "$A/geometry.mjs" "$A/material.mjs" "$A/sole-bound.mjs" > "$S/freeze.sha256"
head -2 "$S/freeze.sha256"
