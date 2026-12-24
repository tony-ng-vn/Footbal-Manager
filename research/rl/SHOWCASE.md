# Eight reinforcement-learning experiments on the match engine

Every experiment here is finished, was re-run by a second party on fresh openings and is merged on `main` and `utkarsh/rl-foundation`. A later [eval suite](evals/README.md) plays every policy inside the game itself.

Each experiment asks one football question, lets a policy learn the answer inside the deterministic match engine, and scores it against the hand-written player on openings neither has seen.
Every experiment has its own branch (`utkarsh/<name>`), its own folder under [`experiments/`](experiments/) and its own report.
This page puts them side by side: what was expected, what happened, and what was changed along the way.

## Results at a glance

<!-- table:begin -->
| # | Question | Registered expectation | Final result (95% interval) | Verdict | Independent re-run | Games |
| --- | --- | --- | --- | --- | --- | ---: |
| [01](experiments/01-coach-plan-es/REPORT.md) | Evolve the coach's game plan | A better shot difference for the possession plan, mostly against the pressing side | +4.81 shot difference per 15 minutes (+3.79 to +5.84), 24 openings | Win mostly against the low block. The evolved plan is a pressing plan | 8 fresh openings: shots +4.7 (+2.9 to +6.5), shots against −1.2, goals +0.47 (+0.25 to +0.69) | 2,109 |
| [02](experiments/02-pass-choice-value/REPORT.md) | Choose passes by learned value | A small gain from better pass choice; a hand-set shoot-more team as the reference | +0.542 goals per game (+0.492 to +0.592), 256 openings | No clear difference by the registered flags rule. The gain is real but a hand-set shoot-more, pass-less team matches it | 64 fresh openings: +0.54 (+0.43 to +0.65). Against the hand-set team: +0.02 (−0.07 to +0.11) | 69,874 |
| [03](experiments/03-release-timing-ppo/REPORT.md) | Pass now or wait a moment? | A null near +0.02 goals per game: the ceiling test showed the room is foresight | −0.045 goals per game (−0.093 to +0.004), 96 openings | No clear difference | Identical on all 2,112 games. 96 fresh openings: −0.054 (−0.100 to −0.009), so it leans to a small loss | 14,108 |
| [04](experiments/04-press-or-cover/REPORT.md) | After losing the ball, chase or drop off? | A null: the oracle gain looked like sensitivity to any disturbance | +0.017 points of turnovers won back (−0.248 to +0.282), 800 openings | No clear difference | 40 openings identical. 200 fresh openings: 780 won back against 780, 0.00 (−0.57 to +0.58) | 6,060 |
| [05](experiments/05-offball-mappo/REPORT.md) | Where should players without the ball stand? | +0.15 to +0.30 goals per game, and a null against the best hand-tuned setting | +0.217 goals per game (+0.174 to +0.260), 320 openings | Win | All 7,040 games reproduce. 96 fresh openings: +0.205 (+0.128 to +0.283) | 93,952 |
| [06](experiments/06-learned-gaze/REPORT.md) | Can players learn where to look? | First: +0.10 direct receptions, goals flat. Amended before validation: +0.15 goals per game | +0.149 goals per game (+0.093 to +0.205), 192 openings | Win on the amended measure. A loss on the first one: −0.29 direct receptions a game | Identical on all 4,224 games. 96 fresh openings: +0.195 (+0.111 to +0.279). Scan rule on the full pitch, 12 fresh openings: +7.0 direct receptions (+4.0 to +10.0), goals +0.13 (−0.17 to +0.42) | 30,964 |
| [07](experiments/07-finishing-vs-keeper/REPORT.md) | Finishing against a keeper with a legal leg | A legal forward beats the hand-written one by a better run-up, well short of the unlimited one | +10.2 direct goals per 100 chances (+9.0 to +11.4), 4,000 chances | Win | 210 against 618 reproduced exactly. 4,000 fresh chances: 193 against 655, +11.6 points (+10.3 to +12.8) | 537,704 |
| [08](experiments/08-selfplay-league/REPORT.md) | A self-play league on twelve team numbers | A climb to +0.7 to +1.0 goals per game, and a null for the coach that changes style mid-game | +1.47 goals per game (+1.38 to +1.56), 128 openings | Win by finding the open goal: 3v3 has no goalkeeper | Identical on all 256 games. 128 fresh openings: +1.48 (+1.38 to +1.58). The hand-written team with only the shot number changed: +1.38 | 93,068 |
<!-- table:end -->

<!-- totals:begin -->
8 experiments and 2 follow-up studies, 312,167 games and 942,902 drill chances, 7,305 hours of simulated football, 3.7 billion player decisions and about 30.0 CPU hours. The independent re-runs added 208,024 games and drill chances.
<!-- totals:end -->

*Correction, 24 December 2026 (RL code audit, [AUDIT.md](evals/audit/AUDIT.md)): this total used to read "1,255,069 games". 942,902 of those are drill chances of at most 8 seconds from 07 and 09, so they are now counted separately. No experiment result changes.*

## How to read the results

- **The expectation is written first.** Each report registers its hypothesis, measure, seeds and decision rule in a commit made before any final score exists.
- **Comparisons are paired.** The learned and the hand-written player meet the same openings, from both sides, against opponents held out of training. A result is a difference with a 95% interval, and a win needs the whole interval above zero.
- **The final is scored once.** The policy is frozen and committed, then scored on openings nothing has touched.
- **Every result was re-run by a second party.** The "independent re-run" column is the orchestrating session replaying the final from the committed policy and then scoring it on fresh openings the experiment never used.
- **A direct reception** is a pass a teammate controls within two seconds, at least 2 m from the passer, with nobody else touching the ball in between.
- **"No clear difference" is a result.** Three of the experiments below end there, and each one says why.

## What the experiments changed in the game

An experiment that finds a gap in the hand-written player leads to a follow-up study. It traces the cause, then adds the smallest general change to the game itself, nothing trained.
Each change is an option that is off by default, so every existing replay and test is unchanged. A separate commit on the study's branch turns it on, for the game's owners to decide.

<!-- studies:begin -->
| # | Question | Registered expectation | Final result (95% interval) | Verdict | Independent re-run | Games |
| --- | --- | --- | --- | --- | --- | ---: |
| [09](experiments/09-shot-placement/REPORT.md) | Make the hand-written forward hit its aim (follow-up to 07, nothing trained) | About +3 direct goals per 100 chances with the leg limit, from putting the ball on the aimed line | +3.33 direct goals per 100 chances (+2.53 to +4.12), 4,000 chances | Win in the drill. In 11v11 matches: no measurable effect | Identical on every final number. 2,000 fresh chances: 90 against 163, +3.65 (+2.56 to +4.74). Without the leg limit, level with the learned forward | 405,198 |
| [10](experiments/10-scan-rule/REPORT.md) | Let players look around while watching the ball (follow-up to 06, nothing trained) | About +6 direct receptions and +0.8 shots per team per fifteen minutes | +7.7 direct receptions per 15 minutes (+4.7 to +10.6), 16 openings | Win on receptions. Shots +1.5, goals no clear difference | 8 fresh openings: +4.9 receptions (+0.8 to +9.0). Shots +0.9 (−0.7 to +2.6), not shown on 8 | 2,032 |
<!-- studies:end -->

### 09 · Why does the hand-written forward shoot at the keeper? A win in the drill

- **Question.** Experiment 07's learned forward scored three times as often as the hand-written one against the same keeper. What is the hand-written player getting wrong, and what is the smallest change to it that fixes the cause?
- **Cause, traced before any change.** It is not the choice. The keeper is in the forward's belief at every shot, and it picks the aim furthest from him 77% of the time. The strike is what fails. The forward squares its boot to the aim while its leg swings along the line it ran in on, and the contact physics sends the ball between the two. At the median the ball leaves 0.08 rad inside the aim, 1.1 m at the goal line, towards the keeper on 7 shots in 10. The keeper stands 1.19 m from the aimed line but only 0.67 m from the line the ball takes.
- **Change.** One option of the hand-written brain, `placeContact`. The player estimates how its own oblique swing will deflect the ball and places its contact so the ball leaves along the aim. With the ball going where it is aimed, the corner aims can move closer to the posts, using the same accuracy rule as before. The estimate restates the contact physics, and a test pins it to them. It applies to every timed strike, passes included.
- **Expected.** About +3 direct goals per 100 chances with the leg limit.
- **Result.** 331 direct goals against 198 on the same 4,000 final chances: +3.3 per 100 (+2.5 to +4.1). That recovers 35% of the learned forward's gain. None of it comes from balls that slip past the keeper's body untouched: those fall from 60 to 49. Without the research leg limit, which is how the game plays, it gains +6.2 per 100 and draws level with the learned forward.
- **In matches.** No measurable effect. In 48 paired 11v11 openings of five minutes each, the team's passes leave on their aim (median error 0.006 rad against 0.046). Direct receptions do not rise. The team with the option took 7 shots and the team without took 8, too few to see finishing. In 3v3 nothing changes, because 3v3 never reaches the changed code.
- **Independent re-run.** The final reproduces in every number. On 2,000 fresh chances: 163 against 90, +3.65 per 100 (+2.56 to +4.74), again 35% of the learned gain. Without the leg limit the learned forward is not ahead: +1.0 (−1.0 to +3.1).
- **For the game.** The option is merged with the default off, and the branch's last commit turns it on in the 11v11 team. Turning it on changes every 11v11 replay. One project test then fails: an angled approach that the test expects to wait now starts its swing, because the wider aim no longer needs the wait. Before turning it on, the owners should decide that test and look at shots conceded. They lean the wrong way: 22 against 8, though one of the two intervals still includes zero, so the registered rule calls it no clear difference.
- **Report.** [`experiments/09-shot-placement/REPORT.md`](experiments/09-shot-placement/REPORT.md)

### 10 · Let players look around while watching the ball. A win on passes received

- **Question.** Experiment 06 found that a hand-set scan rule adds passes on the full pitch. Why do the game's own looks leave them, and what is the smallest change to the game's attention that recovers them?
- **Cause, traced before any change.** The game treats watching the ball as centring it in view. Supporting and covering, 84% of open play, both do that. When a player chooses a kick he has seen 7.5 of his 10 teammates in the last 0.6 s, so his value step weighs 7.45 passes, against 9.24 with the scan rule and 9.77 with perfect vision. In an ablation, looking at the teammate seen longest ago carries the gain, keeping the ball in view is needed, and the shoulder glances add nothing.
- **Change.** One option, `lookAround`. While watching the ball, the player turns his look towards the teammate he saw longest ago, stopping before the ball would leave his view cone. It reads only his own belief and the sensor's cone width.
- **Expected.** About +6 direct receptions and +0.8 shots per team per fifteen minutes, goals flat.
- **Result.** 16 final openings, 192 games against two opponents: +7.7 direct receptions (+4.7 to +10.6), 14 gained and 2 lost. Shots +1.5 (+0.5 to +2.4), shots against −1.2, goal difference +0.11 (−0.14 to +0.36). It matches the research scan rule within noise. Contact bursts per minute of possession fall 8%.
- **Also.** With both teams looking around the gain halves but survives. It helps a pressing-plan team too. In 3v3 it gave an unexpected +0.11 goal difference (+0.01 to +0.20), a lead to replicate.
- **Independent re-run.** 8 fresh openings: +4.9 direct receptions (+0.8 to +9.0). Shots +0.9 (−0.7 to +2.6) and goals +0.06 are not shown on that few.
- **For the game.** Merged with the default off; default replays and all 216 tests are unchanged. The branch's last commit turns it on for 11v11, changes every 11v11 replay and rewrites three tests that assert the old looks. Those test changes need the owners' review.
- **Report.** [`experiments/10-scan-rule/REPORT.md`](experiments/10-scan-rule/REPORT.md)

## In the game: the eval suite

[evals/README.md](evals/README.md) takes every policy out of the research harness and into the shipped game. The scorecard is [evals/SCORECARD.md](evals/SCORECARD.md).

- **Every policy runs in the game.** It plays in the 11v11 viewer and the 3v3 Match Lab, chosen by URL (`eleven.html?seed=83167&away=finisher-unlimited`). It plays bit for bit as it did in research, in Node and in Chrome, and the default game is unchanged.
- **The learned finisher wins real matches.** In 192 full 90-minute 11v11 matches with keepers it adds +0.73 goals per 90 (+0.45 to +1.01), and goals per shot rise from 0.128 to 0.247.
- **Skills stack without shooting more.** Evolved plan, look around, shot placement and off-ball positions on one side win by +1.79 goals per 90 on 23 of 24 seeds, without any shoot-more component.
- **This engine also pays for shooting volume.** A hand-written shoot-more control wins every 11v11 seed (+2.50 per 90), and no learned 3v3 team beats its 3v3 equivalent. 02, `best` and the 3v3 champion are mostly that.
- **The audit found no critical issue.** 4,134 final games and 44,000 drill chances reproduce exactly. No learned player exceeds a physical limit.

## What the experiments say together

1. **On a pitch with no goalkeeper, learning finds the open goal.** In 3v3 the strongest results come from shooting more and passing less, not from better football.
   - **08:** one hand-set number, how far out to shoot from, gives nine tenths of the league champion's margin.
   - **06:** the gaze policy won by hiding teammates from a team that passes too much.
   - **05 is the exception:** it gains by defending, and its team passes slightly more, not less.
   Treat a 3v3 gain that comes with passing collapsing as a fact about the mode, not about the policy, until it survives the full pitch.
2. **Nothing learned in 3v3 has yet carried over to the full pitch.**
   - **05:** 0.00 goals (−0.25 to +0.25) on ten openings.
   - **08:** it loses there (−0.29 per ten minutes).
   - **07, the other way round:** the one transfer that worked. The finisher trained against a keeper adds +0.08 goals per game (+0.05 to +0.12) when moved into 3v3.
3. **An oracle ceiling in a contact simulation counts luck.**
   - **03:** the "+0.74 goals" ceiling for choosing when to release the ball is foresight, and nothing in the player's view predicts it.
   - **04:** changing a player's mind for one 50 ms decision flips as many outcomes as the choice under study, so its ceiling is noise.
   Measure what a meaningless nudge does before reading a ceiling as room to improve.
4. **The experiments found three things about the engine itself.** They are the most useful outputs for the game:
   - **No leg-speed limit:** a boot can reach 12 m/s whatever the body is doing, and nine in ten of the hand-written forward's shots need more than a trial limit of 7.6 m/s relative to the runner (07).
   - **A feet-only keeper:** the goalkeeper stops the ball with his feet only. There are no hands and no dive (07 audit).
   - **Passes the game's looks miss:** the game's own 11v11 looks leave passes on the table. A hand-set scan rule adds 7 direct receptions and 13 passes per fifteen minutes on fresh openings (06).
5. **Every claim survived a second look.**
   - Every final was re-run from its committed policy by the orchestrating session and reproduced.
   - Every verdict held on fresh openings the experiment never used. The one change was 03, which leaned further towards a small loss.

## Videos and cards

The renders are not in git. Make them with `node research/rl/media/render-all.mjs research/rl/experiments/<id> --formats 9x16,16x9`, then `node research/rl/media/compose.mjs grand`. They are written to `artifacts/rl-showcase/` in the main checkout:

- `_grand/grand-9x16.mp4` and `grand-16x9.mp4`: every experiment in one reel.
- `_shared/ladder-9x16.mp4`: every learned 3v3 team on one ladder ([`showcase/ladder.json`](showcase/ladder.json)).
- `<experiment>/reel-9x16.mp4` and `reel-16x9.mp4`: title, comparison clips, ladder and card, under 40 seconds.
- `<experiment>/ladder-*.mp4`, `card-4x5.png`, `card-16x9.png` and `clips/`.

Post captions are drafted in [`showcase/POSTS.md`](showcase/POSTS.md).

## The experiments

### 01 · Evolve the coach's game plan. A win, by turning possession into pressing

- **Question.** Can evolution strategies tune the five numbers of the game's 11v11 possession plan to beat its reference values?
- **Expected.** A better shot difference, mostly against the pressing side.
- **Result.** Shot difference +4.8 per fifteen-minute opening (+3.8 to +5.8) on 24 final openings, 23 gained and 1 lost. Against the pressing side shots go from 5 for and 71 against to 33 for and 23 against, goals 0–4 to 6–1. Against the held-out low block goals go from 29–4 to 57–0. Head to head it wins 7, draws 40 and loses 1.
- **What it learned.** Defend 1.4 m higher, press sooner, play forward and pass less. The possession side became a pressing side. Shot quality did not change: the gain is more attacks.
- **Independent re-run.** 8 fresh openings against both opponents: shots +4.7 (+2.9 to +6.5), shots against −1.2 (−1.9 to −0.5) and goal difference +0.47 (+0.25 to +0.69), ahead on 7 of 8.
- **Limits.** Five sixths of the pooled gain is against the low block, which never presses. The game's style test requires the possession side to press less than the pressing side, so the plan cannot replace the reference without a decision by the owners.
- **Report.** [`experiments/01-coach-plan-es/REPORT.md`](experiments/01-coach-plan-es/REPORT.md)

### 02 · Choose passes by a learned value? A gain that is only "shoot more"

- **Question.** Can a learned correction to the hand-written player's pass and shot values beat it?
- **Found on the way.** The first policy stopped passing and shot from kick-off. Half its goals came straight from kick-off, so the correction was restricted to open play before the final.
- **Expected.** A small gain from better pass choice. Before the final, hand-set "shoot more" and "pass less" teams were registered as reference arms.
- **Result.** +0.54 goals per one-minute game (+0.49 to +0.59) on 256 held-out openings, ahead on 229. But a hand-set team that adds the policy's own average to every shot (+2.5) and pass (−1.9) gains +0.56. The learned conditions add nothing over it: −0.02 (−0.06 to +0.02). The verdict is no clear difference, because concentrated contacts rose 51%, as they do for every shoot-more team.
- **Full pitch.** Goals +0.13 per fifteen minutes (−0.05 to +0.30), null. Shots nearly triple and passes fall from 103 to 15.
- **Independent re-run.** 64 fresh openings: +0.54 (+0.43 to +0.65). Against the hand-set team: +0.02 (−0.07 to +0.11).
- **Report.** [`experiments/02-pass-choice-value/REPORT.md`](experiments/02-pass-choice-value/REPORT.md)

### 03 · Pass now or wait a moment? No clear difference

- **Question.** A player about to pass can start the kick now or hold it for a moment. Can a policy learn when holding is better?
- **Expected.** A null, near +0.02 goals per game. Before training, an oracle that plays both choices and keeps the better future gained 0.74 goals per game, but a single hold had no average effect and nothing in the player's view predicted which holds help. The room is foresight.
- **Result.** −0.045 goals per game (−0.093 to +0.004) over 96 final openings and five held-out opponents, with more turnovers and more goals conceded. On the full pitch, six openings: 0.000 (−0.253 to +0.253).
- **What was tried.**
  1. PPO on whole-game results, 2,880 games. The scored policy never holds: it is the baseline on every opening. Whole-game results cannot tell two futures apart when they differ by luck.
  2. Both choices played from 2,938 of the policy's own decisions, then a fit to which hold helps. Held-out correlation +0.03. In play the looser fit lost 0.22 goals per game and the stricter one was level, so the stricter one was frozen.
  3. After the final, an oracle that judges only the next three seconds: +0.25 goals per game against +0.74 for ten seconds. A third of the ceiling is near-term, and it is no easier to predict.
- **Independent re-run.** All 2,112 final games reproduce exactly. On 96 fresh openings: −0.054 (−0.100 to −0.009). So the honest reading is a small cost, about 0.05 goals per game.
- **For the game.** No change. The next study should give the passer the defender's intent over the next second or two, not more training on the same inputs.
- **Report.** [`experiments/03-release-timing-ppo/REPORT.md`](experiments/03-release-timing-ppo/REPORT.md)

### 04 · After losing the ball, chase or drop off? No clear difference

- **Question.** Just after a turnover, the nearest player can chase the ball or drop into cover. Can the pursuer learn the choice from their own private view?
- **Expected.** A null. The oracle ceiling was large (+4.7 to +6.6 points of turnovers won back), but forcing cover did not help and two standard models read nothing from the pursuer's view.
- **Result.** 3,150 turnovers won back against 3,151 of 5,785, over 800 final openings: +0.02 points (−0.25 to +0.28).
- **What was tried.**
  1. Four rounds of fitting, each changing the unit of learning: the first decision of a turnover, cover held for five seconds, both choices from every decision, then the policy's own decisions added. The held-out correlation never passed 0.02.
  2. Then the noise floor. Covering for one 50 ms decision and chasing as before flips 407 of 2,853 turnover outcomes, 160 gained and 163 lost. That is as many as a full second of covering, and it gives the same "ceiling" (+5.6 points).
- **Independent re-run.** 40 openings replayed, all identical. On 200 fresh openings: 780 won back against 780, 0.00 points (−0.57 to +0.58). Always covering is no better: −1.2 points (−3.3 to +0.9).
- **For the game.** No change to pressing. The finding is about method: in a contact simulation an oracle ceiling counts outcomes that any disturbance flips. Measure what a meaningless blip does before reading a ceiling as room to improve.
- **Report.** [`experiments/04-press-or-cover/REPORT.md`](experiments/04-press-or-cover/REPORT.md)

### 05 · Where should the players without the ball stand? A win

- **Question.** In a 3v3 minute, can three players sharing one network learn their off-ball positions together and finish ahead of the hand-written support rule against opponents they never trained on?
- **Expected.** +0.15 to +0.30 goals per game over the hand-written team, because a hand search of the rule's two numbers had already found +0.23 for a higher screen. Over the best two-number setting: 0 to +0.10, with a null the most likely outcome.
- **Result.** +0.217 goals per game (+0.174 to +0.260) over 320 final openings and five held-out opponents. Over the best two-number setting: +0.153 (+0.108 to +0.197), more than expected.
- **What it learned.** Each off-ball player stands about a metre further up the pitch and a little toward the ball, so the team sits two metres higher and runs 10% more. The gain is mostly defence: goals conceded fall from 0.46 to 0.32 a game and shots faced from 2.33 to 1.78.
- **What was tried.** First a search over 56 two-number settings, as the control to beat. Round 1, multi-agent PPO on goals alone, climbed past it in 11,520 games (1077 Elo against 1035). Round 2, a mix of opponents with less noise, and round 3, learning on top of the best setting, went no higher. An evolution strategy on the same network climbed several times more slowly.
- **Independent re-run.** All 7,040 final games reproduce. On 96 fresh openings: +0.205 (+0.128 to +0.283), with 0.58 fewer shots faced and slightly more passes, so this is not the open-goal effect of experiment 8.
- **For the game.** Stays in research. In 3v3 there is no goalkeeper and no fatigue, so nothing punishes a higher line, and a ten-opening check on the full pitch showed no difference (0.00, −0.25 to +0.25). A hand-tuned setting of the rule's two numbers, which is configuration, gets about a third of the gain on the same final openings (+0.06 goals per game).
- **Report.** [`experiments/05-offball-mappo/REPORT.md`](experiments/05-offball-mappo/REPORT.md)

### 06 · Can players learn where to look? A win that is not about looking

- **Question.** Each player has a view cone and a memory that fades. Can a gaze policy trained on team results beat looking where the body faces?
- **Expected.** First: +0.10 direct receptions per game with goals flat, because giving a 3v3 team perfect vision did not raise its goals (−0.06, −0.15 to +0.03). Training then found the opposite, so before any validation opening was read the measure was changed to goal difference and the expectation to +0.15 goals per game. Both are reported.
- **Result.** +0.149 goals per game (+0.093 to +0.205) over 192 final openings and five held-out opponents. On the measure first registered it is a loss: −0.29 direct receptions a game (−0.37 to −0.21).
- **What it learned.** One fixed look over the right shoulder, 99% of the time. The team sees fewer teammates (67% of sightings fresh against 79%), makes two fewer passes a game and takes half a shot more. A fixed shoulder look with no learning scores the same. A second round trained on goals alone did learn to scan (78 turns of the head per player-minute) and is level on goals in 3v3 (+0.03, −0.03 to +0.09).
- **Where sight does matter.** On the full pitch. A hand-set scan rule (look at the teammate seen longest ago, otherwise glance over each shoulder, never lose the ball from view) added 0.69 goals (+0.32 to +1.06) and 11 direct receptions per fifteen minutes over the game's own looks, on eight openings against one opponent. The larger re-run, 12 fresh openings against two opponents, keeps the play and has not yet shown the goals: +7.0 direct receptions (+4.0 to +10.0), +12.9 passes (+7.7 to +18.0), 11 points more possession, +1.5 shots (+0.2 to +2.8) and +0.13 goals (−0.17 to +0.42).
- **Independent re-run.** All 4,224 final games reproduce exactly. On 96 fresh openings: +0.195 (+0.111 to +0.279), with 2.2 fewer passes a game.
- **For the game.** The learned policy stays in research: it wins by hiding teammates from a team that passes more than is good for it. The scan rule is the candidate for the full match, and the follow-up on `utkarsh/scan-rule` turns it into a hand-written option and tests whether the extra play becomes goals.
- **Report.** [`experiments/06-learned-gaze/REPORT.md`](experiments/06-learned-gaze/REPORT.md)

### 07 · Finishing against a goalkeeper. A win

- **Question.** One forward, a moving ball 8 to 20 m out, the game's own goalkeeper and sometimes a chasing defender. Under the same leg-speed limit, can a learned forward out-score the hand-written one?
- **Found before training.** The game's motor lets a boot reach 12 m/s whatever the body is doing. Nine in ten of the hand-written forward's shots ask the leg for more than a trial limit of 7.557 m/s relative to the runner, and under that limit it loses more than half its goals (223 to 97 of 2,000). Every player in this experiment obeys the limit.
- **Expected.** At least +3 points of direct goals, mostly from arriving at the ball still running.
- **Result.** 618 direct goals against 210 on the same 4,000 final chances: +10.2 per 100 chances (+9.0 to +11.4). Pooled over three held-out keeper and defender set-ups: +7.3 (+6.6 to +8.0). With a defender starting close the gain is real but tiny (+0.7, +0.3 to +1.1).
- **What it learned.** The policy is a small correction to the hand-written player's own request: where to step, where to face, how hard to swing. It arrives at the shot running twice as fast (2.4 m/s against 1.2), the ball leaves 1 m/s faster, and the keeper gets a touch in 1,561 chances instead of 2,178.
- **What was tried.** Three training rounds, 330 updates. Round 1 reached +5.5 points on validation. Round 2 added run-up and gained nothing on held-out set-ups. A probe then showed the forward could not sense the swing already on its boot, so round 3 added its own boot and stride as inputs. The boot did not get faster as predicted, but fewer shots went wide or to the keeper.
- **Independent re-run.** 210 against 618 reproduces exactly. On 4,000 fresh chances: 193 against 655, +11.6 (+10.3 to +12.8). Dropping every chance with a burst of rapid contacts leaves +9.1.
- **Checked for tricks.** On 1,000 more chances the ball was followed past the keeper. No goal by either forward is lofted over him. The ball passes inside his body radius untouched in 9 of the learned forward's 137 goals and 13 of the hand-written forward's 46, so the gain does not rest on it.
- **Limits.** The engine's keeper stops the ball with his feet only: no hands, no dive. Conversion rates here are not real football's, but both forwards face the same keeper. The leg limit is a research rule the game does not have, so the policy cannot ship as it is.
- **For the game.** Two leads for the owners: the missing leg limit, and why the hand-written forward's shots reach the keeper. The second is the follow-up on `utkarsh/shot-placement`.
- **Report.** [`experiments/07-finishing-vs-keeper/REPORT.md`](experiments/07-finishing-vs-keeper/REPORT.md)

### 08 · A self-play league. A win that found the open goal

- **Question.** Does a league of past selves and exploiters, searching twelve readable team numbers, climb a ladder and stay ahead of styles it never met? Can a touchline coach then change style when the opponent changes mid-game?
- **Expected.** A climb to +0.7 to +1.0 goals per game and a rating of at least 1150, because one-lever tests showed the hand-written 3v3 team is far from its best on the ball. For the coach, a null: on a pitch with no goalkeeper one style probably dominates.
- **Result.** +1.47 goals per game (+1.38 to +1.56) head to head over 128 final openings: every opening gained, 223 wins, 32 draws, 1 defeat. Against nine held-out opponents: +1.47 and +1.55. The ladder climbs from 1000 to 1512 over 64 generations. The coach is a null, as registered (−0.04, −0.20 to +0.12).
- **What it learned.** The 3v3 pitch has no goalkeeper, and the champion shoots on sight: 10 shots and half a pass a game where the hand-written team takes 2.4 shots and makes 7 passes. The other two players wait deep.
- **What was tried.** Three league rounds with growing batches. Round 1 found long shots within ten generations. Round 2 climbed when exploiters forced the main team to defend deeper. Round 3 levelled off, with generations 44 to 64 all between 1501 and 1512, but it closed the door on fresh exploiters: one given 4,432 games beats the hand-written team by 1.47 goals and loses to the champion by 0.52.
- **Independent re-run.** The final reproduces exactly. On 128 fresh openings: +1.48 (+1.38 to +1.58), 223 wins, 33 draws, no defeat. Two more tests on fresh openings check the caveat. The champion with its shot number put back to the default: −0.14 (−0.30 to +0.02). The hand-written team with only that number changed: +1.38 (+1.23 to +1.52). One number a person could set by hand gives nine tenths of the margin.
- **For the game.** Nothing to ship. On the full pitch, which has goalkeepers, the same on-ball numbers lose 0.29 goals per ten minutes (−0.48 to −0.10). The finding is about the 3v3 mode: a gain there that arrives with passing collapsing is the open goal, not better football.
- **Report.** [`experiments/08-selfplay-league/REPORT.md`](experiments/08-selfplay-league/REPORT.md)
