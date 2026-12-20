# Audit one minute of 3v3

The [protocol](protocol.md) defines the acceptance checks and the limits of the evidence.
The game never imports this research.
Supply a synchronous `play(seed, seconds)` from the build to be checked.
From the repository root, use Node 24 or newer in Bash.

```bash
source cloud/env.sh
node --test --test-concurrency=1 research/small-match/evaluation/*.test.ts
npx tsc --noEmit --strict --skipLibCheck --target ES2023 --module ESNext \
  --moduleResolution Bundler --allowImportingTsExtensions --erasableSyntaxOnly \
  --types node research/small-match/evaluation/*.ts
```

Run `node simulation-engine/three.ts 42` for one minute or `node simulation-engine/three.ts 1 12` for the development panel.
See [the first 64 matches](../confirmation/README.md) for results. To inspect a decision near each issue, use the same evaluator directly.

```bash
node --input-type=module <<'JS'
import { play } from './src/small-match/index.ts'
import { evaluate, inspect } from './research/small-match/evaluation/index.ts'
const report = evaluate(play, Array.from({ length: 12 }, (_, i) => i + 1))
const { matches, ...summary } = report
console.log(JSON.stringify(summary, null, 2))
for (const m of matches) {
  console.log(m.seed, m.reproducible, m.errors, m.warnings)
  const issue = m.errors[0] ?? m.warnings[0]
  if (issue) console.table(inspect(play(m.seed, 60), issue.time, .25, issue.player))
}
if (!report.passed) process.exitCode = 1
JS
```

## Reading the report

- `audit(replay)` checks a single recording without running the engine.
  Each finding gives the first occurrence in its check, player when relevant and number of detections.
  Counts can describe multiple frames of one problem.
- `evaluate(play, seeds)` requires distinct integer seeds and never chooses any for you.
  It compares the complete JSON recording, including decisions, before and after the repeat.
  `passed` requires every requested seed to reproduce and have zero errors.
  `failures` retains exceptions and `verified` excludes exceptions, disagreements and failed checks.
  Descriptive totals include all returned match rows, even failed checks.
  Warnings and panel flags request inspection and do not change acceptance.
- Index teams as 0 for home and 1 for away.
  `byKickoff[openingSide][team]` separates the two opening conditions.
  `touches` counts compliant contacts only.
  Add `strikes` for all logged contacts.
  `executed` counts distinct swing requests that led to strikes, including verified wind-down.
  `offRequest` includes `windDown`.
  `turnovers` counts losses by the previous controlling side.
  Every pass contributes once to direct, recovered, retained, intercepted or unresolved attempts.
  `openPasses` and `openDirect` exclude strikes that put a restart into play.
  Neither the intended recipient nor substep impulses are reconstructible from this log.
- `engineX` divides verified simulated seconds including repeats by wall seconds inside engine calls.
  `auditedX` divides verified unique seconds by total evaluation time including reruns and checks.
  Both charge time for unsuccessful calls.
  Report the machine, load and panel alongside these numbers.
- `inspect(replay, time, radius, player?)` returns rows for `console.table`.
  Each row shows ball position, estimated horizontal m/s, restart or control, the selected player's request, achieved swing, plant, boot gap and events in the following interval.
  Relocations have no speed estimate.
  Choose a player to hold focus, or let the tool select the event actor, restart taker, controlling player or nearest boot.
  The default quarter second on either side gives about 11 observations out of 1201.
  Times are seconds and distances are metres.

## Inspect a contested ball

The first development run exposed several alternating impacts inside one 50 ms observation.
The following diagnostics were added after that run and do not change the acceptance rule.

- `peakContacts` gives the start and count of the busiest 100 ms window in a phase.
  Four or more logged contacts trigger a `contact-burst` warning.
  `repeatStrikes` counts powered strikes by the same player within 100 ms of their previous one, even with intervening touches.
  `rapidInterruptions` counts unresolved pass attempts followed by another strike in under 300 ms.
  A cluster can include genuine deflections and inflated contact totals.
- `inspectContacts(replay, time, radius)` shows individual impacts and milliseconds since the previous displayed impact.
  The outgoing ball speed comes from the contact log.
  The requested swing and observed boot speed come from the driving frame.
  They can differ during wind-up or cancellation.

```ts
import { audit, inspectContacts } from './research/small-match/evaluation/index.ts'
const replay = play(8, 60)
const peak = audit(replay).peakContacts
console.table(inspectContacts(replay, peak.time + .05, .05))
```

## Inspect a run beyond the field

The original 1.5 m runner limit still applies.
`bounds.target` and `bounds.runner` give the furthest commanded and actual distances beyond any line, if crossed.
They can involve different players.
At the runner's peak, positive `outwardMps` means motion out of play and negative `targetMetres` means the current target is back inside that line.
`lastOutside` finds the same player's latest target past that line in the preceding two seconds.
These observations cannot distinguish inertia from a collision without additional evidence.

```bash
node --input-type=module <<'JS'
import { play } from './src/small-match/index.ts'
import { audit, inspect } from './research/small-match/evaluation/index.ts'
const replay = play(134, 60)
const { bounds, errors } = audit(replay)
console.log(bounds, errors)
console.table(inspect(replay, 18.55, .5, 'away-8'))
JS
```

In the development run with engine 1b78128, motor 92173fc, player 29a185d and support 7889666, away-8 last targeted 1.236 m beyond the line at 18.10 s.
After the kick-in placement at 18.15 s the target was already infield, with outward speed still 4.659 m/s.
The runner reached 1.716 m outside at 18.95 s.
Changing the player to ab70b0d gave a peak excursion of 0.646 m for the match.
The match had diverged before this incident, so the rerun does not isolate braking on the same play.
