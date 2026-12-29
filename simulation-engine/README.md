# Football simulation runner

Generate the ground-pass training data for [Experiment 002](../research/intelligence/stopping/protocol.md) with up to four CPU workers by default.
The runner uses the game's [possession simulator](../src/possession.ts) and produces the same inputs as the original collectors.
It requires Node.js 24 or newer.
No Python, browser, or GPU is needed for data generation.

## Run from the repository root

```sh
node simulation-engine/run.ts
```

This writes `artifacts/stopping/data.json` with 4,000 training starts and 800 validation starts.
The [PyTorch trainer](../research/intelligence/stopping/train.py) can read it directly.

| Command | Result |
| --- | --- |
| `node simulation-engine/run.ts --matched` | Writes `artifacts/stopping/matched.json` by reusing the first defender reaction and adding four others per training start. |
| `node simulation-engine/run.ts --pilot` | Runs a 400-start benchmark without replacing either training file. |
| `node simulation-engine/run.ts --workers 1` | Uses a single CPU worker for new simulations. |
| `node simulation-engine/run.ts --refresh` | Regenerates the requested blocks, even when cached. |

## Reuse and verification

Rerun the same command after interruption.
The runner writes blocks of up to 100 openings atomically and recomputes missing or damaged ranges.
The log reports `simulated` trials and `reusedRows` separately.
A fully cached run uses zero workers.

Use `batch(first, count, extra, {workers, refresh})` from [batch.ts](batch.ts) for a custom range of unsigned 32-bit seeds.
Set `extra` to false for one response per opening or true for the other four.
Extending a pilot or shifting its start reuses overlapping openings, including partial blocks.
The runner simulates only the missing openings and returns rows in seed order.
Each opening retains its own kick count since a late attempt can end before a kick.

The runner looks in `artifacts/stopping/cache/` first.
On a miss in a regular, user-owned Git checkout on macOS or Linux, it also checks
`football-pass-blocks/` in the common Git directory shared by linked worktrees.
It verifies the checksum, seed order, defender responses and row structure before copying a block into the local cache.
Only newly simulated blocks are published to the shared directory.
Datasets, checkpoints and evaluation reports stay local.
`--refresh` skips both reads and republishes the requested blocks.
Concurrent cold runs can both simulate a miss. Each publishes complete blocks by atomic rename.

Use automatic sharing only when you trust all linked worktrees on this host.
The checksum detects damage but cannot authenticate a writer.
Set `FM_PASS_LOCAL_ONLY=1` to disable both shared reads and writes.
Use that setting for network storage, shared machines with untrusted writers or an isolated run.
Archives, scratch working directories such as the regression benchmark, custom Node flags and Git directory overrides use local blocks only.
If shared storage is unavailable the runner can continue locally.
To reclaim shared space, remove only the `football-pass-blocks/` subdirectory while collectors are idle.

Use `physicsFingerprint()` to identify the sources of the physical trials and labels across hosts.
The stricter `simulationFingerprint()` cache key also includes the running and contact model, the batch runner, Node and V8 versions, platform and architecture.
Keep the source list current when adding simulation dependencies.
Changing the simulator or batch runner requires a fresh collection, including the first run after this update.

For offline comparisons, `compareApproaches(start, options, ticks)` in [possession.ts](../src/possession.ts) accepts increasing approach ticks.
For example, `compareApproaches(passStart(seed), passOptions(0, runTicks), [0, 7])` compares immediate and 350 ms starts.
It records each sighting on the way to the latest start and forks the earlier starts from that same waiting path.
Each branch retains elapsed time, physical state, runner commitment and contact history.
If the trial ends early, the returned `views` and `ends` cover only reachable choices.
The trainer requires all eleven and rejects an incomplete trace.
A live policy still sees just its current observation.

Run the parity and recovery checks with `node --test simulation-engine/*.test.ts`.
Compare fresh and cached throughput under similar CPU load.

```sh
node simulation-engine/run.ts --pilot --workers 1 --refresh
node simulation-engine/run.ts --pilot --workers 4 --refresh
node simulation-engine/run.ts --pilot --workers 4
```

## Check for a regression

Save a baseline before changing the runner, then use `--baseline` after the change.

```sh
mkdir -p artifacts
node simulation-engine/bench.ts --save artifacts/pilot-baseline.json
node simulation-engine/bench.ts --baseline artifacts/pilot-baseline.json --max-slowdown 20
```

Each run times five pairs on the 400 pilot openings from 100000 in one Node process.
Each pair uses one worker with a new temporary cache, then reads all 400 rows back with zero workers.
The JSON reports median, minimum and maximum batch times in milliseconds, excluding startup and output checks.
Changed row order, inputs, labels, kick counts or cache reuse fail the check.
Omit `--max-slowdown` to compare without a time limit.
The example also fails if either median increases by more than 20 percent on the same runtime.
Use similar CPU load and inspect the ranges, especially for short cached reads.

## Overlapping pilot benchmark

Could the runner avoid repeated simulation when a pilot changes size?
On an Apple M4 Pro with Node 26.15.0, I compared five fresh-cache repetitions against commit `03734f6`.
Each repetition called `batch` with one worker, `extra: false` and `refresh: false` on the following (first, count) pairs in order.

| Requested range | Original rows reused | Current rows reused |
| --- | ---: | ---: |
| 101000, 250 | 0 | 0 |
| 101000, 400 | 200 | 250 |
| 101125, 250 | 0 | 250 |
| 101180, 240 | 0 | 220 |

Median collection time fell from 1.368 s to 0.580 s as simulated openings fell from 940 to 420.
Ordered row hashes and kick counts matched across all runs.
For the separate 400-opening pilot above, the original and current median times were 627 and 583 ms with one worker, 297 and 248 ms with four workers, and 2.0 and 2.2 ms fully cached.
These are batch times excluding Node startup.
Cold times varied with system load, so the evidence supports reuse only.
Profiling showed most CPU time in possession simulation.

## Shared waiting time

On 600 openings from 280000, independent starts repeated 54,000 of 334,998 physical decision ticks.
Can we save those steps without changing a later contact?
The table compares this change with `de8d9fe` on an Apple M4 Pro running Node 26.15.0.
There were seven pairs on 600 openings from 280000 and three pairs on 2,400 openings from 281000.
Each revision ran in a fresh process, alternating which ran first.
Times are medians for `batch(first, count, false, { workers, refresh: false })`, first with an empty cache and then with the same cache.
Peak memory covers the process and its workers during cold collection.

| Openings | Workers | Cold before / after | Cached before / after | Peak MiB before / after |
| --- | ---: | ---: | ---: | ---: |
| 600 | 1 | 879 / 711 ms | 2.8 / 2.6 ms | 101 / 117 |
| 600 | 3 | 378 / 345 ms | 3.1 / 2.9 ms | 181 / 227 |
| 2,400 | 1 | 3,387 / 2,747 ms | 9.2 / 9.2 ms | 122 / 156 |
| 2,400 | 3 | 1,271 / 1,042 ms | 9.3 / 9.0 ms | 204 / 262 |

On the first 6,600 trials, ordinary fixed starts took 808 / 799 ms and live callbacks took 939 / 936 ms.
The small differences on these ordinary paths and cached reads are within run variability.
The tradeoff is higher peak memory during cold collection.
Keep the shared prefix for new batches and check memory before raising the worker cap.

Ordered row hashes and kick counts matched across revisions.
In a separate comparison, 7,881 branch endings across 700 worlds matched every field of an independent replay, including 255 starts after contact.
The same check covered 108 full conventional traces, mirrored long passes, moving balls and starts interrupted by early control.
