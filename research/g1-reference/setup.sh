#!/bin/bash
set -eu
root=$PWD/research/g1-reference
mkdir -p artifacts/g1-reference
cd artifacts/g1-reference
export UV_CACHE_DIR=$PWD/cache
test -x env/bin/python || uv venv --python 3.12 env
uv pip install --python env/bin/python mujoco==3.3.7 numpy==2.2.6 onnxruntime==1.23.2
base=https://raw.githubusercontent.com/google-deepmind/mujoco_playground/ed49b250021e827ef1bb296e66df6b1e80b2794f/rss2025/mujoco_playground
fetch() {
  if ! test -s "$1"; then
    curl -fsSL --retry 2 "$2/$1" -o "$1.part"
    mv "$1.part" "$1"
  fi
}
for file in scene_mjx_feetonly_flat_terrain.xml sensor.xml g1_mjx_feetonly.xml; do
  fetch "$file" "$base/_src/locomotion/g1/xmls"
done
fetch g1_policy.onnx "$base/experimental/sim2sim/onnx"
for mesh in $(grep -oE '[[:alnum:]_]+\.STL' g1_mjx_feetonly.xml | sort -u); do
  fetch "$mesh" https://raw.githubusercontent.com/google-deepmind/mujoco_menagerie/1b86ece576591213e2b666ebf59508454200ca97/unitree_g1/assets
done
shasum -a 256 -c "$root/assets.sha256"
