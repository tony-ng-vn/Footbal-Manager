# Tactical assistant replay

This local study asks whether an instruction that looks useful after one minute still looks useful later, and whether the assistant would benefit from more things to change. Read the [pilot result](result.md), [decision rules](protocol.md) and [Fireworks zero-dollar conditions](fireworks.md).

The [local baseline study](baseline.md) trains and evaluates two small policy trees on separate seeds. The [later-window study](windows.md) compares rules and trees with and without short passing options, pressure escapes and controlled breaches behind the line.

The studies measured engine `591e3b7f` before D3 calibration. The saved comparisons can be checked against their original data without running a simulation. They do not measure current main. This folder contains no viewer, animation assets or runtime hooks into a shipped match.

## Reproduce locally

Use the study worktree with Node 26.15.0. The commands run at the repository root. The research files import only Node built-ins and local simulation code. They require no model, package install, API key or network access.

Recompute the comparison from saved observations without running matches.

```sh
node --permission --allow-fs-read=. research/tactical-assistant/report.ts research/tactical-assistant/pilot.jsonl
```

## Replay the original engine

For fresh physical replays use the historical simulator with the current serial collector. From a full clone, extract the sources to a temporary directory. This leaves the working branch unchanged. The second archive includes the current shared compute scheduler. The study protocols describe the original worker counts. The commands below and in the study guides run one simulation at a time.

```sh
set -eo pipefail
snapshot=$(mktemp -d)
git archive 591e3b7f177e6a77e040822442a0bc4c44c241c6 package.json src research/rl/core research/small-match/evaluation | tar -x -C "$snapshot"
git archive HEAD research/tactical-assistant tools/compute.py | tar -x -C "$snapshot"
cd "$snapshot"
```

To repeat the pilot, keep the original data and use a separate output folder. The Node process has no network or filesystem write permission. The shell captures its output. Compare only after a successful exit.

```sh
python3 tools/compute.py --status
run=$(mktemp -d)
~/.local/bin/agent-process run --name tactical-pilot --ttl 1200 -- \
  python3 tools/compute.py --lane batch --wait 600 -- \
  node --permission --allow-fs-read=. research/tactical-assistant/pilot.ts > "$run/replay.jsonl" &&
  node --permission --allow-fs-read=. --allow-fs-read="$run" research/tactical-assistant/report.ts "$run/replay.jsonl" &&
  cmp research/tactical-assistant/pilot.jsonl "$run/replay.jsonl"
```

Run the focused tests in the original checkout, from the repository root.

```sh
~/.local/bin/agent-process run --name tactical-check --ttl 300 -- \
  python3 tools/compute.py --lane check --wait 240 -- \
  node --test --test-concurrency=1 research/tactical-assistant/*.test.ts tests/eleven-coaching.test.ts
```

## What happens at the fork

[replay.ts](replay.ts) loads an isolated instance of the real match generator. Its temporary Node resolver changes only that instance's coaching import. A wrapper keyed by the selected plan sees the normal coach proposal before any player acts. The resolver is removed immediately after the import. No player callback, renderer, game source or shipped policy changes.

The runner checks a pass-through coach against the original match across halftime. It recreates each branch from kickoff, including private memories and the referee. Each group must have the same hash of prior samples, coach views, proposal and physical state at the fork. Player intentions at that tick already reflect the intervention, so they are excluded. The original opponent stays active. Our side keeps the chosen setting for all seven minutes. This sustained intervention differs from the ordinary one-minute cooldown.

Each record contains a seed, lineup flag, prefix hash, original proposal, action and four windows. Windows end at 60, 180 and 300 seconds after the fork. The last covers only seconds 300 to 420. Events carried by the fork frame belong to the prior interval. At each window boundary count the last completed interval once. Track continuous box visits through the boundary. Shots use actual shoot strikes, goals use the game's awards, and territory uses mean live ball progress along our attack. Pairs are ordered as us and them. The reporter refuses incomplete menus and mismatched prefixes. Never treat eight branches sharing one opening as eight independent matches.
