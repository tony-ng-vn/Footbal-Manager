#!/bin/bash
set -eu
deps=$REPO/node_modules
if [ ! -e node_modules ] && [ ! -L node_modules ]; then
  test -x "$deps/.bin/tsc"
  ln -s "$deps" node_modules
  trap 'if [ "$(readlink node_modules)" = "$deps" ]; then unlink node_modules; fi' EXIT
fi
node --single-threaded node_modules/typescript/bin/tsc --noEmit --pretty false
