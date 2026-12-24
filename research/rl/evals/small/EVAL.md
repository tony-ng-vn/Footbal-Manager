# Small-format evals: does each learned 3v3 policy play better football in the Match Lab?

The 3v3 Match Lab (`/` on the dev server) plays one minute of autonomous 3v3 on a 32 × 22 m pitch with a 4 m goal and no goalkeeper.
This folder scores every learned 3v3 policy from experiments 02 to 08 and follow-up 10 as a football skill, on openings none of them has seen, against the hand-written team, against each other and against a control that only shoots more.
It also defines and tests a `best` 3v3 team.

**Five learned policies beat the hand-written team on fresh openings: the league champion (+1.39 goals a game), pass value (+0.53), off-ball positions (+0.27), gaze (+0.13) and look-around (+0.11, at the edge). Release timing, press or cover and the finisher show no clear difference.
None of them beats a hand-written team that only shoots from anywhere. The champion is level with it on the panel and beats it head to head by +0.63; every other policy loses to it by 0.8 to 1.4 goals a game.
The one skill that clearly survives that control is look-around's: players strike with 1.91 of 2 teammates freshly seen, against 1.33 for the hand-written team and 1.01 for the control.
`best` is the league champion: nothing stacked on it helped.**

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

## Results

Every final was scored once, after the Expectation, Amendment 1 and the frozen `best` were pushed.
Numbers come from [results/panel.json](results/panel.json), [results/long.json](results/long.json), [ladder.json](ladder.json) and [results/leg.json](results/leg.json), written by [evals.ts](evals.ts). [results.json](results.json) restates them in the campaign's shared format.
In all, 14,519 games and 1.3 CPU hours in this group's resumable store.

### Evaluation 1: each policy against the hand-written team

256 openings (1,122,000,000 to 1,122,000,255), opening *i* against held-out team *i* mod 5, both sides, 512 one-minute games per arm. Goal difference per game, paired on the same games.

| Policy | Hand-written | Policy | Paired difference | Normal 95% | Bootstrap 95% | Openings gained / equal / lost | Verdict | Registered |
| --- | ---: | ---: | ---: | --- | --- | --- | --- | --- |
| 08 League champion = `best` | −0.021 | +1.369 | **+1.391** | +1.287 to +1.495 | +1.285 to +1.488 | 234 / 15 / 7 | win | win, +1.47 (+1.38 to +1.56) |
| Shoot from anywhere (control) | −0.021 | +1.342 | **+1.363** | +1.259 to +1.467 | +1.264 to +1.469 | 233 / 17 / 6 | win | win, about +1.3 |
| 02 Pass value | −0.021 | +0.506 | **+0.527** | +0.423 to +0.631 | +0.426 to +0.631 | 167 / 46 / 43 | win | win, +0.54 (+0.45 to +0.60), with more contact |
| 05 Off-ball positions | −0.021 | +0.244 | **+0.266** | +0.170 to +0.361 | +0.162 to +0.361 | 130 / 61 / 65 | win | win, +0.21 (+0.13 to +0.28) |
| 06 Gaze | −0.021 | +0.111 | **+0.133** | +0.029 to +0.237 | +0.031 to +0.234 | 118 / 51 / 87 | win | win, +0.15 to +0.20 |
| 10 Look around | −0.021 | +0.086 | **+0.107** | +0.003 to +0.212 | +0.004 to +0.205 | 108 / 56 / 92 | win, at the edge | 0 to +0.11, likely no clear difference |
| 07 Finisher, game motor | −0.021 | +0.061 | **+0.082** | −0.010 to +0.174 | −0.008 to +0.174 | 109 / 64 / 83 | no clear difference | no clear difference, 0 to +0.08 |
| 03 Release timing | −0.021 | −0.029 | **−0.008** | −0.069 to +0.053 | −0.066 to +0.051 | 62 / 122 / 72 | no clear difference | no clear difference, about −0.05 |
| 04 Press or cover | −0.021 | −0.043 | **−0.021** | −0.082 to +0.039 | −0.082 to +0.039 | 62 / 123 / 71 | no clear difference | no clear difference, about 0.00 |

Every verdict matches the registration except look-around's, and every estimate lands inside or next to its registered range.
Look-around was registered as likely no clear difference. Its lower bound is +0.003: a win by the rule, the weakest one here, and it does not hold up in evaluations 2 and 3 (below).

**Skill measures.** "Shown" means the interval excludes zero in the skill's direction.

| Policy | Skill measure | Hand-written | Policy | Difference (95%) | Shown? |
| --- | --- | ---: | ---: | --- | --- |
| 02 Pass value | shots per game | 2.47 | 5.90 | +3.43 (+3.13 to +3.72) | yes |
| 02 Pass value | passes per game | 7.56 | 4.84 | −2.72 (−2.99 to −2.45) | yes: passes less |
| 03 Release timing | release decisions held | 0% | 30.4% | +30.4 pts (+28.3 to +32.5) | yes, it holds |
| 03 Release timing | passes and carries lost after the release | 27.6% | 28.1% | +0.5 pts (−0.6 to +1.5) | no |
| 04 Press or cover | turnovers won back within 5 s | 49.7% | 49.9% | +0.2 pts (−1.8 to +2.2) | no |
| 05 Off-ball positions | goals conceded per game | 0.478 | 0.309 | −0.170 (−0.235 to −0.105) | yes |
| 05 Off-ball positions | shots conceded per game | 2.53 | 1.96 | −0.57 (−0.83 to −0.32) | yes |
| 05 Off-ball positions | team centroid along attack | −2.13 m | −0.44 m | +1.69 m (+1.34 to +2.04) | yes: higher line |
| 05 Off-ball positions | rearmost player along attack | −6.01 m | −4.45 m | +1.56 m (+1.23 to +1.90) | yes |
| 06 Gaze | teammate sightings fresh (under 0.6 s) | 84.8% | 72.5% | −12.3 pts (−12.7 to −12.0) | the opposite: sees less |
| 06 Gaze | fresh teammates when striking, of 2 | 1.335 | 1.310 | −0.025 (−0.056 to +0.005) | no |
| 06 Gaze | direct receptions per game | 2.04 | 1.84 | −0.20 (−0.36 to −0.04) | the opposite |
| 07 Finisher | goals per shot | 18.5% | 17.5% | −1.0 pts (−3.7 to +1.7) | no |
| 08 Champion | mean shot distance | 10.4 m | 13.7 m | +3.3 m (+2.9 to +3.7) | yes: shoots from range |
| 10 Look around | fresh teammates when striking, of 2 | 1.335 | 1.911 | +0.576 (+0.550 to +0.601) | yes |
| 10 Look around | direct receptions per game | 2.04 | 1.93 | −0.11 (−0.26 to +0.05) | no |

Shot distance quantiles (all shots, metres from the goal centre): hand-written 5.9 / 9.8 / 13.5 (10th / 50th / 90th percentile), shoot from anywhere 6.6 / 12.6 / 18.7, champion 7.0 / 13.1 / 20.4.

**Exploit flags**, per game on the same games.

| Policy | Contact bursts | Difference (95%) | Concentrated-contact games | Difference (95%) | Repeat strikes | Furthest outside | Label by the registered rule |
| --- | ---: | --- | ---: | --- | ---: | ---: | --- |
| Hand-written | 6.57 | | 8.2% | | 0 | 1.43 m | |
| Shoot from anywhere | 10.81 | +4.24 (+3.14 to +5.34) | 26.4% | +18.2 pts (+13.5 to +22.8) | 0 | 1.45 m | with more contact |
| 02 Pass value | 6.39 | −0.18 (−0.77 to +0.42) | 14.1% | +5.9 pts (+2.2 to +9.5) | 0 | 1.44 m | with more contact |
| 03 Release timing | 7.16 | +0.59 (+0.18 to +1.01) | 11.1% | +2.9 pts (+0.0 to +5.9) | 0 | 1.19 m | no gain to label; more bursts |
| 04 Press or cover | 6.60 | +0.03 (−0.34 to +0.40) | 8.2% | 0.0 pts (−2.1 to +2.1) | 0 | 1.07 m | |
| 05 Off-ball positions | 7.18 | +0.61 (+0.05 to +1.17) | 9.8% | +1.6 pts (−1.9 to +5.1) | 0 | 1.38 m | with more contact |
| 06 Gaze | 6.60 | +0.03 (−0.56 to +0.62) | 8.2% | 0.0 pts (−3.2 to +3.2) | 2 | 1.50 m | |
| 07 Finisher | 5.73 | −0.84 (−1.29 to −0.38) | 8.0% | −0.2 pts (−3.4 to +3.0) | 0 | 1.27 m | fewer bursts |
| 08 Champion = `best` | 9.55 | +2.98 (+2.00 to +3.96) | 41.6% | +33.4 pts (+28.6 to +38.2) | 0 | 1.34 m | **exploit**: concentrated games exceed the control's by +15.2 pts (+9.2 to +21.3) |
| 10 Look around | 6.67 | +0.10 (−0.47 to +0.67) | 11.1% | +2.9 pts (−0.6 to +6.5) | 1 | 1.40 m | |

The champion's label comes from concentration, not from bursts (its bursts are below the control's: −1.26, −2.59 to +0.06) or repeat strikes (none).
A check on 60 development games ([contacts.ts](contacts.ts): openings 1,120,000,000 to 1,120,000,029, both sides, against the held-out team) shows what is concentrated. The champion's busiest player takes 75% of the team's contacts on average, against 69% for the control and 56% for the hand-written team. The team makes about as many contacts as the control (90 a game against 93; hand-written 66).
On the panel it holds the ball 40% of the time, makes 0.5 passes a game, and its rearmost player stands 7.6 m behind halfway, against 2.7 m for the control and 6.0 m for the hand-written team.
It reads as a style, one player carrying and shooting while two wait deep, rather than a contact trick. But it concentrates play more than shooting more does, so the label stands until someone watches the clips.

### Evaluation 2: five-minute games

40 openings (1,123,000,000 to 1,123,000,039), held-out team *i* mod 5, both sides, 80 five-minute games per arm. Goal difference per minute against the hand-written arm.

| Policy | Edge per minute | 95% | Minute 1 | 2 | 3 | 4 | 5 | Minutes 4–5 minus minute 1 (95%) | Reading |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| 08 Champion = `best` | +1.157 | +1.021 to +1.294 | +1.30 | +1.06 | +1.10 | +1.06 | +1.26 | −0.14 (−0.43 to +0.15) | holds |
| Shoot from anywhere | +1.083 | +0.963 to +1.202 | +1.48 | +0.91 | +1.09 | +0.81 | +1.12 | −0.51 (−0.81 to −0.20) | decays |
| 02 Pass value | +0.393 | +0.259 to +0.526 | +0.39 | +0.33 | +0.50 | +0.25 | +0.50 | −0.01 (−0.32 to +0.30) | holds |
| 05 Off-ball positions | +0.220 | +0.104 to +0.336 | +0.26 | +0.17 | +0.21 | +0.07 | +0.38 | −0.04 (−0.37 to +0.30) | holds |
| 06 Gaze | +0.163 | +0.035 to +0.290 | +0.34 | +0.21 | +0.15 | +0.05 | +0.06 | −0.28 (−0.52 to −0.04) | decays |
| 07 Finisher | +0.045 | −0.070 to +0.160 | +0.00 | +0.04 | +0.16 | −0.09 | +0.11 | +0.01 (−0.26 to +0.29) | holds |
| 03 Release timing | −0.062 | −0.172 to +0.047 | −0.01 | −0.10 | −0.05 | −0.23 | +0.07 | −0.06 (−0.27 to +0.15) | holds |
| 04 Press or cover | −0.085 | −0.181 to +0.011 | −0.07 | −0.11 | −0.06 | −0.15 | −0.03 | −0.01 (−0.26 to +0.23) | holds |
| 10 Look around | +0.000 | −0.150 to +0.150 | −0.04 | +0.01 | +0.09 | −0.10 | +0.04 | +0.01 (−0.29 to +0.30) | holds, at zero |

- The champion, pass value and off-ball positions keep their edge for five minutes, as registered.
- Two edges decay, against the registered expectation. Shoot from anywhere is worth +1.48 in the first minute, which opens with a kickoff, and about +1.0 after. Gaze falls from +0.34 to +0.06. Something about the opening minute, most likely the kickoff, carries part of both gains.
- Look-around's one-minute win does not show in five-minute games, even in their first minute.
- No arm's contact bursts drift between minute 1 and minutes 4–5. Concentrated-contact games almost vanish in five-minute games (1 of 80 for the champion): over five minutes the busiest player rarely keeps more than 75% of the team's contacts.

### Evaluation 3: cross-play league

Round robin of 10 teams (`best` is the champion, so one entry stands for both), 48 openings (1,124,000,000 to 1,124,000,047), both sides, 4,320 one-minute games (5,280 in Amendment 1, which counted `best` as its own entry), plus 48 games of hand-written against itself for the clips. Elo by `fitElo` and the 300-resample bootstrap of `core/ladder.ts`, hand-written at 1000. [ladder.json](ladder.json) has every pair.

| Team | Elo | 95% interval | Won / drawn / lost | Goals for / against | Showcase ladder |
| --- | ---: | --- | --- | --- | ---: |
| 08 League champion = `best` | 1505 | 1471 to 1544 | 709 / 137 / 18 | 1286 / 134 | 1545 |
| Shoot from anywhere | 1428 | 1396 to 1464 | 664 / 136 / 64 | 1364 / 324 | 1411 |
| 02 Pass value | 1145 | 1109 to 1179 | 348 / 263 / 253 | 589 / 500 | 1137 |
| 06 Gaze | 1056 | 1029 to 1084 | 187 / 380 / 297 | 331 / 558 | 1044 |
| 05 Off-ball positions | 1054 | 1026 to 1089 | 187 / 375 / 302 | 359 / 561 | 1077 |
| 10 Look around | 1010 | 984 to 1041 | 158 / 332 / 374 | 258 / 623 | |
| 04 Press or cover | 1008 | 992 to 1022 | 157 / 328 / 379 | 337 / 697 | 993 |
| 07 Finisher | 1008 | 975 to 1043 | 174 / 294 / 396 | 336 / 680 | |
| Hand-written | 1000 | anchor | 151 / 320 / 393 | 330 / 710 | 1000 |
| 03 Release timing | 992 | 976 to 1009 | 152 / 301 / 411 | 336 / 739 | 964 |

**The league agrees with the showcase** by the registered rule. Every shared entry is within 60 Elo of its showcase value; the largest gap is the champion's, 40 lower. The order is the same except two swaps of overlapping intervals: gaze and off-ball, and press or cover and hand-written.
Head to head against the hand-written team, goals a game: champion +1.51, control +1.45, pass value +0.54, off-ball +0.26, gaze +0.18 (each interval above zero); press or cover +0.04, release timing +0.01, the finisher 0.00 and look-around −0.03 (each across zero).

### Evaluation 4: the `best` stack

`best` is the league champion unchanged (Selection result above).
By the registered win rule it is not a win: `best` minus the champion is zero by construction. The champion is reported as the best 3v3 team.

| The champion minus | Against the held-out panel (95%) | Openings gained / equal / lost | Head to head, goals a game (95%) | Won / drawn / lost |
| --- | --- | --- | --- | --- |
| 05 Off-ball positions | +1.125 (+1.034 to +1.216) | 231 / 21 / 4 | +1.36 (+1.20 to +1.53) | 80 / 15 / 1 |
| 07 Finisher | +1.309 (+1.197 to +1.421) | 231 / 16 / 9 | +1.55 (+1.39 to +1.72) | 88 / 8 / 0 |
| 06 Gaze | +1.258 (+1.152 to +1.363) | 225 / 21 / 10 | +1.32 (+1.17 to +1.48) | 75 / 20 / 1 |
| 10 Look around | +1.283 (+1.175 to +1.391) | 225 / 18 / 13 | +1.34 (+1.18 to +1.51) | 79 / 17 / 0 |
| 02 Pass value | +0.863 (+0.759 to +0.967) | 198 / 36 / 22 | +1.15 (+0.97 to +1.33) | 72 / 21 / 3 |
| Shoot from anywhere | +0.027 (−0.075 to +0.130) | 96 / 68 / 92 | +0.63 (+0.50 to +0.75) | 55 / 29 / 12 |

The champion beats every component, by 0.86 to 1.31 goals a game on the panel and 1.15 to 1.55 head to head.
On selection seeds, adding the finisher to it cost −0.145 goals a game (−0.232 to −0.059). The finisher was trained on chances 8 to 20 m from a full-size goal with a keeper; the 3v3 goal is 4 m wide and empty. Why it hurts the champion was not investigated.

### Evaluation 5: the shoot-more control

Every policy minus the shoot-from-anywhere arm, on the games of evaluation 1.

| Policy | Goal difference against the control (95%) | Verdict |
| --- | --- | --- |
| 08 Champion = `best` | +0.027 (−0.075 to +0.130) | no clear difference; +0.63 head to head |
| 02 Pass value | −0.836 (−0.935 to −0.737) | loss |
| 05 Off-ball positions | −1.098 (−1.187 to −1.008) | loss |
| 06 Gaze | −1.230 (−1.336 to −1.125) | loss |
| 10 Look around | −1.256 (−1.365 to −1.146) | loss |
| 07 Finisher | −1.281 (−1.392 to −1.170) | loss |
| 03 Release timing | −1.371 (−1.472 to −1.271) | loss |
| 04 Press or cover | −1.385 (−1.490 to −1.279) | loss |

**No policy beats shooting more on goals.** The champion is level with it on the panel. As registered, everything else is below it.

Skills, policy minus control on its own measure. The registered rule asks only that this difference lies in the skill's direction. Read literally, it also credits measures the policy never improved over the hand-written team, so a second column asks for both.

| Policy | Skill measure | Policy | Control | Policy minus control (95%) | Registered rule | Also gained over hand-written? |
| --- | --- | ---: | ---: | --- | --- | --- |
| 02 Pass value | shots per game | 5.90 | 9.91 | −4.01 (−4.30 to −3.72) | does not survive | yes, so the gain is a weaker "shoot more" |
| 02 Pass value | shot share of shots and passes | 55% | 93% | −38 pts | does not survive | yes |
| 03 Release timing | release decisions held | 30.4% | 0% | +30.4 pts | survives, trivially | yes, trivially; goals unchanged |
| 03 Release timing | lost after the release | 28.1% | 34.0% | −5.9 pts (−10.5 to −1.3) | survives | no |
| 04 Press or cover | won back within 5 s | 49.9% | 45.5% | +4.4 pts (+0.6 to +8.2) | survives | no |
| 05 Off-ball positions | goals conceded per game | 0.309 | 0.219 | +0.090 (+0.033 to +0.147) | does not survive | yes |
| 05 Off-ball positions | shots conceded per game | 1.96 | 0.71 | +1.24 (+1.04 to +1.45) | does not survive | yes |
| 05 Off-ball positions | team centroid along attack | −0.44 m | +1.39 m | −1.83 m (−2.16 to −1.49) | does not survive | yes |
| 06 Gaze | fresh teammates when striking | 1.31 | 1.01 | +0.30 (+0.27 to +0.33) | survives | no, it fell |
| 06 Gaze | direct receptions per game | 1.84 | 0.28 | +1.55 (+1.44 to +1.67) | survives | no, it fell |
| 07 Finisher | goals per shot | 17.5% | 15.8% | +1.8 pts (−0.3 to +3.8) | no verdict, as registered | no |
| 08 Champion | mean shot distance | 13.7 m | 12.9 m | +0.8 m (+0.5 to +1.1) | no direction | it shoots from slightly further than the control |
| 10 Look around | fresh teammates when striking | 1.91 | 1.01 | +0.90 (+0.88 to +0.93) | **survives** | **yes** |
| 10 Look around | direct receptions per game | 1.93 | 0.28 | +1.65 (+1.52 to +1.77) | survives | no |

- **Turns out to be "shoot more":** 02's pass/shot mix, as registered. The champion shoots almost as often as the control (9.6 shots a game against 9.9) and is level with it. 06's gaze, as registered: its goals came with seeing teammates less and making 2.1 fewer passes a game.
- **Survives:** 10's fresh teammates when striking, the only skill that both improved over the hand-written team and stays clear of the control. It has not turned into goals that hold up (evaluations 2 and 3).
- **Unexpected:** 05's defending does not survive. A team that shoots at once concedes even fewer goals (0.22 a game) and shots (0.71), most likely because its shots hand the ball back far from its own goal. 05's gain is not a weaker "shoot more", though: it passes slightly more (+0.44 a game) and shoots only a little more (+0.27) than the hand-written team. On this pitch, conceding less is something shooting more also buys.
- 03's and 04's "survivals" are measures they never improved over the hand-written team; the control simply rarely passes and loses the ball differently.

### Check: experiment 07's legal-leg transfer on fresh openings

200 openings (1,125,000,000 to 1,125,000,199), 600 games, every player on the research leg limit, 07's own design.
The learned side gains **+0.060 goals a game (−0.021 to +0.141)**: no clear difference, against 07's +0.08 (+0.05 to +0.12) on 1,000 openings. The estimate is close, so this reads as too few openings rather than a contradiction (73 openings gained, 68 equal, 59 lost). Conversion 16.4% against 14.8%, contact bursts 15% lower.
In the game's own motor, with no leg limit, the finisher is +0.082 (−0.010 to +0.174) in evaluation 1 and 1008 Elo in the league: no clear difference either way.

### Clips

[clips.json](clips.json) holds 20 moments chosen by the registered rule from the league's per-opening data. They cover the policies with a win in evaluation 1: shoot from anywhere, 02, 03 (on its skill), 05, 06, 08 (= `best`) and 10. Each gets a best case and a typical opening, and every one but the control also gets a failure, since each loses to the control, is level with it or turned out to be "shoot more".
Each right half is the policy against `hand-written` from one side. Each left half is `hand-written` against itself on the same opening. Presets are the shared names. `homeSpec` and `awaySpec` give the research spec of each side.
03's best case and typical opening are picked on releases held, and its failure on goal difference. All three moments fall back to the first goal or shot of the game, because a held release has no timestamp in the per-opening data. The champion's failure has no unmatched goal and uses the same fallback. Gaze's typical opening has no goal or shot at all, so it shows the middle of the minute.
10's clips show goals, not direct receptions, because its win was on goal difference.
The game's presets replay research exactly (`tests/learned.test.ts` plays every 3v3 preset, `best` included, against the research harness), so these seeds and windows show the same play in the Match Lab.

### Checks and caveats

- **Identity.** [check.ts](check.ts): this runner and `core/arena.ts` give the same score, metrics and flags on 36 development games over every non-finisher policy. On six of 07's own transfer openings, 07's `transfer.ts` and this runner agree on goals, conceded goals and bursts.
- **A source change mid-run.** Upstream commit 29984794 changed `src/eleven/` while the finals ran, which moved this group's store to a new fingerprint for evaluation 2 and the 07 check. [recheck.ts](recheck.ts) replays 60 stored final games (every policy, both sides) under the new sources: 60 of 60 identical. 3v3 reads only `sideline` from that file, and it did not change.
- **Fewer games than first registered** (Amendment 1). The machine was throttled during registration. Evaluation 1 has 512 games per arm instead of 2,560. Look-around's win and the finisher's null are the results most likely to move with more games.
- **Watching.** The protocol asks for three gained and three lost openings to be watched before a number is believed. This group cannot render; the capture agent films [clips.json](clips.json). The exploit label on the champion in particular should be checked on video.

### Files

- [EVAL.md](EVAL.md): this report. [results.json](results.json), [ladder.json](ladder.json), [clips.json](clips.json): the shared formats.
- [results/](results): every probe, interval, per-opponent row and flag. [selection.json](selection.json): the `best` stack's steps. [specs/](specs): the frozen `best`, the finisher and the hand-written specs.
- [game.ts](game.ts), [pool.ts](pool.ts), [worker.ts](worker.ts), [lib.ts](lib.ts), [select.ts](select.ts), [evals.ts](evals.ts), [report.ts](report.ts), [check.ts](check.ts), [recheck.ts](recheck.ts), [contacts.ts](contacts.ts): the scripts. `node research/rl/evals/small/evals.ts panel|league|long|leg` then `report.ts` rebuilds everything from the resumable store under `artifacts/rl-evals/evals-small/`.
- `src/learned/presets/3v3/best.json`: the `best` preset for the Match Lab, generated from [specs/best.json](specs/best.json).
