#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
source ./env.sh
if ! { test -x .tools/cmake/data/bin/cmake &&
       test -x .tools/usr/bin/sox && test -x "$GAME_CHROMIUM" &&
       test -f node_modules/.game-node &&
       test "$(node -p process.version)" = "$(cat node_modules/.game-node)" &&
       sha256sum --status -c node_modules/.game-lock &&
       npm ls --offline --depth=0 >/dev/null; }; then
  exec ./setup.sh
fi
cd ..
if ! { test -f node_modules/.viewer-lock &&
       sha256sum --status -c node_modules/.viewer-lock &&
       npm ls --offline --depth=0 >/dev/null; }; then
  npm ci --prefer-offline --no-audit --no-fund
  sha256sum package.json package-lock.json >node_modules/.viewer-lock
fi
./research/setup.sh --all
echo 'Game, viewer and research dependencies are current'
