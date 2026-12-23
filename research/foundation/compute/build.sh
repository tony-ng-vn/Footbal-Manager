#!/bin/bash
set -eu
src="$PWD/research/foundation/compute"
cd artifacts/foundation/probe
cp "$src"/blood/*.blood .
export PATH="$(rustc --print sysroot)/lib/rustlib/aarch64-apple-darwin/bin/gcc-ld:$PATH"
blood=../toolchain/blood
"$blood" check
"$blood" test
"$blood" build eyes --release --emit cdylib -o libeyes.dylib
"$blood" build eyes --dev --opt 3 --emit cdylib --target wasm32-unknown-unknown -o blood.wasm
clang++ -std=c++17 -O3 -ffp-contract=off -dynamiclib "$src/eyes.cpp" -o cpp.dylib
clang++ -std=c++17 -O3 -ffp-contract=off --target=wasm32-unknown-unknown -c "$src/eyes.cpp" -o eyes.o
wasm-ld --no-entry --export=visibility --export-memory eyes.o -o cpp.wasm
rustc --crate-type cdylib -C opt-level=3 "$src/eyes.rs" -o rust.dylib
rustc --crate-type cdylib -C opt-level=3 --target wasm32-unknown-unknown --sysroot "$PWD/rust-std-1.85.0-wasm32-unknown-unknown/rust-std-wasm32-unknown-unknown" "$src/eyes.rs" -o rust.wasm
clang++ -std=c++17 -O3 "$src/driver.cpp" -o bench
