---
name: football-research
description: Plan, resume or audit a Football Manager simulation experiment, compare seeded policies, or benchmark the headless pass runner. Use for research on this repository's simulation and movement labs.
---

# Football research

Read the [handoff](../../../docs/HANDOFF.md) and the [experiment history](../../../research/experiments/README.md) before choosing new work.
State the question, one changed variable, baseline, paired metric, budget and decision rule before looking at outcomes.

## Choose the smallest run

Run commands from the repository root.
In Codex Cloud, first run `source cloud/env.sh` in Bash.

- For [pass timing](../../../research/intelligence/stopping/protocol.md), follow the [pilot commands](../../../README.md#research-pilots).
  Verify a published result with `python3 research/experiments/run.py --replay`.
  To inspect a rescue and a loss, generate an [offline report](../../../research/experiments/README.md#offline-reports) with `--with-plays`.
  Use [development replays](../../../research/experiments/README.md#compare-the-same-play-against-different-reactions) to inspect contact timing across reactions.
  On a new study use `--config PATH --validate-only` and inspect `validation.html` and `frozen.json`.
  Resume with the same plan and `--resume`.
  Omitting `--validate-only` permits final evaluation unless the plan sets `validationOnly`.
- For throughput, run `node simulation-engine/run.ts --pilot --refresh` and then repeat without `--refresh`.
  Report workers, elapsed time, simulated trials and reused rows separately.
  For changes to the runner, save a [local baseline](../../../simulation-engine/README.md#check-for-a-regression) before editing.
  Use `node --test simulation-engine/*.test.ts` to check physical parity and recovery.
- For [body research](../../../research/README.md), run `./research/setup.sh` and use `research/.venv/bin/python`.
  Measure the cost of 22 players separately from the quality of a single recovery.

## Protect the comparison

Reuse the [simulation runner](../../../simulation-engine/README.md) for compatible datasets.
Give each controller the same starts, opponent responses and physical limits.
Keep hidden instructions, future observations and outcome labels out of the decision.
Choose on selection data, freeze the choice, check separate validation starts and evaluate on fresh starts.
Treat any result already inspected as development evidence for later changes.

For timing, count both rescues and lost successes against immediate play.
Separate unfamiliar defenders and group repeated reactions by opening.
Record the result, failed cases, limitations and next decision with the reproduction command.
Publish the [study records](../../../research/experiments/README.md#run-a-new-study) so other checkouts recognize used final ranges.
Keep generated data and resumable states under ignored `artifacts/`.
