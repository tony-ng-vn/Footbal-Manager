# Blood as a movement kernel candidate

The [project site](https://blood-lang.org/) shows language features and benchmarks for other workloads.
This review uses [anomalyco/blood at b834134](https://github.com/anomalyco/blood/tree/b834134105379987514955195bc19143b2fcd19a) on 2026-12-22.
It describes documented capabilities and an experimental design.
See the [local benchmark](compute/README.md) for compiler versions, successful targets and timings.
The [MIT license][license] permits commercial use and modification subject to retaining its notice in copies or substantial portions.
Check third-party library terms separately when distributing a build.

## What the language offers

- **Ownership.** The [guide][ownership] describes borrowed reads, exclusive mutable access, explicit moves and inferred view origins.
  Owners release storage without tracing garbage collection.
  Allocations, copies and destructor work still cost time.
  The [security policy][policy] acknowledges that some unsafe programs pass the current checker.
  Native dependencies with permission run with application privileges.
  Treat raw buffers as an explicit trust boundary and validate lengths, offsets and aliases.
- **Structure of arrays.** The [derive implementation][soa] generates a companion from `@derive(std.SoA)` with a vector per field, slice views and a borrowed row iterator.
  This is useful when a pass touches the same few fields across many records.
  It does not guarantee automatic vectorization or eliminate packing.
  A 22-runner loop with branches and frequent pair contacts may benefit less than a contiguous scan of thousands of motion samples.
  Compare object records and typed columns in TypeScript first.
  Keep iteration order and scalar precision fixed when changing layout.
- **Testing.** The [test guide][tests] includes seeded trials and replay.
  The [verification package][verify] supports shrinking, differential testing and exploration of finite models.
  Try modeling the discrete transitions between support, alignment, preparation, one powered contact and release.
  A counterexample could reveal a second powered contact before rearming.
  A clean finite model does not validate continuous collision timing, the model-to-code mapping or human biomechanics.
  The [policy][policy] describes preconditions and postconditions as runtime checks.
- **Tooling.** The [README][readme] lists checks, linting, tests, benchmarking, profiling, a language server and macOS 15+ on Apple Silicon with Xcode Command Line Tools.
  It calls the language early pre-alpha with breaking changes expected before 1.0.
  Pin compiler and library versions, archive reproducible inputs and record linker flags.
  A missing pinned compiler can trigger a download.
  Do not add it to routine gameplay builds on documentation evidence alone.

## Boundary with the existing engine

The [foreign function guide][ffi] documents C exports, header generation, shared libraries and static archives.
A standalone native batch executable can measure headless compute without shipping a native add-on.
A C library would still need a Node bridge, lifecycle handling and platform packaging.
Neither path makes Three.js rendering faster by itself.

For browser use, the guide documents `wasm32-unknown-unknown`, `--emit cdylib`, exported memory and SIMD128 enabled by default.
The [upstream benchmark][bench] uses Clang 23 and wasm-ld for its own build and demonstrates JavaScript callers.
It excludes allocation from its kernel timing.
Its compressed file sizes and non-football examples do not establish a speed advantage on this Mac.

1. Choose one measured bottleneck with a stable boundary.
   Prefer a read-only nearest-frame scan over replacing a stateful motor unless profiling implicates the latter.
   A faster experimental pose search would improve only clients that actually use it.
2. Keep the database resident and submit one batch of queries with explicit dimensions, strides and a versioned scalar layout.
   For motor trials use a complete tick of the same commands with the same prior state and ordered contacts.
   Use one state owner per run.
   Avoid a host callback per player, joint or sample.
3. For Wasm, the [ABI example][bench] passes a byte slice as pointer and length.
   Use aligned module storage, check allocator failure, refresh typed views after memory growth and release each allocation once.
   Handle 64-bit integers as BigInt and normalize unsigned results.
   Validate exports, imports and any initialization routine before timing.
4. Report cold compile, instantiation, input packing, allocation, kernel, output transfer and total time separately.
   Compare warm browser and Node runs against the equivalent typed TypeScript loop before comparing native throughput.
   Keep 64-bit arithmetic where the reference uses JavaScript numbers, including reduction order and tie handling.
   The [existing angle functions](../../src/small-match/angles.ts) and explicit single-precision rounding are part of the replay contract.
   Reject silent divergence in selected frames, support, contacts, event order or replay checkpoints even when average numeric error looks small.
5. Retain a second toolchain only for a material end-to-end gain on unseen workloads after transfer costs, with a tested TypeScript reference and deterministic replay.
   A faster implementation of an infeasible step leaves the original movement problem intact.

[license]: https://github.com/anomalyco/blood/blob/b834134105379987514955195bc19143b2fcd19a/LICENSE
[readme]: https://github.com/anomalyco/blood/blob/b834134105379987514955195bc19143b2fcd19a/README.md
[ownership]: https://github.com/anomalyco/blood/blob/b834134105379987514955195bc19143b2fcd19a/docs/guide/ownership.md
[policy]: https://github.com/anomalyco/blood/blob/b834134105379987514955195bc19143b2fcd19a/.github/SECURITY.md
[soa]: https://github.com/anomalyco/blood/blob/b834134105379987514955195bc19143b2fcd19a/std/soa.blood
[tests]: https://github.com/anomalyco/blood/blob/b834134105379987514955195bc19143b2fcd19a/docs/guide/testing.md
[verify]: https://github.com/anomalyco/blood/blob/b834134105379987514955195bc19143b2fcd19a/pkg/verify/README.md
[ffi]: https://github.com/anomalyco/blood/blob/b834134105379987514955195bc19143b2fcd19a/docs/guide/ffi.md
[bench]: https://github.com/anomalyco/blood/blob/b834134105379987514955195bc19143b2fcd19a/bench/wasm/README.md
