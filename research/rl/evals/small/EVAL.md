# Small-format evals: does each learned 3v3 policy play better football in the Match Lab?

The 3v3 Match Lab (`/` on the dev server) plays one minute of autonomous 3v3 on a 32 × 22 m pitch with a 4 m goal and no goalkeeper.
This folder scores every learned 3v3 policy from experiments 02 to 08 and follow-up 10 as a football skill, on openings none of them has seen, against the hand-written team, against each other and against a control that only shoots more.
It also defines and tests a `best` 3v3 team.

## Expectation

Registered and pushed before any final game was played.
Only development seeds (1,120,000,000 onward) had been played: an identity check, a speed check and four peeks per policy at the probes below.

### Amendment 1: compute, before any final game

Written after the selection run had started and before any game on a final seed.
The laptop is shared by six agents, a renderer and a game, and the kernel is throttling it: the two workers run at 0.6 to 0.8 one-minute games a second, not the 27 planned.
The registered design would take about 20 hours. Every rule, metric, expectation and seed range above stays. Only the number of games changes:

| Evaluation | Registered | Amended |
| --- | --- | --- |
| 1 and 5 | 256 openings, each against all five held-out teams, both sides: 2,560 games per arm | The same 256 openings, opening *i* against held-out team *i* mod 5, both sides: 512 games per arm, 5,632 in all. Each held-out team meets 51 or 52 openings |
| 2 | 100 openings | Openings 1,123,000,000 to 1,123,000,039 (40), 80 five-minute games per arm |
| 3 | 128 openings | Openings 1,124,000,000 to 1,124,000,047 (48), 5,280 games |
| 07 check | 300 openings | Openings 1,125,000,000 to 1,125,000,199 (200), 600 games |
| Selection of `best` | 64 openings against all five | Unchanged |
| Clips | League openings 1,124,000,000 to 1,124,000,127 | The 48 league openings |

Intervals in evaluation 1 will be about twice as wide as registered: an effect near +0.1 goals per game, such as 10's lead or the finisher's, may well end as no clear difference for lack of games, and the report will say so.

### What is compared

| Preset | Policy | Frozen spec | Hook it changes | Skill measure |
| --- | --- | --- | --- | --- |
| `hand-written` | The game's own 3v3 team | [specs/hand-written.json](specs/hand-written.json) | none | none |
| `pass-value` | 02, learned pass and shot values | `experiments/02-pass-choice-value/specs/final.json` | value | Pass/shot mix: shots and passes per game |
| `release-timing` | 03, learned release timing | `experiments/03-release-timing-ppo/specs/final.json` | release | Share of release decisions held, and the share of own passes and carries whose next control is the opponent's |
| `press-or-cover` | 04, learned press or cover | `experiments/04-press-or-cover/specs/final.json` | closeDown | Share of settled turnovers won back within 5 s |
| `offball` | 05, learned off-ball positions | `experiments/05-offball-mappo/specs/final.json` | support | Goals and shots conceded per game, line height |
| `gaze` | 06, learned gaze | `experiments/06-learned-gaze/specs/final.json` | attention | Fresh teammates in the striker's belief when he strikes, direct receptions |
| `finisher` | 07, learned finish, moved into 3v3 | [specs/finisher.json](specs/finisher.json) (`weights/final-legal.json`) | the player's own request while his plan is a shot at goal | Shot conversion: goals per shot |
| `league-champion` | 08, self-play league champion | `experiments/08-selfplay-league/specs/final.json` | support, value, release | Shot distance distribution |
| `look-around` | 10, the brain's `lookAround` option | `experiments/10-scan-rule/specs/around3.json` | gaze option | Direct receptions per game |
| `shoot-from-anywhere` | Showcase control: the hand-written team with only the shot range gene of 08 at +20 m | `showcase/specs/shoot-from-anywhere.json` | value | Shots per game |
| `best` | The stack defined by the rule below | `specs/best.json`, frozen before any final | see rule | Goal difference |

The finisher wraps the whole brain, so the shared core cannot play it. [game.ts](game.ts) builds every team exactly as `core/arena.ts` does and adds the finisher with experiment 07's own `learned()` wrapper.
[check.ts](check.ts) shows the same score, metrics and flags as `core/arena.ts` on 36 development games over every other policy, and experiment 07's `transfer.ts` and this runner give the same goals, conceded goals and contact bursts on six of 07's own transfer openings (a reproduction check).
The finisher plays the game's motor, which has no leg-speed limit. Experiment 07 trained and transferred it with a research leg limit on every player. That setting is replayed separately as a check (below).

### Probes (read-only, defined in [game.ts](game.ts))

- **Held release.** Every call of a team's `release` hook, and those that do not return `go`. Teams without the hook never hold.
- **Lost after a release.** An own pass or carry strike whose next control, before any stoppage, is the opponent's.
- **Won back within 5 s.** A settled turnover (the shared possession tracker's definition) opens a window. It is won back if the losing team takes control within 5 s with no stoppage in between.
- **Line height.** Over live ticks, the team's mean position along its attack and its rearmost player's, in metres from halfway.
- **Fresh teammates when deciding.** At each own pass, shot or carry strike, how many of the striker's two teammates his belief saw within the last 0.6 s, the window the hand-written passer uses. Also the share over every player-tick.
- **Shot distance.** Distance from the attacked goal's centre at each shot strike.
- **Exploit flags.** From `core/metrics.ts`: contact bursts per game and games with concentrated contacts, plus repeat strikes and the furthest distance outside.

### Statistics and the win rule

Every comparison is paired: the two arms meet the same opponent on the same opening from both sides, the two sides are averaged, and the interval is clustered by opening, using `core/stats.ts` (normal 95% interval and percentile bootstrap).
A **win** needs both intervals above zero, a **loss** both below, anything else is **no clear difference**.
Ratios (conversion, won back, held, lost after release, fresh at decision) are compared as the ratio of pooled sums per arm, with a bootstrap over openings. Shot distance is compared on per-opening mean distance.
A goal gain is labelled **with more contact** when the policy's contact bursts per game or concentrated-contact games exceed the hand-written arm's with the paired interval above zero. It is labelled an **exploit** if the contact also exceeds the shoot-from-anywhere arm's, that is, more than shooting more explains.

### Seeds (evals-small block 1,120,000,000 to 1,129,999,999)

| Use | Seeds |
| --- | --- |
| Development, identity and speed checks | 1,120,000,000 onward |
| Selection of the `best` stack | 1,121,000,000 to 1,121,000,063 |
| Evaluations 1 and 5: against the held-out panel, one minute | 1,122,000,000 to 1,122,000,255 |
| Evaluation 2: five-minute games | 1,123,000,000 to 1,123,000,099 |
| Evaluation 3: round-robin league, one minute | 1,124,000,000 to 1,124,000,127 |
| Check: experiment 07's legal-leg transfer | 1,125,000,000 to 1,125,000,299 |

### Evaluation 1: each policy against the hand-written team

- **Design.** 256 openings, each against all five held-out teams of `core/plans.ts` (compact, stretched, intermediate, unfamiliar, track-ball), from both sides: 2,560 games per arm, one shared hand-written arm.
- **Metric.** Goal difference per one-minute game, policy minus hand-written, pooled over the panel. Reported beside it: each policy's skill measure, per-opponent rows and the exploit flags.
- **Expected, from the experiments and their re-runs.**

| Policy | Goal difference per game | Skill measure |
| --- | --- | --- |
| 02 Pass value | Win, +0.54 (+0.45 to +0.60) | About +3.2 shots and −2.6 passes a game; concentrated-contact games up about half: "with more contact" |
| 03 Release timing | No clear difference, about −0.05 | About 28% of release decisions held; slightly more lost after a release |
| 04 Press or cover | No clear difference, about 0.00 | Won back within 5 s unchanged (±1 point) |
| 05 Off-ball positions | Win, +0.21 (+0.13 to +0.28) | About −0.14 goals and −0.5 shots conceded a game; line about 1 to 2 m higher |
| 06 Gaze | Win, +0.15 to +0.20 | Fewer fresh teammates when deciding; direct receptions down about 0.3 a game |
| 07 Finisher, game motor | No clear difference, 0 to +0.08 | Conversion up a few points if anything |
| 08 League champion | Win, +1.47 (+1.38 to +1.56) | Mean shot distance several metres further out |
| 10 Look around | The +0.11 lead replicates weakly: 0 to +0.11, likely no clear difference | Direct receptions up about +0.1 a game; more fresh teammates when deciding |
| Shoot from anywhere | Win, about +1.3 | Shots several times the hand-written team's |

### Evaluation 2: five-minute games

- **Design.** 100 openings. Opening *i* meets held-out team *i* mod 5 from both sides. Every arm of evaluation 1 plays the same five-minute games: 200 games per arm.
- **Metric.** Goal difference per minute over the five minutes, paired against the hand-written arm. Decay: the per-minute edge in minutes 4 and 5 minus the edge in minute 1, paired by opening. Drift: the same for contact bursts per minute.
- **Expected.** Nothing in the game tires, adapts or keeps score, so every edge holds: the per-minute edge stays within the interval of evaluation 1 and the late-minus-early difference has an interval that includes zero. No exploit drift.
- **Rule.** "Holds" when the late-minus-early interval includes zero, "decays" when it lies below zero, "grows" when above.

### Evaluation 3: cross-play league

- **Design.** Round robin among `hand-written`, `shoot-from-anywhere`, the eight learned policies and `best`: 11 teams, 55 pairs, 128 openings from both sides, 14,080 one-minute games.
  Hand-written against itself is also played on these openings, for clips.
- **Metric.** Elo from `fitElo` in `core/ladder.ts`, draws as half a win, hand-written anchored at 1000, 95% intervals from 300 resamples of openings, as `core/ladder.ts` computes them. Head-to-head goal difference per pair with a clustered interval.
- **Expected.** The showcase ladder's order: champion (1545) above shoot-from-anywhere (1411) above pass value (1137), off-ball (1077), gaze (1044), hand-written (1000), press or cover (993), release timing (964). Each shared entry within 60 Elo of its showcase value. `best` at or above the champion. Finisher and look-around between 1000 and 1100.
- **Rule.** The league agrees with the showcase if the order of the eight shared entries is the same up to swaps of entries whose intervals overlap, and every shared entry is within 60 Elo.

### Evaluation 4: the `best` 3v3 stack

- **Rule, fixed now.** Each decision gets at most one owner, taken from the experiments' winners.
  - On-ball values, release and pressing: 08's genes. 02 changes the same value hook and its gain is the same shooting, so it is out. 03 and 04 were no clear difference in their experiments, so they are out.
  - Off-ball positions: either 08's own off-ball genes or 05's learned positions on the hand-written support with 08's on-ball genes. Never both, which would correct one choice twice.
  - Shot execution: 07's finisher, which no other policy touches.
  - Gaze: none, 06's learned gaze, or 10's `lookAround`. At most one.
- **Selection, greedy, on selection seeds only.** 64 openings against the five held-out teams from both sides, goal difference per game, paired against the current stack on the same games.
  1. Start from the champion.
  2. Try 05's positions in place of 08's off-ball genes.
  3. Try adding the finisher.
  4. Try 06's gaze and 10's `lookAround`. Take the one with the larger mean.

  A step is kept only if its paired mean gain is larger than its standard error. The result is frozen as `specs/best.json` and committed before any final game.
- **Tests, on the final games of evaluations 1 and 3.** `best` minus each component alone and minus the champion against the held-out panel, paired. Head to head against each component and the champion from the league.
- **Expected.** Against the champion, +0.00 to +0.15 goals per game on the panel and level to +0.2 head to head. It beats every component other than the champion by a margin close to the champion's.
- **Win.** `best` minus champion has both intervals above zero on the panel, and head to head against the champion has both intervals above zero. Otherwise the champion is reported as the best 3v3 team and the stack as what it is.

- **Selection result, written before any final game** ([selection.json](selection.json), 3,200 games on selection seeds 1,121,000,000 to 1,121,000,063). No step passed the rule, so **`best` is the league champion unchanged** ([specs/best.json](specs/best.json)).

  | Step | Tried on top of the current stack | Paired gain per game | Standard error | 95% interval | Kept |
  | --- | --- | ---: | ---: | --- | --- |
  | Positions | 05's positions with 08's on-ball genes, in place of 08's off-ball genes | −0.025 | 0.044 | −0.112 to +0.062 | no |
  | Finisher | 07's finisher | −0.145 | 0.044 | −0.232 to −0.059 | no |
  | Gaze | 10's `lookAround` | +0.008 | 0.047 | −0.084 to +0.099 | no |
  | Gaze | 06's gaze | −0.064 | 0.042 | −0.146 to +0.018 | no |

  Because `best` plays exactly the champion's games, the tests reduce: `best` minus the champion is zero by construction, the finals play it once under the champion's spec, and the league keeps one entry for both.
  The four comparisons of evaluation 4 are then the champion against each component alone, on the final games.

### Evaluation 5: the shoot-more control

- **Design.** The shoot-from-anywhere arm of evaluation 1 replaces the hand-written arm: every policy minus the control on the same 2,560 games. Head to head against the control from the league.
- **Rule.** A policy **beats shooting more** when its paired goal difference against the control has both intervals above zero. Its **skill survives** when the policy minus the control on its own skill measure has both intervals in the registered direction (for 08, shot distance, the comparison has no direction: the control already shoots from range, and the report says how close the two are).
- **Expected.** Only the champion and `best` beat shooting more on goals. Everything else is below the control, because 3v3 has no keeper. Skills expected to survive: 05's fewer goals conceded, 10's direct receptions and fresh teammates, 03's held releases (trivially). Expected to turn out to be "shoot more": 02's pass/shot mix and 06's gaze, whose gain came with seeing teammates less. 07's conversion cannot be compared fairly, because the control's shots come from further out; it is reported without a verdict.

### Check: experiment 07's legal-leg transfer, replayed on fresh seeds

300 openings, experiment 07's own design: per opening, the learned side from both ends against a hand-written side, minus two hand-written sides on the same opening, every player on the research leg limit. Expected: +0.08 goals per game (+0.05 to +0.12) replicates with the interval above zero.

### Clips

- **Source.** League openings 1,124,000,000 to 1,124,000,127. The right half is the policy against `hand-written` from one side. The left half is `hand-written` against itself on the same opening.
- **Which policies.** Every policy with a win in evaluation 1, on goals or on its skill measure.
- **Which openings.** Per opening and side, the policy's paired gain over the left game: goal difference for a goal win, the skill measure for a skill-only win. `best-case` is the largest gain, `typical` the opening closest to the median gain, `failure` the smallest, added where a loss or a "shoot more" verdict needs showing. Ties go to the lowest seed, then home before away.
- **Which moment.** The first event of the clip metric in the right game with no match within 1.5 s in the left game: a goal for goal difference, a goal conceded in the left game for 05, a direct reception for 10. The window is 8 s before it to 2 s after, inside the minute, with slow motion on the last 2 s before it at one third speed.
