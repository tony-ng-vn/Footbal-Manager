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

The cache lives under `artifacts/stopping/cache/` and stays out of Git.
Use `physicsFingerprint()` to identify the sources of the physical trials and labels across hosts.
Include any new simulation dependency in that function.
The stricter `simulationFingerprint()` cache key also includes the batch runner, Node version, platform and architecture.
Changing the simulator or cache format requires a fresh collection.

The latest legal start supplies all 11 observations before the player begins moving.
This saves a separate hold-only rollout.
The trainer still receives eleven independent physical outcomes.
No policy sees future observations during a play.

Run the parity and recovery check with `node --test simulation-engine/batch.test.ts`.
Compare fresh and cached throughput under similar CPU load.

```sh
node simulation-engine/run.ts --pilot --workers 1 --refresh
node simulation-engine/run.ts --pilot --workers 4 --refresh
node simulation-engine/run.ts --pilot --workers 4
```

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
Investigate sharing the waiting prefix across start times if fresh generation becomes limiting.
