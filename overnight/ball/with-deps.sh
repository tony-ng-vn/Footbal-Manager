#!/bin/sh
set -eu
deps=$(cd "$(git rev-parse --git-common-dir)/../node_modules" && pwd -P)
if test ! -e node_modules && test ! -L node_modules; then
  ln -s "$deps" node_modules
  cleanup_owned_link() {
    if test -L node_modules && test "$(readlink node_modules)" = "$deps"; then unlink node_modules; fi
  }
  trap cleanup_owned_link EXIT
fi
"$@"
