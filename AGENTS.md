# Football Manager

## Ask before building anything

**Do we need to build this specific thing, or can a general mechanism solve it?**

For every change, investigate the root cause across the repository before choosing a fix.

1. Reproduce the problem or show what is missing. Trace a concrete input through to the result. Find where the behavior first diverges from what is needed or where unnecessary work begins. For performance work, measure the cost and its effect on the user before proposing a fix.
2. Search the whole repository for callers, other consumers, equivalent logic and existing solutions in the game, tools, research and tests. Check whether a second path shares the cause. Look for a similar case that should stay unchanged.
3. Before editing, state the cause, the evidence and which paths it affects. If two explanations fit, run a check that distinguishes them. Fix the cause at the smallest shared point that covers the confirmed cases. Keep a local fix when the cause is local.
4. Recheck the original case with the same inputs, another affected path if one exists, and a case that should stay unchanged. For performance work, repeat the measurements and separate measured gains from expected benefits.

When a mechanism is missing, identify a second situation it should handle and implement the simplest version that works in both. Avoid prescribing an outcome, applying the same effect twice, or writing parallel rules that can drift apart.

This applies to every part of the project, including AI, physics, UI, data and tests. For example, a shoulder bump changes body motion. If that changes boot contact, the ball already reflects it. A separate accuracy penalty would count the same bump twice.

## Fast feedback during edits

- Start with `npm run check` for headless tests related to local changes. In a shared checkout, pass only your paths, for example `npm run check -- src/ball-replay.ts`.
- For repeat headless checks across linked worktrees use `node tools/test-reuse.mjs tests/eleven.test.ts` with the relevant test files. Run it directly so matching passes bypass the queue. Report reused results separately from fresh tests.
- For repeated type checks, use `npm run typecheck:watch` and confirm a fresh result after each save. Stop it when done.
- For 11v11 simulation parity, use `npm run test:eleven -- --worker-only`. Run the rendered check for viewer changes. Use `npm run test:shared` for broad feedback when CPU is shared.
- On a shared Mac or Linux host, check `python3 tools/compute.py --status`. Start the scheduler directly so each waiting job avoids an idle npm process. Use `python3 tools/compute.py -- COMMAND` for browsers and heavy jobs.
- For short checks use `python3 tools/compute.py --lane check -- node tools/test-related.mjs PATH` or replace PATH with `--all`. Standalone `npm test`, `npm run build`, `npm run build:incremental` and `npm run build:match` default to the check slot when scheduled from the repo root. Keep builds and previews of the same output sequential. Use batch for independent single-worker simulations. Queue stages separately and reserve `--lane exclusive` for benchmarks and memory-heavy jobs. Exit 75 before admission means the job never ran.
- Builds and worker-only 11v11 checks get a short turn automatically. Use `--short` for other smoke checks known to take a few seconds. Keep browser work on compute.
- For every simulation experiment you write or run, including standalone archives, use one CPU simulation worker total per reservation, even in compute or exclusive. Neither lane limits arbitrary children. Use `compute.py --each` directly for serial batches, without an outer Python pool or parallel shell jobs.
- For independent benchmark cases, use `python3 tools/compute.py --lane exclusive --each CASE1 --each CASE2 -- COMMAND` to release slots between runs. Each case supplies one final argument. Keep paired measurements together.
- Reuse matching research checkpoints and simulation caches. For repeated deterministic RL evaluations in trusted checkouts, see `FM_RL_CACHE_DIR` in the [RL guide](research/rl/README.md). See [shared machine guidance](README.md#working-on-a-shared-machine).
- Before publishing code, run `npm test`, `npm run build` and the relevant browser or research checks. Report the commands and any failures or skipped coverage.

## Pull requests

When drafting, creating or updating a pull request, read and follow [docs/PR.md](docs/PR.md).

## Working together

- Read the [roadmap](docs/ROADMAP.md) and [handoff](docs/HANDOFF.md) for direction, responsibilities and shared interfaces.
  Check [open PRs](https://github.com/tony-ng-vn/Footbal-Manager/pulls?q=is%3Apr+is%3Aopen) for overlapping work before you start and before publishing.
  Preserve your working branch.
  Keep decisions, experiments and shipped gameplay distinct.
- For experiments, check [prior results](research/experiments/README.md) and follow the [experiment protocol](research/experiments/protocol.md) before generating data.
- Keep one deterministic simulation for the same seed and inputs.
  The reference teams are configuration.
  Check a changed lineup, opponent or observation before attributing a result to a mechanism.
  Separate private perception, decisions, physical execution and presentation.
  Keep the ball independent and score only actual crossings under the active rules.
- Use one set of physical constraints for conventional and learned controllers. Compare them on the same held-out situations. Keep research dependencies out of gameplay.
- Keep tests lean. Cover meaningful failures, prefer existing checks and run expensive benchmarks separately.
- In Codex Cloud, use the existing checkout. From the repo root, source `cloud/env.sh` in Bash. See [README](README.md) for run commands.
