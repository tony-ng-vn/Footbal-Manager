#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
source ./env.sh
if ! { test -x .tools/cmake/data/bin/cmake &&
       test -x .tools/usr/bin/sox && test -x "$GAME_CHROMIUM" &&
       test "$(node -p process.version)" = "$(cat node_modules/.game-node)" &&
       sha256sum --status -c node_modules/.game-lock &&
       npm ls --offline --depth=0 >/dev/null; }; then
  exec ./setup.sh
fi
echo 'Game tool cache is current'
