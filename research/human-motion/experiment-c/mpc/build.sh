#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../../.."
deps="$PWD/artifacts/experiment-c"
mkdir -p "$deps"
fetch_source() {
  local name=$1 repo=$2 rev=$3
  if [[ ! -e "$deps/$name" ]]; then
    git init -q "$deps/$name"
    git -C "$deps/$name" fetch --depth 1 "https://github.com/$repo.git" "$rev"
    git -C "$deps/$name" checkout -q --detach FETCH_HEAD
  fi
  [[ $(git -C "$deps/$name" rev-parse HEAD) == "$rev" ]]
  git -C "$deps/$name" diff --quiet HEAD
}
fetch_source mjpc google-deepmind/mujoco_mpc ff572a21e7c2bf9fda62e1862a758da7e9a8719b
fetch_source absl abseil/abseil-cpp fb3621f4f897824c0dbe0615fa94543df6192f30
mj=$(research/.venv/bin/python -c 'import pathlib,mujoco; print(pathlib.Path(mujoco.__file__).parent)')
cmake -S research/human-motion/experiment-c/mpc -B "$deps/build" \
  -DCMAKE_BUILD_TYPE=Release -DDEPS="$deps" -DMUJOCO="$mj"
cmake --build "$deps/build" -j4 --target step
