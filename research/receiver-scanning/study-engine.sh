# Source from a reproduction script at the repository root. The research
# code always comes from this checkout, only its simulator is versioned.
study_engine=252d4c485b63cfd099ab0a80bffb1fb74bfeaf61
contact_engine=3b386eefb6eeef0dd50c6bfece8eef5c057b8e79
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
  echo "Replaying with simulator $revision"
}
prepare_receiver_engine "$study_engine"
