#!/bin/bash
set -eu
date -u
git rev-parse HEAD
git status --short --branch
git worktree list | grep -E 'persistent|sustained|pressure|pinch' || :
node --version
echo "Seed reservations"
registry=$(git rev-parse --git-common-dir)/football-research/holdouts.json
rg -j1 -n --max-columns 200 --max-filesize 1M -g '*.md' -g '*.json' -g '*.ts' -g '*.mjs' -g '*.py' '(^|[^0-9])9_?873_?[0-9]{3}([^0-9]|$)' research tests src docs "$registry" "$P"/*.md "$P"/*/HANDOFF.md "$P"/*/feedback.json || :
head -c 2200 "$registry"
echo
shasum -a 256 "$C"/{compression,compression-only,caller-only}.patch "$C"/caller/pressure-both.json "$R"/pinch-ideal.{json,py}
git apply --check --whitespace=error-all "$C/compression.patch"
python3 -B "$R/pinch-ideal.py"
