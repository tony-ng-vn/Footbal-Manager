#!/bin/bash
set -euo pipefail
test "$(git rev-parse HEAD)" = fa0d8af952a83b95c6d4e3617247448be6d6aa90
git diff --exit-code -- src public
git diff --cached --exit-code -- src public
node --version
cd "$R"
printf '%s\n' '357bec288d28b65dfb182bb9627c88d5f65ba22cf145baa1908faffcddc92750  encounter/encounter.patch' '8ce4acdaf299a63756a0d301a3489ba6ad5d542e56b3a3f3988a75ff3f38c8cf  skinned/skinned-increment.patch' '74b32fff02e2b3fde226c852fcf8742f5da9a67343d8fcbfb0a9dc02f812c67f  encounter/replay/held-out.jsonl.gz' 'aba172b07adea2cd167f89ea1cbda52666edba063b7e8cbdfdd2c2fde0d1bff0  encounter/replay/clips.jsonl.gz' | shasum -a 256 -c -
shasum -a 256 encounter/replay/{residual-9868816.jsonl.gz,held-out-poses.json,reference.json} encounter/deadline.json
cmp encounter/deadline.json encounter/deadline-verified.json
cd - >/dev/null
shasum -a 256 public/motion/actions.bin
for mode in check apply; do
  args=()
  if [ "$mode" = check ]; then args=(--check); fi
  git apply --whitespace=error-all "${args[@]}" --include=research/phase1/encounter/seek.mjs "$E/encounter.patch"
  git apply --whitespace=error-all "${args[@]}" --include=research/phase1/skinned/mesh.mjs --include=research/phase1/skinned/hardware.mjs "$R/skinned/skinned-increment.patch"
done
git status --short --untracked-files=normal
