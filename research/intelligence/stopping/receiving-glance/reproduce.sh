#!/usr/bin/env bash
# Only the archived decision functions are exposed to the measurement code.
set -eo pipefail
trace=
mode=
usage() {
  echo "Usage: bash $0 [--options|--choices|--scores|--windows|--execution|--delay|--sightings PATH/TO/openings.jsonl | --omissions|--matched|--components PATH/TO/SIGHTING_RUN]" >&2
  exit 2
}
if (( $# )); then
  [[ $# == 2 ]] || usage
  mode=$1
  if [[ $mode == --omissions || $mode == --matched || $mode == --components ]]; then
    [[ -f "$2/approaches.json" && -f "$2/sightings.json" ]] || usage
  else
    [[ -f "$2" ]] || usage
  fi
  # The observation stages verify their predecessors. The delay experiment
  # branches from the original trace and checks both execution controls.
  case $mode in
    --options)   stage=1 diagnostic=87b95e0dd84beaa79ef53ba926f3184ca113627f ;;
    --choices)   stage=2 diagnostic=70e1e9054c5e6c02d41354fdcb7b538c5452b63f ;;
    --scores)    stage=3 diagnostic=01448a57e7ed118082b22ce4f6356c5481dd98f4 ;;
    --windows)   stage=4 diagnostic=cafb7a6585d7ea3835c089cff0c479368ecab61b ;;
    --execution) stage=5 diagnostic=f537ad3964c8c763c61fce10dc5d1fd4c433aeed ;;
    --delay)     stage=6 diagnostic=58451084340781123cac419b0df722c91e9e160d ;;
    --sightings) stage=7 diagnostic=354fb7e7f4205306570eebff582a5baf90e8ecd5 ;;
    --omissions) stage=8 diagnostic=ea5eb203b627e33fe6c20a548bc87abe5b7f1e3d ;;
    --matched)   stage=9 diagnostic=0c17a88b4db762171cec7b6db0f94a4737957396 ;;
    --components) stage=10 diagnostic=af93ff29145cd39e5f5d144fda29bb1e368e663d ;;
    *) usage ;;
  esac
  trace=$2
  [[ $trace = /* ]] || trace=$PWD/$trace
fi
cd "$(dirname "${BASH_SOURCE[0]}")/../../../.."
source cloud/env.sh
set -u
lab=research/intelligence/stopping/receiving-glance
old=356cf8e22269e303346fb2deef01e34242e87a97
new=4d0273017e74dd2d06c6bae9e62080e8775479d8
support=4eeb573832402a9cfa46106d6fe82f7f53062977
study=70f3876d6cf20002060c072a222454b85be76731
refs=("$old" "$new" "$support" "$study")
if [[ -n $trace ]]; then refs+=("$diagnostic"); fi
for ref in "${refs[@]}"; do
  if ! git cat-file -e "$ref^{commit}" 2>/dev/null; then
    echo "Missing study revision $ref. See $lab/README.md for the read-only fetch." >&2
    exit 1
  fi
done
test "$(git rev-parse "$new^")" = "$old"
mkdir -p artifacts
out=$(mktemp -d artifacts/receiving-glance.XXXXXXXX)
if [[ $mode == --components ]]; then
  echo "Saving the fixed choice comparison to $out"
elif [[ $mode == --matched ]]; then
  echo "Saving the matched sighting comparison to $out"
elif [[ $mode == --omissions ]]; then
  echo "Saving the opponent removal study to $out"
elif [[ $mode == --sightings ]]; then
  echo "Saving the opponent sighting comparison to $out"
elif [[ $mode == --delay ]]; then
  echo "Saving the delayed glance comparison to $out"
elif [[ -n $trace ]]; then
  echo "Saving the option comparison to $out"
else
  echo "Saving the pilot to $out"
fi
mkdir "$out/source" "$out/glance"
git archive "$old" -- src package.json research/small-match/evaluation | tar -xf - -C "$out/source"
git archive "$new" -- src package.json | tar -xf - -C "$out/glance"
git archive "$support" -- research/intelligence/stopping/release-time/{fixtures,timing}.ts | tar -xf - -C "$out/source"
player=$out/source/src/small-match/player.ts
decisions=$out/glance/src/eleven/decisions.ts
options=$out/source/src/small-match/option-probe.ts
shoulder=$out/glance/src/eleven/shoulder-probe.ts
expose() {
  cat "$1"
  printf '\nexport { %s }\n' "$2"
}
check_sources() {
  test "$(git hash-object "$player")" = "$(git rev-parse "$old:src/small-match/player.ts")"
  test "$(git hash-object "$decisions")" = "$(git rev-parse "$new:src/eleven/decisions.ts")"
  expose "$player" chooseKick | cmp - "$options"
  expose "$decisions" checkShoulder | cmp - "$shoulder"
}
test ! -e "$options"
test ! -e "$shoulder"
expose "$player" chooseKick > "$options"
expose "$decisions" checkShoulder > "$shoulder"
check_sources
git archive "$study" -- "$lab" | tar -xf - -C "$out/source"
nice -n 10 node --single-threaded --test --test-concurrency=1 "$out/source/$lab"/*.test.ts
nice -n 10 node --single-threaded "$out/source/$lab/probes.ts"
if [[ -n $trace ]]; then
  report=("$out" --trace "$trace")
  git archive "$diagnostic" -- "$lab/options" | tar -xf - -C "$out/source"
  if (( stage >= 2 )); then
    report+=(--choices)
    git archive "$diagnostic" -- "$lab/choice" | tar -xf - -C "$out/source"
    factory=$out/source/src/eleven/decisions.ts
    observer=$out/source/src/eleven/choice-probe.ts
    test ! -e "$observer"
    test "$(git hash-object "$factory")" = "$(git rev-parse "$old:src/eleven/decisions.ts")"
    # Run a separate observer for each receiver on the original inputs.
    # The ordinary controllers and match never import this sibling.
    observe_choices() {
      sed "s|^import { makeBrain } from '[.][.]/small-match/player[.]ts'$|import { makeBrain } from '../../$lab/choice/rank.ts'|" "$1"
    }
    observe_choices "$factory" > "$observer"
    test "$(grep -Fxc "import { makeBrain } from '../../$lab/choice/rank.ts'" "$observer")" = 1
    nice -n 10 node --single-threaded --test --test-concurrency=1 "$out/source/$lab/choice"/*.test.ts
  fi
  if (( stage >= 3 )); then
    report+=("$mode")
    git archive "$diagnostic" -- "$lab/values" | tar -xf - -C "$out/source"
    meter=$out/source/src/small-match/value-probe.ts
    test ! -e "$meter"
    record_values() { awk -f "$out/source/$lab/values/record.awk" "$options"; }
    record_values > "$meter"
    nice -n 10 node --single-threaded --test --test-concurrency=1 "$out/source/$lab/values"/*.test.ts
  fi
  if (( stage >= 4 )); then
    git archive "$diagnostic" -- "$lab/windows" | tar -xf - -C "$out/source"
    nice -n 10 node --single-threaded --test --test-concurrency=1 "$out/source/$lab/windows"/*.test.ts
  fi
  if (( stage >= 5 )); then
    git archive "$diagnostic" -- "$lab/execution" | tar -xf - -C "$out/source"
    git archive "$diagnostic" -- "$lab/choice/rank.ts" "$lab/options/tracks.ts" | tar -xf - -C "$out/glance"
    alt_player=$out/glance/src/small-match/player.ts
    alt_options=$out/glance/src/small-match/option-probe.ts
    alt_observer=$out/glance/src/eleven/choice-probe.ts
    test ! -e "$alt_observer"
    test ! -e "$alt_options"
    test "$(git hash-object "$alt_player")" = "$(git rev-parse "$new:src/small-match/player.ts")"
    observe_choices "$decisions" > "$alt_observer"
    test "$(grep -Fxc "import { makeBrain } from '../../$lab/choice/rank.ts'" "$alt_observer")" = 1
    expose "$alt_player" chooseKick > "$alt_options"
    nice -n 10 node --single-threaded --test --test-concurrency=1 "$out/source/$lab/execution"/*.test.ts
  fi
  nice -n 10 node --single-threaded --test --test-concurrency=1 "$out/source/$lab/options"/*.test.ts
  if (( stage >= 6 )); then
    git archive "$diagnostic" -- "$lab/match.ts" "$lab/delay" | tar -xf - -C "$out/source"
    study_dir=$out/source/$lab/delay
    restrict() { awk -f "$study_dir/restrict.awk" "$1"; }
    for path in "$decisions" "$alt_observer"; do
      timed=${path%/*}/timed-${path##*/}
      test ! -e "$timed"
      restrict "$path" > "$timed"
    done
    nice -n 10 node --single-threaded --test --test-concurrency=1 "$study_dir"/*.test.ts
    if [[ $mode == --omissions || $mode == --matched || $mode == --components ]]; then
      git archive "$diagnostic" -- "$lab/sightings" "$lab/omissions" | tar -xf - -C "$out/source"
      study_dir=$out/source/$lab/omissions
      filter_memory() { awk -f "$study_dir/memory.awk" "$1"; }
      for path in "$decisions" "$alt_observer"; do
        sibling=${path%/*}/filtered-${path##*/}
        test ! -e "$sibling"
        filter_memory "$path" > "$sibling"
      done
      nice -n 10 node --single-threaded --test --test-concurrency=1 "$out/source/$lab/sightings"/*.test.ts "$study_dir"/*.test.ts
      kind=${mode#--}
      if [[ $kind == matched || $kind == components ]]; then
        git archive "$diagnostic" -- "$lab/matched" | tar -xf - -C "$out/source"
        nice -n 10 node --single-threaded --test --test-concurrency=1 "$out/source/$lab/matched"/*.test.ts
      fi
      if [[ $kind == components ]]; then
        git archive "$diagnostic" -- "$lab/components" | tar -xf - -C "$out/source"
        alt_meter=$out/glance/src/small-match/value-probe.ts
        test ! -e "$alt_meter"
        record_glance() { awk -f "$out/source/$lab/values/record.awk" "$alt_options"; }
        record_glance > "$alt_meter"
        nice -n 10 node --single-threaded --test --test-concurrency=1 "$out/source/$lab/components"/*.test.ts
      fi
      nice -n 10 node --single-threaded "$out/source/$lab/$kind/check.ts" "$trace" "$out"
      check_sources
      observe_choices "$decisions" | cmp - "$alt_observer"
      expose "$alt_player" chooseKick | cmp - "$alt_options"
      if [[ $kind == components ]]; then record_glance | cmp - "$alt_meter"; fi
      for path in "$decisions" "$alt_observer"; do
        filter_memory "$path" | cmp - "${path%/*}/filtered-${path##*/}"
      done
      nice -n 10 node --single-threaded -e "process.stdout.write(JSON.stringify(require('./$out/$kind.json')) + '\n')" | cmp - "$lab/$kind/results.json"
      nice -n 10 python3.12 -B -S "$lab/$kind/report.py" "$out"
      details=removals
      if [[ $kind == matched ]]; then details=pairs; fi
      if [[ $kind == components ]]; then details=alternatives; fi
      echo "Open $out/report.html or inspect $out/$kind.json and $out/$details.json"
      exit 0
    fi
    # Sightings extend the same verified replay. Do not run both studies.
    if [[ $mode == --sightings ]]; then
      git archive "$diagnostic" -- "$lab/sightings" | tar -xf - -C "$out/source"
      check_dir=$out/source/$lab/sightings
      nice -n 10 node --single-threaded --test --test-concurrency=1 "$check_dir"/*.test.ts
    else
      check_dir=$study_dir
    fi
    nice -n 10 node --single-threaded "$check_dir/check.ts" "$trace" "$out"
    check_sources
    observe_choices "$decisions" | cmp - "$alt_observer"
    expose "$alt_player" chooseKick | cmp - "$alt_options"
    for path in "$decisions" "$alt_observer"; do
      restrict "$path" | cmp - "${path%/*}/timed-${path##*/}"
    done
    nice -n 10 node --single-threaded -p "JSON.stringify(require('./$out/delay.json'))" | cmp - "$lab/delay/results.json"
    if [[ $mode == --sightings ]]; then
      nice -n 10 node --single-threaded -p "JSON.stringify(require('./$out/identities.json'))" | cmp - "$lab/sightings/results.json"
      echo "Read $out/identities.json and inspect each player's observations in $out/sightings.json"
    fi
    nice -n 10 python3.12 -B -S "$lab/explorer.py" "$out" --trace "$trace" "$mode"
    echo "Open $out/report.html or inspect $out/delay.json and $out/approaches.json"
    exit 0
  fi
  nice -n 10 node --single-threaded "$out/source/$lab/options/recount.ts" "$trace" "$out"
  check_sources
  nice -n 10 node --single-threaded -p "JSON.stringify(require('./$out/options.json'))" | cmp - "$lab/options/results.json"
  if (( stage >= 2 )); then
    observe_choices "$factory" | cmp - "$observer"
    nice -n 10 node --single-threaded -p "JSON.stringify(require('./$out/decisions.json'))" | cmp - "$lab/choice/results.json"
    echo "Read $out/decisions.json and inspect each decision in $out/choices.json"
  fi
  if (( stage >= 3 )); then
    record_values | cmp - "$meter"
    nice -n 10 node --single-threaded -p "JSON.stringify(require('./$out/scores.json'))" | cmp - "$lab/values/results.json"
    echo "Read $out/scores.json and inspect each option in $out/bids.json"
  fi
  if (( stage >= 4 )); then
    nice -n 10 node --single-threaded -p "JSON.stringify(require('./$out/timing.json'))" | cmp - "$lab/windows/results.json"
    echo "Read $out/timing.json and inspect all observation times in $out/windows.json"
  fi
  if (( stage >= 5 )); then
    nice -n 10 node --single-threaded "$out/source/$lab/execution/check.ts" "$trace" "$out"
    check_sources
    observe_choices "$factory" | cmp - "$observer"
    observe_choices "$decisions" | cmp - "$alt_observer"
    expose "$alt_player" chooseKick | cmp - "$alt_options"
    nice -n 10 node --single-threaded -p "JSON.stringify(require('./$out/contact.json'))" | cmp - "$lab/execution/results.json"
    echo "Read $out/contact.json and inspect the original decisions in $out/execution.json"
  fi
  nice -n 10 python3.12 -B -S "$lab/explorer.py" "${report[@]}"
  echo "Open $out/report.html or inspect $out/options.json and $out/pairs.json"
  exit 0
fi
(
  cd "$out"
  nice -n 10 node --single-threaded "source/$lab/pilot.ts"
)
check_sources
nice -n 10 node --single-threaded -p "JSON.stringify(require('./$out/summary.json'))" | cmp - "$lab/results/pilot.json"
nice -n 10 python3.12 -B -S "$lab/explorer.py" "$out"
echo "Read $out/summary.json or open $out/report.html"
