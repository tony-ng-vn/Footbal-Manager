#!/usr/bin/env bash
# Source from a reproduction script or run directly to emit replay data.
# Research code always comes from this checkout. Only the simulator is versioned.
if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  set -eo pipefail
  source cloud/env.sh
  lab=research/receiver-scanning
fi
study_engine=252d4c485b63cfd099ab0a80bffb1fb74bfeaf61
contact_engine=3b386eefb6eeef0dd50c6bfece8eef5c057b8e79
turf_engine=a3c46b2baef40db2ee0b0a96daccbeef7685ec97
mkdir -p artifacts
fixture=$(mktemp -d artifacts/receiver-physics.XXXXXXXX)
trap 'rm -rf -- "$fixture"' EXIT

prepare_receiver_engine() {
  local revision="$1" root="$fixture/$1"
  if ! git cat-file -e "$revision^{tree}" 2>/dev/null; then
    echo "The simulator revision is missing. Fetch it with git fetch origin $revision" >&2
    exit 1
  fi
  mkdir -p "$root/research"
  git archive "$revision" -- package.json src simulation-engine | tar -xf - -C "$root"
  cp -R "$lab" "$root/research/"
  trial="$root/$lab"
  echo "Replaying with simulator $revision" >&2
}
# A later study can select its own engine without requiring the first one.
if [[ "${BASH_SOURCE[0]}" != "$0" && "${1:-}" == --library ]]; then return 0; fi
if [[ "${BASH_SOURCE[0]}" == "$0" && "${1:-}" == touch ]]; then
  prepare_receiver_engine "$turf_engine"
else
  prepare_receiver_engine "$study_engine"
fi

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  case "$1" in
    records) node "$trial/frames.ts" ;;
    anticipation) node "$trial/anticipation/frames.ts" ;;
    touch) node "$trial/anticipation/touch-frames.ts" ;;
    *) echo 'Expected records, anticipation or touch.' >&2; exit 2 ;;
  esac
fi
