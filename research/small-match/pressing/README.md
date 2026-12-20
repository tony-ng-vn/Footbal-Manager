# Does visible cover make pressing safer?

**Keep the current controller.**
The rule produced 11 fewer recoveries against the usual opponent and five more against unfamiliar shapes.
Neither recovery difference was clear.
Against the usual opponent, 13 more windows included an easy forward pass and 20 more included at least one danger.
The new rule failed the [registered decision rule](protocol.md) on both panels.
Nothing here changes Match Lab.

## What was tested

The [existing brain](../../../src/small-match/player.ts) already estimates who can get to the ball first.
The [team policy](../../../src/small-match/team.ts) already assigns off-ball movement.
The [earlier pilot](../team/README.md) varied fixed distances and depths.
Here we let a player already chasing choose between that chase and the existing cover instruction.
The ball and a rival within 1.5 m of it must both be in current sight.
The existing support policy must offer cover, and a committed kick or reception stays untouched.
The player keeps chasing if they see a teammate between the ball and the defended goal, within 2 m of the line to its centre.
Otherwise the player switches to the existing cover instruction.
We also tested taking cover at every eligible decision to isolate how much seeing the teammate added.

We first observed 12 ordinary minutes on seeds 1850-1861.
Of 107 settled turnovers, seven came too late and 100 had five seconds left.
The team recovered in 59 windows and conceded a shot in 12.
Only 34 windows had an eligible chase.
Of 124 such player decisions, 45 had visible cover, 22 showed a teammate elsewhere and 57 showed no teammate.
The rule would have changed 20 windows.
A further 32 validation games had 193 windows, 48 changed by this rule.
Validation showed six extra recoveries, a gain that did not persist against the usual opponent.

The [matched continuations](match.ts) restore six memories, leg state, boots and the independent ball at the next observation.
The experiment enables the alternative on the losing side for one second after the turnover.
Each player uses their own belief and the current intent.
Nobody receives a true possession label.
A case with no switch before the scoring cutoff reuses its identical original path.
The five-second window ends at settled recovery, an exit, a goal or a restart.
It can include both a shot and a subsequent recovery.
Whether a player recognizes a turnover unaided remains open.

## Held-out comparisons

Counts are windows with an event.
The change is visible cover minus current, in percentage points.
Each approximate 95 percent interval groups all windows and both sides by opening seed.
There are 256 independent seeds in each panel.
The [saved report](results.json) also gives paired gains and losses, other contrasts, exclusions and splits.

| Usual opponent, 1,793 windows | Current | Visible cover | Always screen when eligible | Change | Interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Recovery | 959 | 948 | 943 | -0.61 | -1.79 to +0.56 |
| Opponent shot | 271 | 279 | 281 | +0.45 | -0.13 to +1.02 |
| Easy forward pass | 130 | 143 | 140 | +0.73 | +0.17 to +1.29 |
| Dangerous progress | 100 | 108 | 104 | +0.45 | -0.01 to +0.91 |
| Opponent goal | 35 | 35 | 37 | 0.00 | No differences |
| Any danger | 415 | 435 | 433 | +1.12 | +0.31 to +1.92 |

| Unfamiliar opponents, 1,816 windows | Current | Visible cover | Always screen when eligible | Change | Interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Recovery | 991 | 996 | 987 | +0.28 | -0.91 to +1.46 |
| Opponent shot | 282 | 283 | 286 | +0.06 | -0.42 to +0.53 |
| Easy forward pass | 104 | 109 | 111 | +0.28 | -0.29 to +0.84 |
| Dangerous progress | 74 | 78 | 77 | +0.22 | -0.29 to +0.73 |
| Opponent goal | 55 | 54 | 56 | -0.06 | -0.24 to +0.13 |
| Any danger | 410 | 415 | 414 | +0.28 | -0.47 to +1.02 |

A shot requires a powered shooting contact.
A forward pass requires direct teammate control within two seconds with at least 2 m of forward travel to first touch.
Dangerous progress means an opponent settled the ball at least 4 m closer to the defended goal centre.
Any danger includes any of these events or an opponent goal.
The shot and forward measures do not establish shot quality or the receiver's actual effort.
Intervals are approximate and unadjusted across measures.
Identical goal counts with no discordant pairs cannot establish safety.

The visible rule changed 466 usual-opponent windows, gaining 54 recoveries and losing 65.
Against unfamiliar opponents it changed 444 windows, gaining 64 and losing 59.
Against compact support the team lost five net recoveries, while against stretched support it gained ten.
Across the two transfer opponents the team lost ten net recoveries at home and gained 15 away.
These are descriptive subdivisions of the same games.
The usual-opponent split was -4 at home and -7 away.

Against always screening, using the sight of cover gained 32 recoveries and lost 27 in the first panel, or +0.28 points (-0.57 to +1.13).
It gained 45 and lost 36 in transfer, or +0.50 points (-0.52 to +1.51).
Neither establishes an advantage.
Pressure within a second fell from 1,777 to 1,766 windows and from 1,795 to 1,768.
Being within 1.5 m of the ball is already common at a change of settled control.

## What the pursuer missed

After reviewing the examples we added one descriptive check.
At the first switch in each changed window we compared the pursuer's sight with the completed replay using the same lane geometry.
For simultaneous switches we used the first in the engine's player order.
A teammate was physically in the lane but out of current sight in 367 of 466 windows against the usual opponent (79 percent) and 332 of 444 in transfer (75 percent).
For example, at tick 976 of seed 4008, home-7 was only 0.09 m from the centre line of the lane.
Home-8 had last seen that teammate one observation earlier.
This check ran after the continuations and never supplied player inputs.
It cannot tell us whether that teammate could intercept or whether remembering them would improve play.

## Audit, scoring correction and limits

The simulator is `4cf477e4c002f33519d969471191f8025826baa2`.
The [plan](protocol.md) at `cdb0978` predates simulation and the policy was frozen at `667ea97`.
Review found a pass could leave between the change of control and the next 20 Hz observation.
A synthetic 2.5 m reception counted under the [shared audit](../evaluation/events.ts) but the first evaluator missed it.
We stopped transfer after 225 of 512 fixtures, before inspecting its outcomes.
We had seen the primary results and made no further selection.

[The correction](window.ts) at `26e3e7f` carries just the pending pass and its touches across the event-count boundary into scoring.
The original 44 preliminary and 225 transfer rows reproduced byte for byte.
One of 1,793 primary windows changed.
In seed 4031, away-8 passed at 34.630694 seconds before tick 693 at 34.650 seconds.
Away-7 controlled at 36.533333 seconds, also confirmed directly in the full match audit.
This added a forward pass and an exposure to all three arms with no effect on any paired difference.

All 812 source minutes passed the shared audit and repeated exactly.
The 3,902 unchanged continuations matched the source frames, events and recorded frame hits.
All 2,230 changed continuations repeated, including both alternatives when they changed.
Only the source minutes received the full-minute audit.
There were 811 minutes with rapid contact warnings, 142 with concentrated contacts and ten with slow restarts.
Warnings can overlap.
The post-play visibility check reproduced all prior fields byte for byte.
Large raw replays remain outside the repository.

The simulator has three players per side, no keepers, a small pitch and frequent close contacts.
The transfer opponents varied their support geometry but kept the same player logic.
Before using a rule in live 11v11, retest how a player recognizes the turnover, which teammate can actually intervene and which passing lane is dangerous with multiple runners, a keeper and a longer pitch.
A useful next comparison would separate a recently sighted teammate from a completely unknown position, using the same sensor memory and fresh openings.
No 11v11 effect has been measured.

## Cost

One local Node 26.15.0 process at a time used nice 15 with single-threaded libraries.
The recorded run, including the visibility check, used the following resources on a shared machine.
Each row includes repeat and continuation checks.

| Stage | Minutes | Elapsed seconds | User plus system CPU seconds |
| --- | ---: | ---: | ---: |
| Diagnostic | 12 | 3.35 | 3.23 |
| Validation | 32 | 8.90 | 8.15 |
| Primary | 256 | 59.14 | 56.85 |
| Transfer | 512 | 103.15 | 96.17 |

Earlier runs including the scoring correction also stayed within the registered budgets.
The two earlier complete primary runs used 77.16 and 63.93 seconds elapsed.
The interrupted transfer ran for about 47 seconds without a final CPU reading.
The first complete transfer used 90.76 seconds elapsed.
An independent run from the archived source reproduced the complete report byte for byte.
That verification took 151.86 seconds elapsed and 152.19 CPU seconds including ten tests and nine examples.
No training or deployment took place.

## Reproduce

Use Node 26.15.0 for the recorded comparison.
From the repository root, export the complete study at [`e0ebfc0`](https://github.com/tony-ng-vn/Footbal-Manager/commit/e0ebfc099a8178c1e6b108bc935eb19f681a2213).
Later simulator changes can alter the examples and results.
The archive keeps your current branch in place.

```bash
mkdir -p artifacts/pressing
archive=$(mktemp -d "$PWD/artifacts/pressing/source.XXXXXX")
git archive e0ebfc099a8178c1e6b108bc935eb19f681a2213 | tar -xf - -C "$archive"
cd "$archive"
```

Run the checks and examples from the exported root.
Use the local process supervisor for long runs and keep the panels serial.
The Node programs also work directly on a machine without that supervisor.

```bash
lab=research/small-match/pressing
out=artifacts/pressing
mkdir -p "$out"
export OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 UV_THREADPOOL_SIZE=1
nice -n 15 node --single-threaded --test --test-concurrency=1 "$lab"/*.test.ts
for group in diagnostic validation primary transfer
do
  case "$group" in
    diagnostic) limit=60 ;;
    validation) limit=240 ;;
    primary) limit=1200 ;;
    transfer) limit=2100 ;;
  esac
  ~/.local/bin/agent-process run --name "pressing-$group" --ttl "$limit" -- \
    nice -n 15 node --single-threaded "$lab/study.ts" "$group" > "$out/$group.jsonl" || exit 1
done
nice -n 15 node --single-threaded "$lab/report.ts" "$out" > "$out/results.json"
cmp "$lab/results.json" "$out/results.json"
```

Each JSONL line summarizes one complete minute and its matched windows.
The [report](report.ts) checks the schedule and includes a SHA-256 digest for each full set of rows.
It groups the two sides of a transfer seed together for uncertainty.
No fitted weights, third-party packages or live service are needed to run these files.

To check the TypeScript separately after installing the repository's locked dependencies, run the following command.

```bash
nice -n 15 node --single-threaded node_modules/typescript/bin/tsc --noEmit --strict --skipLibCheck \
  --target ES2023 --module ESNext --moduleResolution Bundler --allowImportingTsExtensions \
  --erasableSyntaxOnly --types node research/small-match/pressing/*.ts
```

## Replay the first gains and losses

Run these commands from the archived study revision above.
The arguments are seed, turnover decision tick and losing side, with 0 for home and 1 for away.
The [replay command](replay.ts) prints the shared belief at the first switch, both instructions and key events for each approach.
Append `--full` to include every frame, contact and eligible decision.

```bash
nice -n 15 node --single-threaded research/small-match/pressing/replay.ts 4000 539 0
nice -n 15 node --single-threaded research/small-match/pressing/replay.ts 4007 1023 1
nice -n 15 node --single-threaded research/small-match/pressing/replay.ts 4003 164 1
nice -n 15 node --single-threaded research/small-match/pressing/replay.ts 4008 976 0
```

- **The team gained a recovery in seed 4000.**
  At tick 549, home-8 saw home-7 outside the lane and last saw home-9 0.30 seconds earlier.
  With the chase, away-9 shot at 29.087 seconds.
  After the switch, away-9 passed and home-7 controlled at 29.275.
- **The team lost a recovery in seed 4007.**
  At tick 1027, away-7 had no teammate in current sight.
  The original chase led to away-7 controlling at 54.367 seconds.
  With the switch, home-8 controlled at 54.008 and the away side never settled the ball in time.
- **The opponent completed a new forward pass in seed 4003.**
  The same pass left home-9 at 8.821 seconds.
  Away-9 switched at tick 177 with only old teammate sightings.
  Home-7 then controlled at 9.917.
  Both branches eventually recovered, which hides this cost if we count only recoveries.
- **The opponent took a new shot in seed 4008.**
  Home-8 last saw home-7 just 0.05 seconds earlier.
  With the switch, away-8 shot at 53.611 seconds and home-8 made powered contact about a millisecond later.
  This counts as an attempt even when the shot is immediately blocked.

The equivalent first gain, loss, forward reception and shot in transfer are also reproducible.

```bash
nice -n 15 node --single-threaded research/small-match/pressing/replay.ts 4411 432 1
nice -n 15 node --single-threaded research/small-match/pressing/replay.ts 4405 366 0
nice -n 15 node --single-threaded research/small-match/pressing/replay.ts 4421 476 0
nice -n 15 node --single-threaded research/small-match/pressing/replay.ts 4408 170 0
```

To inspect the in-flight scoring correction, check the pending strike and the next settled control.

```bash
nice -n 15 node --single-threaded research/small-match/pressing/replay.ts 4031 693 0
```
