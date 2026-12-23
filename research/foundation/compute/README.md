# Where a second language could pay for itself

Keep the TypeScript match worker and Three.js.
On this Apple M4 Pro, the first place to experiment is perception.
A language change by itself cannot reconcile a simulated point boot with two anatomical feet.
The [language review](../blood.md) separates Blood's documented features from the actual measurements below.

## Production measurements before porting

Node 26.15.0 generated 300 s of seed 83167 at 20 Hz in 1543 ms after a 10 s warmup (6001 frames, 561 events, about 194 simulated seconds per wall second).
Resident memory rose from 77 to 163 MB and used heap from 11.8 to 42.4 MB.
These are snapshots, not a leak test.
272 GC observations totalled 34.5 ms with a maximum of 0.38 ms.
Separate sampling over 180 s attributed 1158 of 1551 samples to perception and decisions, 127 to the motor, 28 to player collisions, 30 to ball integration and contacts, 19 to ankles, 35 to GC and 154 elsewhere.
These are approximate stack classifications at 500 us intervals.
Another 90 s allocation sample including collected objects attributed about 715 MB to the sight closure, 454 MB to intercept and 254 MB to the engine closure.
These totals describe churn, not live memory.
One worker refreshed 4400 existing simulation-engine pilot trials in 0.474 s with peak 117 MiB.
Those short kick trials cannot price a million full learning episodes.

Full-detail 22-player evaluation on seed 83167 took about 1 ms p95 per 20 Hz snapshot including diagnostic calculations.
See the [movement study](../README.md) for real GPU frame times.
The separate motion trial scanned 1512 candidates on 354 searches during 2124 single-player pose updates.
Across four consecutive Node passes, total controller time fell from 49.2 to 40.1 ms and search time from 17.7 to 8.2 ms.
Search p95 ranged from 0.039 to 0.150 ms with a cold maximum of 0.865 ms.
This includes no draw calls, and the trial database is small.
Production currently has no such search cost.

## Equivalent kernels

The first 2200 observer calls from seed 83167 yield 46200 runner decisions.
Each row holds the facing vector, peripheral cutoff, then 21 relative x, y and distance values in separate columns.
All versions use double precision, the same comparison order, the same 24 cm occlusion threshold and one 21-bit output mask.
All matched the unmodified observer masks.
The isolated test excludes input construction, including Math.hypot, and excludes allocation and compilation.
For each variant discard three batches, then take the lower median and nearest-rank p95 of 20 batches of 20 calls.
Times are ms per 2200 rows, median / p95.
The Wasm columns include copying prepacked input and output in 100 groups of 22.

| Language | Native library | Node | T3 browser |
| --- | ---: | ---: | ---: |
| Typed TypeScript | - | 1.228 / 1.321 | 1.975 / 2.025 |
| Blood | 0.388 / 0.458 | 0.715 / 0.745 | 0.735 / 0.755 |
| C++ | 0.398 / 0.425 | 0.731 / 0.758 | 0.765 / 0.805 |
| Rust | 0.428 / 0.458 | 0.757 / 0.817 | 0.730 / 0.740 |

For Blood in the browser, resident input plus readback took 0.710 ms, a single full copy in and out 0.730 ms, and tick-sized copies 0.735 ms.
Small differences between compilers are within the observed noise.
Native timings use a C++ caller with no Node bridge.
Only a bare C-compatible slice function was tested in Blood.
The experiment uses a hand-packed layout in all languages, not automatic SoA derivation, a verified controller or a test of allocator superiority.

## Does it survive the match loop?

[match.mjs](match.mjs) substitutes only runner visibility in memory, packing each observer from objects at decision time.
The original sensor still owns ball visibility, memory and beliefs.
A second intervention directly builds a projected observation instead of spreading two intermediate objects.
All four modes gave identical SHA-256 digests of serialized match samples for the first 60 s on each seed.
Time separate 90 s runs without hashing, eight per variant with rotated starting order.
Median wall milliseconds below include the common experimental switches and exclude module loading.

| Seed | Reference | Blood Wasm | Single object TS | Combined |
| --- | ---: | ---: | ---: | ---: |
| 83167 | 429 | 405 | 415 | 383 |
| 940731 | 464 | 428.5 | 434 | 408 |

The additional saving over lighter TypeScript alone is around 6 to 8 percent for this workload.
A preliminary fixed-order run also favored the combined change, by a smaller margin on one seed.
These are short single-machine results.
No native full simulation, integrated browser worker parity, long match drift or multi-worker scaling result is implied.
Keep the object allocation experiment isolated until the projected fields can share a single implementation with projectRun and track schema changes are tested.

## Scale decision

Schedule independent matches across workers and store only restartable state and required observations between runs.
Thousands of persistent players need not share one global pairwise collision or vision pass.
Measure throughput per core, RSS per active match, retained replay size, training batch latency and cost of serialization before adding more workers.
For a larger motion library, test typed feature columns, cached indexing and staggered queries against exact search first.
Keep actor state and private observations separate even when batching.

My proposed adoption gate is a sustained 20 percent end-to-end reduction over tuned TypeScript on several unseen full fixtures or real training workloads, or eliminating measured missed deadlines with acceptable memory.
Require deterministic recovery, identical events across Node and browser, inspectable traces and a supported release build.
If a kernel earns this, retain buffers in a worker, transfer coarse input and output batches, and use the same tested source for native offline builds and Wasm.
Rust would be my first packaging trial for typed ownership and established tooling.
C++ is useful if reusing an existing native solver, with additional manual safety obligations.
Blood has competitive arithmetic here, but its pre-alpha tooling adds a concrete release risk.
Keep a TypeScript reference for debugging and parity.

## Reproduce from repository root on Apple Silicon

Use Node 26, Apple command line tools, Rust 1.85.0 with its bundled wasm-ld and the [Blood 0.0.19 macOS arm64 release](https://github.com/anomalyco/blood/releases/tag/v0.0.19).
Extract Blood under artifacts/foundation/toolchain with the executable directly inside that directory.
The release archive SHA-256 was 7cbb55dae59d7224e2d1fb1c6a204a4d360105c258f7a8a0e463637ced922128.
Extract [Rust wasm std](https://static.rust-lang.org/dist/2025-02-20/rust-std-1.85.0-wasm32-unknown-unknown.tar.xz) under artifacts/foundation/probe preserving its top directory.
Its SHA-256 was aff693dd50ffd905c2f381c7bc5ac7e71249ca8fe4ad9961be89ff9d4aaf1fd5.
Blood native release worked, but Wasm ThinLTO failed with incompatible LLVM bitcode between Apple LLVM 21 and wasm-ld 19.
Use the development profile at optimization level 3 as in build.sh.
The reported Wasm comparison includes this asymmetry.

```sh
mkdir -p artifacts/foundation/probe
src=research/foundation/compute
node "$src/profile.mjs"
node simulation-engine/run.ts --pilot --refresh --workers 1
node "$src/fixture.mjs"
bash "$src/build.sh"
(cd artifacts/foundation/probe && for lib in libeyes.dylib cpp.dylib rust.dylib; do ./bench "./$lib"; done)
node "$src/node.mjs"
node "$src/match.mjs"
node "$src/search.mjs" ../Footbal-Manager
```

The last command requires the separate local motion trial and its ignored converted clips and IK module.
For browser measurements serve the repo with Vite and open /research/foundation/compute/index.html.
The result arrays contain median and p95 in ms.
