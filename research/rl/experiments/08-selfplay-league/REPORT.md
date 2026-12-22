# Does a self-play league climb, and can a team adapt when the opponent changes?

**Yes to the climb: the league's champion beats the hand-written 3v3 team by +1.47 goals per game [1.38, 1.56] on 128 final openings with sides swapped (gained 128, lost 0), and rates 1512 [1490, 1534] on a ladder with the hand-written team at 1000.**
It stays in research: it wins by shooting on sight on a pitch that has no goalkeeper. On the full 11v11 pitch, which has goalkeepers, the same on-ball numbers lose by 0.29 goals per ten-minute game [-0.48, -0.10], so nothing here is proposed for the game. The adaptation test is a null: a touchline coach choosing among league styles scored -0.04 goals per two-minute game [-0.20, +0.12] against the best fixed style, because this league holds no style worth switching to.

The Expectation below was committed before any final score.

## Expectation

Registered on 2026-12-22 after the one-lever tests and before league training, validation or any final seed.

- **Question.** Does a league of past selves and exploiters, searching a dozen interpretable team numbers, produce a 3v3 team that beats the hand-written team and stays ahead of styles it never met? Can a touchline coach then pick the right style when the opponent changes mid-game?
- **Hypothesis.** Yes to the climb. The one-lever tests on development openings show the hand-written team is far from its best on the ball: shooting from 3 m further out is worth +0.70 goals per game against it, valuing forward progress +0.66 and preferring a carry to a pass +0.57. These overlap, so I expect the league to settle near +0.7 to +1.0 goals per game head to head, a rating of at least 1150, and a positive paired difference against both held-out panels. I expect an exploiter with a fixed budget to gain less against the final team than the same budget gains against the hand-written team. For adaptation I expect a null: on a keeperless 3v3 pitch one style probably dominates, and a coach can only help where the cross-table has real cycles.
- **Change.** Team DNA: twelve numbers that correct choices the hand-written team already makes (support range and depth, attack push and width, defensive line, value of shot, pass and forward progress, patience at release, press-or-cover distance, gaze). No gene moves a player or the ball. Default DNA replays the game exactly (`check.ts`). The adaptive team's coach reads only the one-second sideline sample the 11v11 coach reads.
- **Baseline.** The hand-written 3v3 team, `specs/baseline.json`, anchored at 1000 on the ladder.
- **Primary metric.** Goal difference per game of the final main team against the hand-written team, head to head, sides swapped on every opening, clustered by opening. Higher is better.
- **Opponents.** Training: the league only (hand-written team, the four seed styles in `styles.json`, frozen main teams, exploiters). Held out until the final: the five default support profiles (`compact`, `stretched`, `intermediate`, `unfamiliar`, `track-ball`) and the four `heldOut` styles in `styles.json`.
- **Seeds.** Experiment 8 block only. Train 800,000,000 to 849,999,999: league generations at offset 16 × generation, exploiters from offset 10,000,000, final exploitability training from 20,000,000, coach training from 30,000,000, one-lever tests at 848,000,000 to 848,000,099. Selection 850,000,000 onward: ladder and cross-table, the same openings for every pairing. Validation 860,000,000 onward. Final 870,000,000 onward, scored once: head to head on the first 128 openings, held-out panels on the first 32, exploitability from offset 1,000, adaptation from offset 2,000. Demo 880,000,000 onward for clips.
- **Decision rule.** Win: the normal and the bootstrap 95% interval of the head-to-head goal difference both clear zero. Loss: both below zero. Otherwise null. The held-out panels, exploitability and adaptation are reported whatever they show, with gained and lost openings counted separately. A league member whose exploit flags rise well above the hand-written team's on the same games is removed and reported.
- **Budget.** Two workers. Planned: at least two improvement rounds of league training, a round-robin ladder over every league member, and the final. The machine is shared by nine sessions and was swapping heavily when this was written (0.7 to 15 games per second), so game counts follow the throughput available. Every count is reported.

### Registered after round 2, before round 3 and before any final score

- **Selection rule.** The final team is the main checkpoint with the highest rating on the 32-opening ladder (selection openings, every league member, round robin). `ladder.py --final auto` applies it and freezes the spec as `specs/final.json`. Round 1 showed why the last generation is not taken blindly: generation 16 rated below generation 12.
- **Transfer check (secondary).** The final team's three on-ball genes (`shoot`, `pass`, `direct`) applied to the default 11v11 plan, against the unchanged plan, on final openings from offset 3,000 with sides swapped. Off-ball genes have no 11v11 counterpart and are left out. Expected: a null or a loss on goals, because the 3v3 pitch has no goalkeeper and the 11v11 pitch does. It decides only what is said about promotion, not the headline.
- **Correction to the budget note.** The slow spells were the laptop sleeping with the lid closed, not other sessions or swapping. The plan was not cut for it: rounds 2 and 3, the ladder and the final keep their full size, and CPU time is estimated from undisturbed batches because the per-game timer also ran through the sleeps.

## Results

The final team is generation 56, frozen by the registered rule before any final opening was played. Final openings 870,000,000 onward, 60 seconds, every opening from both sides. "Baseline" is the hand-written team's goal difference per game against that opponent and "Learned" is the champion's, on the same openings.

| Panel | Games | Baseline | Learned | Paired difference | 95% interval | Gained / equal / lost |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| **Head to head against the hand-written team** (128 openings) | 256 | 0 by symmetry | +1.47 | **+1.47** | [1.38, 1.56], bootstrap [1.38, 1.56] | 128 / 0 / 0 |
| compact | 128 | +0.16 | +1.44 | +1.28 | [1.08, 1.49] | 31 / 1 / 0 |
| stretched | 128 | -0.16 | +1.13 | +1.28 | [0.99, 1.58] | 28 / 3 / 1 |
| intermediate | 128 | -0.22 | +1.36 | +1.58 | [1.26, 1.89] | 30 / 2 / 0 |
| unfamiliar | 128 | +0.19 | +1.61 | +1.42 | [1.13, 1.71] | 29 / 2 / 1 |
| track-ball | 128 | -0.22 | +1.56 | +1.78 | [1.52, 2.04] | 31 / 1 / 0 |
| **Pooled held-out profiles** (32 openings) | 640 | | | **+1.47** | [1.34, 1.60], bootstrap [1.33, 1.60] | 32 / 0 / 0 |
| Held-out style: deep, long shots | 128 | -0.58 | +0.84 | +1.42 | [1.13, 1.72] | 28 / 3 / 1 |
| Held-out style: press and carry | 128 | -0.42 | +1.64 | +2.06 | [1.76, 2.36] | 32 / 0 / 0 |
| Held-out style: wide passing | 128 | +0.38 | +1.64 | +1.27 | [0.96, 1.57] | 26 / 6 / 0 |
| Held-out style: narrow and direct | 128 | -0.50 | +0.95 | +1.45 | [1.21, 1.70] | 30 / 2 / 0 |
| **Pooled held-out styles** (32 openings) | 512 | | | **+1.55** | [1.42, 1.68], bootstrap [1.42, 1.68] | 32 / 0 / 0 |
| **Transfer: 11v11, the champion's on-ball genes on the default plan against the unchanged plan, head to head** (12 openings, 600 s) | 24 | 0 by symmetry | -0.29 | **-0.29** | [-0.48, -0.10], bootstrap [-0.46, -0.13] | 0 / 6 / 6 |
| Transfer: 11v11 against the held-out low block (12 openings, 600 s) | 48 | +0.13 | -0.33 | -0.46 | [-0.76, -0.15], bootstrap [-0.75, -0.17] | 1 / 3 / 8 |

Head to head the champion won 223 games, drew 32 and lost 1, scoring 1.51 goals a game and conceding 0.04. The verdict is a win: both intervals clear zero, and the result holds against nine opponents it never trained against. It is larger than the +0.7 to +1.0 I registered. I expected the big levers to overlap and settled on the low side, although the lever test had already shown +1.37 for the shot gene alone at 10 m.

Named openings. The largest gain is final opening 870000014: 3-0 from both sides, first goal after 2.2 s. On demo opening 880000023 the hand-written team loses 0-1 to itself and the champion wins 2-0, first goal at 10.2 s (clip `climb-ends`). No final opening got worse head to head. The one lost game of 256 is opening 870000022 with the champion as the away side: the hand-written team scores at 25.2 s and wins 1-0. League members do beat it: generation 48 wins demo opening 880000003 by 2-0, goals at 2.2 s and 51.5 s (clip `final-loses`).

The transfer check is a loss. On the 11v11 pitch only the three on-ball genes have a counterpart ([transfer.json](transfer.json)). Put on the default possession plan they scored no goal in 24 ten-minute games against the unchanged plan and took one shot. The squad has the ball 90% of the time, in its own half, and spends 0.6% of the time in the final third. Against the low block it makes 15 passes per ten minutes where the unchanged plan makes 70. Numbers that suit three players who shoot on sight leave eleven players with nothing to do with the ball. I registered a null or a loss.

What the players do differently, per game against the hand-written team: 10.0 shots where the hand-written team takes 2.4 against itself, and 0.5 passes where it makes 7.3. The player who wins the ball shoots. In the audit games its scoring shots came from a median of 14.8 m, against 8.8 m for the hand-written team playing itself. The other two are sent about 6 m deeper than the hand-written support positions and the cover line sits 3 m deeper. The hand-written team gets 0.54 shots a game against it. Against the hand-written team only the shot matters (see the knock-out in the exploit audit). The deeper positions are what took the main team past the earlier shooters in its own league. The champion has the ball 43% of the time.

### Exploitability

A fresh exploiter starts from the best of the hand-written team and the four seed styles and gets the same fixed budget against each target: 4,432 training games (16 generations of 17 candidates on 8 openings from both sides). It is scored once on 64 final openings from offset 1,000.

| Target | Exploiter's goal difference per game | 95% interval | Gained / equal / lost | Exploiter W / D / L |
| --- | ---: | --- | --- | --- |
| The champion | -0.52 | [-0.65, -0.38] | 5 / 16 / 43 | 18 / 47 / 63 |
| The hand-written team | +1.47 | [1.33, 1.61] | 64 / 0 / 0 | 109 / 19 / 0 |

The same budget that beats the hand-written team by 1.47 goals a game loses to the champion by half a goal. That is the registered expectation, by a wide margin. It is not the whole picture. The league's own exploiters, each started from the one before and so far better prepared than a fresh one, beat the main team by +0.44 goals per game at generation 24 and were level with it from generation 40 on (+0.06, -0.03, 0.00, -0.16). On the ladder the exploiter of generation 64 took 0.52 of the points from the champion. The champion is hard to beat from a standing start and can be matched by a team of its own kind.

### Adaptation

Games of two minutes in which a scripted opponent plays one style and changes to another at sixty seconds. The adaptive team owns three frozen league styles and a touchline coach that picks one each second from the sideline sample only: who is nearer the ball, how far up the pitch it is, and how many players are near it or behind it, as the 11v11 coach reads. The coach was trained with an evolution strategy for 20 generations against pairs of league members (5,440 two-minute games, after 288 to rank the fixed styles) and scored once on six pairs of styles the league never met, on 32 final openings from offset 2,000 (1,536 games).

| Arm | Goal difference per two-minute game | 95% interval |
| --- | ---: | --- |
| Touchline coach | +2.43 | [2.31, 2.55] |
| Fixed: generation 48 (best fixed style on the training pairs, and in hindsight) | +2.47 | [2.36, 2.58] |
| Fixed: generation 52 | +2.44 | [2.31, 2.57] |
| Fixed: generation 56 | +2.38 | [2.26, 2.51] |
| **Coach minus best fixed style** | **-0.04** | [-0.20, +0.12], gained 14, equal 4, lost 14 |

A null, as registered, and the cross-table says why. Against the league, a perfect picker among the three best-covering styles would add 0.025 of the points to what the single best style takes. With nothing to choose between, the greedy cover picked three near-identical checkpoints, so the coach was choosing between twins. In the 48 demo games scanned for the clip the trained coach did the same thing every time: it left its starting style for the generation-56 style inside the first five seconds and never changed again, before or after the opponent's change. It learned to pick one style, which is the right answer when the styles are twins.
The test shows this league holds no style worth switching to. It does not show that a touchline coach cannot adapt: that needs a league with real cycles, which this pitch did not produce.

### Exploit audit

The champion and the hand-written team in the same 256 final head-to-head games, per game:

| Arm | Contact bursts | Repeat strikes | Concentrated contacts | Furthest outside (m) |
| --- | ---: | ---: | ---: | ---: |
| Hand-written | 8.11 | 0.01 | 0.07 | 1.01 |
| Champion | 10.41 | 0.00 | 0.49 | 1.06 |

The gain comes with more red flags. The champion has 1.3 times the hand-written team's contact bursts head to head, and between 1.3 and 2.0 times its count against the nine held-out opponents on the same openings. In half its games one player takes more than three quarters of the team's touches, which is what a team that does not pass looks like. Repeat strikes and the distance outside the pitch do not differ.

Is the gain football or contact physics? Three checks, the first two from `audit.py`: every member against the hand-written team on 24 selection openings from offset 500, 48 games each, with the shared replay audit on.

1. **How the goals came.** 58 of the champion's 62 goals (94%) were a shot that nobody touched again. Three followed a deflection, one had no shot, and 5% had a contact burst in the second and a half before the ball crossed the line. The scoring shots came from a median of 14.8 m. The hand-written team against itself: 17 of 20 goals (85%) clean, 5% after a burst, from 8.8 m. Across all 28 members the clean share runs from 85% to 100%. The replay audit reported no error for any member.
2. **What the bursts are.** Per game the champion has 5.5 bursts of one player alone with the ball at his feet, 2.2 with both teams at the ball and 0.9 that include a shot, most of them a block. The hand-written team in the same games: 4.6, 2.2 and 0.8. The extra bursts are a player on the ball by himself, not a scramble in front of goal.
3. **Which gene carries them.** [evidence/knockout-final.json](evidence/knockout-final.json) puts one gene of the champion at a time back to its default, on 32 validation openings from offset 1,000, 128 games a row. Intact, the champion beats the hand-written team by 1.53 with 10.0 contact bursts a game to its 6.0. With `shoot` alone reset it is level with the hand-written team, -0.11 [-0.37, +0.15], takes 2.4 shots a game and has 4.4 bursts where the hand-written team has 7.3 in the same games. It then loses to the intact champion by 1.61 [1.41, 1.80]. No other gene alone moves the result against the intact champion beyond its interval (`depth` -0.13, `push` -0.14, `pass` -0.14, each touching zero), and `wait` and `space` change no game at all, because a team that passes 0.4 times a game seldom reaches the choices they act on. The bursts come and go with the shots, and so does the whole margin over the hand-written team.

So the wins do not come through contact. They come through a hole in the rules of this pitch: nobody is in goal. I report it as that exploit and not as a physics one.

One member trips the audit's flag rule: generation 20, with 13.2 contact bursts per game against 8.2 for the hand-written team in the same games and 8.5 in the mirror match. It is just over the line (1.5 times the mirror is 12.7) and the extra bursts are again one player alone on the ball, 7.9 a game. Of its 86 goals, 94% were shots nobody touched again and 2% had a burst in the second and a half before. The task is to remove members that win through contact artifacts. Nothing says this one does, so no member is removed: generation 20 stays on the ladder, rated 1339, and is named here and in `results.json` as the one suspect. Removing it would not touch the final team or its score.

Two things about the audit itself. A first run after round 2 ([evidence/audit-r2-12games.json](evidence/audit-r2-12games.json)) used 12 games per member and compared only with the opponent in the same games. It marked 8 of 19 members, a losing seed style among them, while the mirror match on those openings showed 11.1 bursts per game against 6.4 over the 200 lever games: 12 games cannot carry a 1.5 times rule. The run reported here uses 48 games and the comparison the script's header stated from the start, above the same-game opponent and above the mirror match. I had coded only the first half. And I have not watched video of any opening. The goal-by-goal reading above, with eight example goals per member in `audit.json` (seed, time, shot distance), stands in for it.

### Ladder

Ratings from a round robin of all 29 league members on 32 selection openings, 64 games per pairing, 25,984 games ([ladder.json](ladder.json), every pairing in [crosstable.json](crosstable.json)).

| Generation | 0 | 4 | 8 | 12 | 16 | 20 | 24 | 28 | 32 | 36 | 40 | 44 | 48 | 52 | 56 | 60 | 64 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Rating | 1000 | 1197 | 1313 | 1387 | 1298 | 1339 | 1347 | 1397 | 1369 | 1475 | 1490 | 1506 | 1511 | 1511 | **1512** | 1503 | 1501 |

The climb has three parts. Generations 1 to 12 learn to shoot from range and gain 390 points. Generations 16 to 32 go sideways: the shot gene keeps growing and buys nothing against the league. Generations 36 to 44 lift it from about 1370 to about 1505 when the main team takes up the deep defence its exploiters found, and from there it is flat. Intervals are about 25 points either way, so generation 56 is one of a plateau, not a single best: it took 0.48 of the points from generation 48 and 0.50 from generation 40.
The exploiters rate 1302, 1275, 1420, 1446, 1475, 1473, 1503 and 1497 in the order they were trained. The seed styles rate between 984 and 1192.

There is no three-way cycle in which each team takes 0.56 of the points from the next at 64 games per pairing. An 8-opening ladder after round 2 showed one, and it did not survive more games. Three pairings go against the ratings, none by much: the largest is generation 52 taking 0.48 of the points from the exploiter of generation 48, rated 37 points below it. This league is close to a single line, which is why a coach has little to choose between.

## Improvements

One entry per iteration, written before the next run.

| # | Expected | Observed | Change made |
| --- | --- | --- | --- |
| 0. One lever at a time (`levers.py`, 9,200 games on development openings 848,000,000 to 848,000,099, each setting 200 games against the hand-written team) | Most genes change play. A few change goals. | Eleven of twelve genes are live. Goals move most with `shoot` (+3 m: +0.70, +6 m: +1.09, +10 m: +1.37 goals per game, still rising), `direct` (1.0: +0.66), `pass` (-2: +0.57) and `line` (+5 m: +0.27). `wait` costs goals at every setting (-0.10 to -0.23). `press` is marginal: one style measure at 3.3 standard errors, never goals. `gaze` is dead: nothing beyond 1.1 standard errors. | Dropped `gaze` from the search. Kept `press` under the pre-stated three-standard-error rule and say it is marginal. |
| 1. League round 1 (`league.py`, generations 1 to 16, 9 candidates x 3 opponents x 2 openings x 2 sides = 108 games per generation, two exploiters with 4 generations each, 2,500 games) | From the lever tests: the main team finds long shots within ten generations and takes most points from the hand-written team. | It did: `shoot` rose from 0 to 10.7 m, close to its 12 m limit, and `pass` fell to -2.1 (carry first). The running share of points against the hand-written team is 0.89. But the main team's share against its own generation 8 and 12 is 0.48 and 0.44, so the late generations are not clearly beating the recent ones. With 12 games per candidate the weak genes moved by noise: `wait` drifted to 0.33 although every lever setting of it costs goals. Both exploiters lost to the main team (-0.16 and -0.25 goals per game): four generations was too small a budget to be real pressure. | Round 2: 13 candidates x 3 opponents x 4 openings x 2 sides = 312 games per generation, so the weaker genes get signal now that the largest lever is spent. Exploiters get 8 generations and 6 openings. `shoot` may go to 20 m instead of 12 m, to learn whether it has an interior optimum or only a limit. |
| 2. League round 2 (generations 17 to 40, 13 candidates x 3 opponents x 4 openings x 2 sides = 312 games per generation, three exploiters with 8 generations each; 7,488 league games and 4,224 exploiter games; ladder on 8 selection openings, 16 games per pairing, 3,040 games) | Larger batches let the late generations beat the recent ones. Exploiters with a real budget beat the main team. `shoot` shows whether it has an interior optimum. | The newest generations top the ladder: generation 40 at 1501 [1460, 1556] and generation 36 at 1485, against 1397 for round 1's best (generation 12). The climb is not smooth. Generations 16 to 32 rate between 1311 and 1409, no better than generation 12, while `shoot` rose from 8.5 m to 17.3 m: more range on the shot bought nothing against the league. The gain came at generations 36 and 40, when the main team began to defend deeper (`line` from +0.4 to -1.9 m, `depth` from 0.37 to 0.63). That change came from the exploiters. They are a lineage of their own, each started from the one before: a deep cover line (-4 to -5.9 m), a long passing range (8.3 to 10.6 m, where the main team went to 4.2 m) and a press that sometimes holds off (`press` near 19 m). The exploiter of generation 24 beat the main team by +0.44 goals per game over 32 games, the next two by +0.13 and +0.06 as the main team took up the deep defence. `shoot` levelled off near 18.5 m, inside its 20 m limit. `push` sat on its -4 m limit from generation 28 and `range` reached the engine's own 4 m limit. Validation of generation 40 (16 openings): +1.41 [1.20, 1.61] goals per game head to head, gained 16, lost 0, and +1.42 and +1.52 against the two held-out panels. Generation 16 scored +1.56 on the same openings, so the margin over the hand-written team has saturated while the ladder still separates the generations by 190 points. One weak three-way cycle (exploiter of generation 8 over generation 16 over generation 24 over the exploiter, each at 0.59 or more of the points in 16 games), within noise at this sample. | Round 3 at full size: 17 candidates x 4 opponents x 4 openings x 2 sides = 544 games per generation, so the defensive genes, the ones still moving, get a cleaner signal. `push` may go to -8 m instead of -4 m, to learn whether it has an interior optimum. Exploiters keep 8 generations, now with 17 candidates. The ladder then goes to 32 openings (64 games per pairing) over every member. |
| 3. League round 3 (generations 41 to 64, 17 candidates x 4 opponents x 4 openings x 2 sides = 544 games per generation, three exploiters with 8 generations each; 13,056 league games and 5,520 exploiter games; ladder on 32 selection openings over all 29 members, 64 games per pairing, 25,984 games) | Cleaner batches keep the rating rising through the defensive genes. `push` shows an interior optimum inside its wider range. | The ladder levelled off. Generations 44 to 64 rate between 1501 and 1512, every one inside the others' intervals, and generation 40 sits at 1490 [1467, 1514]: round 3 added about 20 points, which this ladder cannot tell from none. The main team's running share of points against its own newest checkpoints stayed between 0.47 and 0.51. What round 3 did buy is cover against the exploiter budget: the three exploiters scored -0.03, 0.00 and -0.16 goals per game against the main team, where round 2's scored +0.44, +0.13 and +0.06. `push` settled between -5.2 and -5.9 m, inside its -8 m limit. `shoot` ran to its 20 m limit and stayed, and `pass` reached its -3 limit, though the team passes so rarely that it no longer matters. No three-way cycle at 64 games per pairing, and three small upsets (the largest: generation 52 took 0.48 of the points from the exploiter of generation 48, rated 37 points below it). The selection rule picks generation 56 at 1512 [1490, 1534]. It is one of a plateau, not a single best: it took 0.48 of the points from generation 48 and from the exploiter of generation 64, and 0.50 from generation 40. Validation of the frozen team (64 openings): +1.59 [1.45, 1.74] goals per game head to head, gained 64, lost 0, with +1.39 and +1.59 against the two held-out panels. | No further training. Generation 56 is frozen as `specs/final.json` by the registered rule and scored once on the final openings. The report says plateau, not champion by a margin. |

## Limits

- **The 3v3 pitch has no goalkeeper.** The largest lever is a shot at an open goal, and the league pushed it to its limit: the champion values a shot as if it stood 20 m closer than it does. The result says the hand-written 3v3 team undervalues long shots at an unguarded goal. It does not say the league found better football. On the 11v11 pitch, which has goalkeepers, the champion's on-ball numbers lose.
- **The champion is one of a plateau.** Generations 44 to 64 are within about 10 rating points of each other, with intervals of about 25 either way. Its rating is the highest of six near-equal numbers and so reads a little high. The head-to-head final was played on fresh openings and does not have that problem.
- **One training run.** The league was trained once, with one random seed. When the deep defence arrived, and the sideways stretch from generation 16 to 32, could differ in another run.
- **The search can only turn dials.** Eleven numbers correct choices the hand-written team already makes. The league could answer long shots only by standing deeper. It could not invent a player who stays on the line or one who closes the shooter down. Two genes ended on a limit, `shoot` at 20 m and `range` at the engine's own 4 m, and `pass` at -2.8 is close to its limit of -3.
- **Contact flags are higher.** See the exploit audit. The champion's play is scrappier by the shared measures, and one player takes most of its touches.
- **Exploitability is one fixed budget from a standing start.** A larger budget, or an exploiter started from the league's own exploiters, gets level with the champion.
- **Adaptation was tested with three styles and a linear picker over six touchline numbers.** The league gave the picker three near-identical styles to choose from, so the null says little about touchline adaptation in general.
- **Games are 60 seconds** (120 for the switch games). Nothing here says how a style holds up over a longer game.
- **Timing.** The laptop slept through much of the night, and the per-game timer ran through the sleeps. CPU hours are an estimate from the undisturbed generations. Game and minute counts are exact.

## Simulations

93,068 games, 100,980 simulated minutes, 740.9 million player decisions (six players at 20 Hz in 3v3, twenty-two in 11v11), about 4.2 CPU hours. All on two worker processes.

| Phase | Games | Simulated minutes |
| --- | ---: | ---: |
| **Search and training** | **56,580** | **62,308** |
| One-lever test of the twelve genes | 9,200 | 9,200 |
| League, generations 1 to 64 | 22,272 | 22,272 |
| League exploiters (eight) | 10,516 | 10,516 |
| Fresh exploiters for the exploitability test (two) | 8,864 | 8,864 |
| Touchline coach, ranking fixed styles and 20 generations | 5,728 | 11,456 |
| **Evaluation** | **36,488** | **38,672** |
| Ladder, 29 members on 32 openings | 25,984 | 25,984 |
| Paired validation and final panels | 3,616 | 3,616 |
| Exploitability scoring | 256 | 256 |
| Adaptation scoring | 1,536 | 3,072 |
| Exploit audits (12-game and 48-game) | 1,632 | 1,632 |
| Knock-outs (generation 40 and the champion) | 2,816 | 2,816 |
| Media scan | 576 | 576 |
| 11v11 transfer | 72 | 720 |

Notes on the counts.
- The ledger ([logs/simulations.jsonl](logs/simulations.jsonl)) keeps the last run of each stage, so the totals are a floor. The earlier 8- and 16-opening ladders are counted only as part of the 32-opening one. Not counted at all: 880 ladder games recomputed after a module edit emptied the match cache in round 2, one repeat of the media scan, and the replay of the 256 final games that found the named openings above.
- CPU hours are an estimate: simulated 3v3 minutes times 0.133 s, the lower-quartile cost of a one-minute game over the league generations, plus 2.7 s per simulated 11v11 minute. The per-game timer ran through the laptop's sleeps and sums to 22.5 hours, which is not CPU time.

## Reproduce

From the repository root. Every stage is deterministic for the same commit: the league and the exploiters fix their random seeds, and every game is a pure function of its two specs and its opening seed. Stages continue where they stopped when the same command is run again.

```bash
export RL_WORKERS=2 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1
PY=research/intelligence/.venv/bin/python
D=research/rl/experiments/08-selfplay-league
# Stages refuse to start without the owner token when artifacts/rl/08-selfplay-league/chain.token exists (see Incident).
# A fresh checkout has no token, so nothing needs setting there.
export RL08_TOKEN=$(cat artifacts/rl/08-selfplay-league/chain.token 2>/dev/null)

node --test $D/check.ts                                    # default DNA replays the game; every gene changes play
$PY $D/levers.py                                           # 0. one lever at a time, 9,200 games
# 1. Round 1, generations 1 to 16
$PY $D/league.py --generations 16 --population 8 --opponents 3 --seeds 2 --freeze-every 4 --exploit-every 8 \
  --exploit-generations 4 --exploit-seeds 4 --screen-seeds 6 --round 1
# 2. Round 2, generations 17 to 40
$PY $D/league.py --generations 40 --population 12 --opponents 3 --seeds 4 --freeze-every 4 --exploit-every 8 \
  --exploit-generations 8 --exploit-seeds 6 --screen-seeds 8 --round 2
$PY $D/knockout.py --team specs/main-g040.json --tag g040
# 3. Round 3, generations 41 to 64, after `push` was allowed down to -8 m in genes.json
$PY $D/league.py --generations 64 --population 16 --opponents 4 --seeds 4 --freeze-every 4 --exploit-every 8 \
  --exploit-generations 8 --exploit-seeds 6 --screen-seeds 8 --round 3
$PY $D/ladder.py --seeds 32 --final auto                   # ladder, cross-table, selection rule, specs/final.json
$PY $D/evaluate.py --candidate specs/final.json --split validation --count 64 --panel-count 32 --tag validation-final
# The final, once
$PY $D/evaluate.py --candidate specs/final.json --split final --count 128 --panel-count 32 --tag final
$PY $D/exploitability.py --target final=specs/final.json --target hand-written=specs/baseline.json \
  --generations 16 --population 16 --seeds 8 --screen-seeds 8
$PY $D/adapt.py styles && $PY $D/adapt.py train --generations 20 && $PY $D/adapt.py evaluate
$PY $D/audit.py --seeds 24
$PY $D/knockout.py --team specs/final.json --tag final
$PY $D/transfer.py --team specs/final.json
$PY $D/media.py
node research/rl/core/cli.ts record --media $D/media.json --out artifacts/rl-showcase/08-selfplay-league/replays
$PY $D/compile.py                                          # results.json and dna.generations.json, no games
# A guest from another experiment, rated without retraining anything
$PY $D/ladder.py --seeds 32 --final main-g056 --guest name=path/to/spec.json --label name="Shown name"
```

## Incident: a temp script collided with another session

At 03:53 on 2026-12-22 I wrote my round-1 driver to `chain1.sh` in the session scratch folder. That folder is shared by every experiment's session, and experiment 02 (`02-pass-choice-value`) already had a running shell (PID 91287) reading its own `chain1.sh` at that path. I overwrote their file.

- **What I know.** Their shell's read offset on the file equalled the length of my script (1,120 bytes) when I looked, so it may hold part of my script in its input buffer in place of the rest of its own. Their original text is gone from disk. My league log has exactly one row per generation, so no second copy of my pipeline ran during round 1.
- **What I do not know.** Whether their shell had already buffered its whole script before the overwrite (then it is unaffected), or will run a fragment of mine or stop early when its wait loop ends.
- **What I did.** I did not touch their process. I emptied the shared file so nothing further of mine can be read from it, moved my drivers to a private folder, and added `guard()` to every stage here: a stage refuses to start without the owner token, so a foreign shell cannot run this pipeline. Experiment 02's owner should check that the later stages of their chain ran.

## Shared changes

- `research/rl/core/spec.ts` and `research/rl/core/arena.ts` (commit `db1cfda`): `ModuleContext.touchline`, the team's one-second sideline sample in 3v3, taken as the 11v11 match takes it for its coach. It observes only and is skipped for teams without modules. Replays of plain and module teams are byte-identical before and after: sha256 `f4460607ec8fb56bdba94c4a1195d6d4da87ce2840bd92569f5fd9d97ccea1e8` over the frames and events of sixteen 3v3 minutes and one 11v11 passage, and the eight core tests pass.
