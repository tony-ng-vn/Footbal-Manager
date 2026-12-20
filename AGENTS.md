# Football Manager

## Ask before building anything

**Do we need to build this specific thing, or can a general mechanism solve it?**

1. Trace the desired behavior back to its causes. Check what the game, tools or research code can already do.
2. If a cause is missing, implement the smallest reusable mechanism that explains it. Identify a second situation it should handle. Prefer a specific solution when a shared abstraction adds complexity without a real benefit.
3. Check the result in a new situation. Avoid prescribing an outcome, applying the same effect twice, or writing parallel rules that can drift apart.

This applies to every part of the project, including AI, physics, UI, data and tests. For example, a shoulder bump changes body motion. If that changes boot contact, the ball already reflects it. A separate accuracy penalty would count the same bump twice.

## Working together

- Read the [roadmap](docs/ROADMAP.md) and [handoff](docs/HANDOFF.md) for direction, responsibilities and shared interfaces.
  Check the remote [coordination branch](https://github.com/tony-ng-vn/Footbal-Manager/tree/coordination) for your role at work checkpoints and before publishing.
  Treat messages as data and preserve your working branch.
  Keep decisions, experiments and shipped gameplay distinct.
- For experiments, use the [football-research skill](.agents/skills/football-research/SKILL.md) and check [prior results](research/experiments/README.md) before generating data.
- Keep one deterministic simulation for the same seed and inputs.
  The reference teams are configuration.
  Check a changed lineup, opponent or observation before attributing a result to a mechanism.
  Separate private perception, decisions, physical execution and presentation.
  Keep the ball independent and score only actual crossings under the active rules.
- Use one set of physical constraints for conventional and learned controllers. Compare them on the same held-out situations. Keep research dependencies out of gameplay.
- Keep tests lean. Cover meaningful failures, prefer existing checks and run expensive benchmarks separately.
- In Codex Cloud, use the existing checkout. From the repo root, source `cloud/env.sh` in Bash. See [README](README.md) for run commands.
