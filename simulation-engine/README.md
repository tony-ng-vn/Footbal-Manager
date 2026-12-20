# Football simulation runner

Generate the ground-pass training data for [Experiment 002](../research/intelligence/stopping/protocol.md) with up to four CPU workers. The runner uses the game's [possession simulator](../src/possession.ts) and produces the same inputs as the original collectors. It requires Node.js 24 or newer. No Python, browser, or GPU is needed for data generation.

## Run from the repository root

```sh
node simulation-engine/run.ts
```

This writes `artifacts/stopping/data.json` with 4,000 training starts and 800 validation starts. The [PyTorch trainer](../research/intelligence/stopping/train.py) can read it directly.

| Command | Result |
| --- | --- |
| `node simulation-engine/run.ts --matched` | Also writes `artifacts/stopping/matched.json`. Reuses the first defender reaction and adds four others per training start. |
| `node simulation-engine/run.ts --pilot` | Runs a 400-start benchmark without replacing either training file. |
| `node simulation-engine/run.ts --workers 1` | Uses a single CPU worker for new simulations. |
| `node simulation-engine/run.ts --refresh` | Regenerates the requested blocks, even when cached. |

## Reuse and verification

Each block contains 100 openings in seed order. Rerun the same command after interruption. Missing or damaged blocks are recomputed, and the final files are replaced atomically. The log reports `simulated` trials and `reusedRows` separately. A cached run can show zero workers.

The cache lives under `artifacts/stopping/cache/` and stays out of Git. A fresh checkout builds its own cache. Edits to the simulator, its physics, the observation code, or the runner's batch implementation invalidate the cache. If you add another simulation dependency, include it in `cacheDir()` in [batch.ts](batch.ts).

The latest legal start supplies all 11 observations before the player begins moving. This saves a separate hold-only rollout. The trainer still receives eleven independent physical outcomes. No policy sees future observations during a play.

Run the parity and recovery check with `node --test simulation-engine/batch.test.ts`. To compare fresh single-worker and parallel throughput on a four-core machine, run the following commands under similar CPU load.

```sh
node simulation-engine/run.ts --pilot --workers 1 --refresh
node simulation-engine/run.ts --pilot --workers 4 --refresh
```
