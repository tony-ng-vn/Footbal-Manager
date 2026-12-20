# Off-ball competition

Can a change in passing distance or defensive depth carry over to unfamiliar opponents?
The [competition](competition.ts) injects the game engine, motor, player brain and replay audit.
Each player still acts on an independent belief.
Only the two numbers in the [support policy](../../../src/small-match/team.ts) change.
The game never imports the study or automatically adopts its result.

## Fixed pilot

Play both sides of every seed for 60 seconds with fresh brains and the same physics.
Rank by goals scored minus goals conceded, summed across the paired games.
Keep actual pass strikes and direct receptions from the [shared audit](../evaluation/README.md) as diagnostics.
No distance, possession, pass count or intent contributes to selection.
Stop on a failed audit or an inconsistent score or seed.
Keep warnings with the affected games.

The [study](study.ts) uses three disjoint sets of match openings in the development range.
The baseline prefers a 7 m passing option and screens 42 percent of the way from the ball to its own goal.
These are preferences, so physical positions vary.

| Stage | Seeds | Profiles and opponents | Games |
| --- | --- | --- | ---: |
| Training | 1601-1604 | Try 5 m, 9 m, 25 percent and 60 percent in that order, changing one parameter at a time against the frozen baseline. | 32 |
| Development | 1701-1704 | Compare the two highest training profiles and the baseline against an 8 m, 50 percent opponent. | 24 |
| Held out | 1801-1808 | Compare the best development challenger and the baseline against fixed 5.5 m, 64 percent and 10 m, 24 percent opponents. | 64 |

Training ties keep the listed order.
Development ties keep training order.
Always report the selected challenger, even if the baseline does better in development.
Freeze selection before facing either held-out profile.
For each held-out seed, subtract baseline goal difference from challenger goal difference across both sides and both opponents.
There are eight distinct held-out openings.
The opponents share the same player logic, so this small pilot cannot establish general tactical superiority.

## What happened

The 60 percent screen tied the baseline in development and finished five goals ahead on held-out goal difference.
Both profiles won five of their 32 held-out games.
The deeper screen scored six more goals, conceded one more and recorded fewer direct receptions.
The default stays unchanged.

| Stage | Candidate | Opponent | Games | Goals for / against | Difference | Direct / passes |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| Training | Shorter | Baseline | 8 | 4 / 5 | -1 | 15 / 36 |
| Training | Longer | Baseline | 8 | 2 / 3 | -1 | 8 / 39 |
| Training | Higher | Baseline | 8 | 3 / 1 | +2 | 9 / 49 |
| Training | Deeper | Baseline | 8 | 6 / 6 | 0 | 12 / 26 |
| Development | Higher | Intermediate | 8 | 1 / 3 | -2 | 9 / 43 |
| Development | Deeper | Intermediate | 8 | 4 / 4 | 0 | 8 / 32 |
| Development | Baseline | Intermediate | 8 | 2 / 2 | 0 | 13 / 48 |
| Held out | Deeper | Compact | 16 | 11 / 11 | 0 | 11 / 61 |
| Held out | Baseline | Compact | 16 | 4 / 8 | -4 | 22 / 79 |
| Held out | Deeper | Stretched | 16 | 4 / 8 | -4 | 16 / 76 |
| Held out | Baseline | Stretched | 16 | 5 / 10 | -5 | 15 / 83 |

The paired changes for seeds 1801 through 1808 were +3, 0, +2, +3, +3, -1, -3 and -2.
Four openings improved, three worsened and one tied.
All 32 matched ball paths changed when switching the candidate.
All 32 also changed when switching just the opponent.
That establishes that these parameter changes affected play in this panel.
It leaves substantial uncertainty about which profile would do better in new matches.

The [saved report](results.json) used the locked study in this directory with the engine, portable angles, team policy and audit at `2084252`.
All 120 games completed 1,201 observations with no audit errors.
Independent event counts matched the scores and pass totals.
A second run reproduced the complete report, including every scoreline and warning code.
These two runs took 5.04 and 5.31 seconds on one low-priority Node 26.15.0 process per run on a shared Apple M4 Pro.
The first run also checked event counts and compared ball paths.

All 120 games triggered the rapid-contact warning, 26 had concentrated contacts and one had a repeated strike.
In seed 1804 with the baseline at home against Compact, home-7 struck at 30.133 and 30.201 seconds.
The observed swing reached zero at 30.150 seconds between the strikes.
The single goal came earlier at 17.719 seconds.
These warnings limit what the scorelines can tell us about realistic foot contact.

### Decision cost

On the same frozen engine, seed 401 supplied 4,800 off-ball beliefs.
The bounded-coordinate distance calculation using `Math.sqrt(dx * dx + dy * dy)` and a version using `Math.hypot(dx, dy)` returned identical intents on every belief.
After warming both, five alternating measurements took a median 12.06 ms for all 4,800 calls with the square root (11.79 to 18.57 ms) and 40.29 ms with `Math.hypot` (34.82 to 43.02 ms).
This measures the support decisions alone on the same shared machine.

## Run

Run the checks from the repository root with Node 24 or newer.

```bash
source cloud/env.sh
node --test --test-concurrency=1 tests/small-team.test.ts research/small-match/team/*.test.ts
npx tsc --noEmit --strict --skipLibCheck --target ES2023 --module ESNext \
  --moduleResolution Bundler --allowImportingTsExtensions --erasableSyntaxOnly \
  --types node research/small-match/team/*.ts
```

After integration, run the 120 games sequentially in one process.
The report keeps scorelines and warnings so an individual fixture can be replayed.

```bash
node --input-type=module <<'JS'
import { simulate } from './src/small-match/engine.ts'
import { motor } from './src/small-match/movement.ts'
import { makeBrain } from './src/small-match/player.ts'
import { audit } from './research/small-match/evaluation/index.ts'
import { study } from './research/small-match/team/study.ts'
const report = study({ simulate, motor, makeBrain, audit })
console.log(JSON.stringify(report, null, 2))
JS
```
