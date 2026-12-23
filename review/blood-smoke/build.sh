#!/bin/bash
set -eu
export PATH="$(rustc --print sysroot)/lib/rustlib/aarch64-apple-darwin/bin/gcc-ld:$PATH"
cd motor
blood=${BLOOD:-../../../football-foundations/artifacts/foundation/toolchain/blood}
"$blood" check
"$blood" build stride --dev --opt 3 --emit cdylib --target wasm32-unknown-unknown -o ../public/stride.wasm
