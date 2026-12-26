#!/usr/bin/env bash
# Prepare a private copy of the native estimator, leaving gameplay unchanged.
set -eo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../../../.."
source cloud/env.sh
set -u
lab=research/intelligence/stopping/release-time
engine=356cf8e22269e303346fb2deef01e34242e87a97
observer=4eeb573832402a9cfa46106d6fe82f7f53062977
if [[ $# == 1 && $1 == --clearance ]]; then
  observer=ccdc482b2e0a7a8dc4aa560801f54ea8da220e8c
elif [[ $# == 1 && ( $1 == --coverage || $1 == --test ) ]]; then
  observer=21151ff2c5650a4a9c4a79ebe9af4867ed6825e7
elif (( $# != 0 )); then
  echo "Usage: bash $0 [--test | --clearance | --coverage]" >&2
  exit 2
fi
for ref in "$engine" "$observer"; do
  if ! git cat-file -e "$ref^{commit}" 2>/dev/null; then
    echo "Missing study revision $ref. See $lab/README.md for the read-only fetch." >&2
    exit 1
  fi
done
mkdir -p artifacts
out=$(mktemp -d artifacts/release-time.XXXXXXXX)
echo "Saving the pilot to $out"
src=$out/source
mkdir "$src"
git archive "$engine" -- src package.json research/small-match/{release,evaluation} \
  research/intelligence/outlet | tar -xf - -C "$src"
git archive "$observer" -- "$lab" research/intelligence/stopping/last-seen/sight.ts \
  research/intelligence/stopping/motion-window/{observe,window,forecast}.ts | tar -xf - -C "$src"

native=$src/src/small-match/player.ts
probe=$src/src/small-match/release-probe.ts
decisions=$src/src/eleven/decisions.ts
watch=$src/src/eleven/approach-probe.ts
test ! -e "$probe"
test ! -e "$watch"
expose_estimate() {
  cat "$native"
  printf '\nexport { releaseTime }\n'
}
# Only the replay's squad factory sees the memory observer.
observe_approaches() {
  local import="import { makeBrain } from '../small-match/player.ts'"
  test "$(grep -Fxc "$import" "$decisions")" = 1
  sed "s|^import { makeBrain } from '[.][.]/small-match/player[.]ts'$|import { makeBrain } from '../../$lab/choices.ts'|" "$decisions"
}
check_sources() {
  test "$(git hash-object "$native")" = "$(git rev-parse "$engine:src/small-match/player.ts")"
  test "$(git hash-object "$decisions")" = "$(git rev-parse "$engine:src/eleven/decisions.ts")"
  expose_estimate | cmp - "$probe"
  observe_approaches | cmp - "$watch"
  grep -Fqx "import { makeBrain } from '../../$lab/choices.ts'" "$watch"
}
expose_estimate > "$probe"
observe_approaches > "$watch"
check_sources
nice -n 10 node --single-threaded --test --test-concurrency=1 "$src/$lab"/*.test.ts
if (( $# )); then
  nice -n 10 node --single-threaded --test --test-concurrency=1 "$src/$lab/clearance"/*.test.ts
  if [[ $1 == --test ]]; then exit 0; fi
  program=check
  if [[ $1 == --coverage ]]; then program=opponents; fi
  nice -n 10 node --single-threaded "$src/$lab/clearance/$program.ts" "$out"
  check_sources
  nice -n 10 node --single-threaded -e "process.stdout.write(JSON.stringify(require('./$out/clearance.json')) + '\n')" |
    cmp - "$lab/clearance/results.json"
  if [[ $1 == --coverage ]]; then
    nice -n 10 node --single-threaded -e "process.stdout.write(JSON.stringify(require('./$out/coverage.json')) + '\n')" |
      cmp - "$lab/clearance/coverage.json"
    nice -n 10 python3.12 -B -S "$lab/clearance/coverage_view.py" "$out"
    echo "Read $out/coverage.json and $out/opponents.json or open $out/report.html"
    exit 0
  fi
  nice -n 10 python3.12 -B -S "$lab/clearance/report.py" "$out"
  echo "Read $out/clearance.json and $out/lanes.json or open $out/report.html"
  exit 0
fi
(
  cd "$out"
  nice -n 10 node --single-threaded "source/$lab/pilot.ts"
)
check_sources
nice -n 10 node --single-threaded -p "JSON.stringify(require('./$out/summary.json'))" | cmp - "$lab/results/pilot.json"
nice -n 10 python3.12 -B -S "$lab/release_view.py" "$out"
echo "Read $out/summary.json or open $out/report.html"
