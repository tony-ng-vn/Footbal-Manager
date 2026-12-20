#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if (( $# == 0 )); then
  timeout -k 2 90 bash smoke.sh --research
  exec timeout -k 2 30 bash smoke.sh --run
fi
usage='Usage: ./cloud/smoke.sh [--research | --run | --help]
By default, run CPU research checks and then graphics checks.
  --research  Check CPU research only.
  --run       Check graphics only.'
if [[ $# == 1 && $1 == --help ]]; then
  echo "$usage"
  exit 0
elif [[ $# != 1 || ( $1 != --research && $1 != --run ) ]]; then
  echo "$usage" >&2
  exit 2
fi
source ./env.sh
if [[ $1 == --research ]]; then
  node --input-type=module -e '
    import { physicsFingerprint } from "../simulation-engine/batch.ts"
    console.log("Node", process.version, "simulation physics", physicsFingerprint())
  ' || {
    code=$?
    echo 'Cannot load the simulation runner. Check that Node 24 or newer has TypeScript enabled.' >&2
    exit "$code"
  }
  ../research/.venv/bin/python -I -c 'import mujoco; print("MuJoCo", mujoco.__version__)'
  OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 ../research/intelligence/.venv/bin/python -I - <<'PYTHON'
import numpy as np
import torch
from sklearn.ensemble import HistGradientBoostingRegressor

x = torch.from_numpy(np.array([2.0], dtype=np.float32)).requires_grad_()
x.square().sum().backward()
assert x.grad.item() == 4.0 and torch.version.cuda is None
print("CPU PyTorch", torch.__version__, "and NumPy", np.__version__)
PYTHON
  exit 0
fi
mkdir -p artifacts "$BLENDER_USER_RESOURCES"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cat >"$work/CMakeLists.txt" <<'BUILD'
cmake_minimum_required(VERSION 3.16)
project(sim LANGUAGES CXX)
add_executable(sim sim.cpp)
BUILD
echo 'int main(){int ticks=0; for(int i=0;i<90;i++) ticks+=60; return ticks!=5400;}' >"$work/sim.cpp"
cmake -S "$work" -B "$work/build"
cmake --build "$work/build"
"$work/build/sim"
cat >"$work/export.py" <<'PY'
import bpy, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2)
result = bpy.ops.export_scene.gltf(filepath=sys.argv[-1], export_format='GLB')
assert 'FINISHED' in result
PY
blender -b --factory-startup -t 4 --python-exit-code 1 -P "$work/export.py" -- "$work/ball.glb"
gltf-transform inspect "$work/ball.glb" >"$work/model.txt"
grep -q Icosphere "$work/model.txt"
cp "$work"/{ball.glb,model.txt} artifacts/
gltf-transform draco "$work/ball.glb" "$work/compressed.glb"
gltf-transform inspect "$work/compressed.glb" >"$work/compressed.txt"
grep -q KHR_draco_mesh_compression "$work/compressed.txt"
if command -v godot >/dev/null; then
  echo "config_version=5" >"$work/project.godot"
  printf "extends SceneTree\nfunc _init():\n    print(42)\n    quit()\n" >"$work/check.gd"
  XDG_DATA_HOME="$work/data" XDG_CONFIG_HOME="$work/config" godot --headless --path "$work" --script check.gd >"$work/godot.log"
  grep -qx 42 "$work/godot.log"
fi
sox -n "$work/tone.wav" synth 0.2 sine 440
ffmpeg -v error -i "$work/tone.wav" "$work/tone.ogg"
test -s "$work/tone.ogg"
echo '<script type="module" src="./main.js"></script>' >"$work/index.html"
echo 'document.body.textContent = "kickoff"' >"$work/main.js"
vite build "$work"
node render.mjs
magick artifacts/WebGL2-50.png artifacts/WebGPU-50.png +append artifacts/comparison.png
python3 - <<'PY'
from PIL import Image
import numpy as np
frame = np.array(Image.open("artifacts/comparison.png").convert("RGB"))
assert frame.shape == (100,400,3) and frame.std() > 20
PY
echo 'PASS — see cloud/artifacts'
