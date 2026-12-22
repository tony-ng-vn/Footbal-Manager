# Why do full-pitch players miss teammates they could see, and what is the smallest rule that fixes it?

**Keeping the ball at the edge of the view instead of its centre gives the game's own possession team +7.7 direct receptions per fifteen minutes [+4.7, +10.6] and +1.5 shots [+0.5, +2.4] over 16 fresh openings against intensity and the low block. Goal difference, +0.11 [-0.14, +0.36], did not move detectably.**
The option, `lookAround`, is one function in the game's gaze code. It went in off by default; the last commit on this branch turns it on for the 11v11 brain as a separate, labelled proposal.

## Expectation

Written and committed before any validation or final score.
Everything measured so far used development openings only.

- **Question.** Experiment 06 found that a hand-set scan rule, played through the research `attention` hook, gives a full-pitch team about seven more direct receptions per fifteen minutes than the game's own looks. Why do the game's looks leave that on the table, and what is the smallest general rule in the game's own attention code that recovers it? Does the extra play become shots and goals, and does it survive when both teams have it?
- **Cause, traced below.** The game watches the ball by putting it in the centre of the view. Supporting and covering take 84% of an outfield player's open-play time, and in both the ball is always centred, so the 140 to 190 degrees behind him are never looked at. When he chooses a kick he has seen 7.5 of his 10 teammates in the last 0.6 seconds and has forgotten 1.4 of them. The passer only scores teammates seen that recently.
- **Hypothesis.** Watching the ball only needs the ball inside the view cone, not at its centre. If the spare width goes to the teammate seen longest ago, the passer knows about nine teammates when he chooses, as with the research rule, and direct receptions rise by about as much as the rule's.
- **Predicted numbers, final openings, pooled over both opponents, per team per fifteen minutes.**
  - Direct receptions **+6** (I expect the interval to lie between about +2 and +10), about one less than the research rule's gain on the same openings. On development openings the option recovered nearly all of the rule's gain in what the passer knows but 80% of its gain in receptions (below).
  - Shots **+0.8**, interval probably including zero.
  - Goal difference **+0.1**, interval including zero.
  - Passes about +15, possession about +10 points.
  - Contact bursts up with possession, bursts per minute of possession not above the baseline's by more than 10%.
- **Change.** One function in the game's gaze code, `lookAround` in [gaze.ts](../../../../src/small-match/perception/gaze.ts), behind a brain option of the same name that is off by default. When the brain's own look is at the ball, or there is no look, it turns the look towards the teammate seen longest ago, as far as the ball stays inside the view cone with one gaze step to spare. A glance away from the ball that the brain asked for is kept. It reads only the player's private belief: the remembered ball, the remembered teammates and how long ago each was seen, and his own speed. The width of the cone comes from the sensor (`viewCutoff`, now exported), not a restated constant. The gaze motor and the sensor are unchanged.
- **Second situation.** A 3v3 player, who by default has no look at all and sees along his torso. The same option gives him eyes that keep the ball in view and sweep towards stale teammates. Expected effect below.
- **Baseline.** The game's own 11v11 looks: the possession plan with the option off ([specs/looks.json](specs/looks.json)).
- **Reference.** Experiment 06's research scan rule, [../06-learned-gaze/specs/rule-both11.json](../06-learned-gaze/specs/rule-both11.json), on the same openings.
- **Primary metric.** Direct receptions per team per fifteen minutes on the full pitch: the option on ([specs/around.json](specs/around.json)) against the option off, on the same openings from both sides, pooled over the intensity and low-block opponents. Higher is better.
- **Co-primary outcome.** Shots per team per fifteen minutes, with goal difference reported beside it. Experiment 06's orchestrator re-run saw 13 baseline goals in 48 fifteen-minute games, so goal difference has little power here and shots are the usable outcome measure.
- **Opponents.** Intensity (the game's other reference plan) and the research low block, in development, validation and final alike. Nothing here is trained, so there is no familiar and held-out split. No constant in the mechanism was fitted to either opponent.
- **Seeds.** Experiment 06's block (base 600,000,000), at offsets nobody has used.
  - Development: train split from offset 45,000,000, seeds 645,000,000 to 645,000,005 (traces and ablation). A killed run also played 645,000,006 and 645,000,007 and nothing from it was read.
  - Validation: validation split from offset 5,000,000, seeds 665,000,000 upward. Each iteration uses 665,000,000 to 665,000,005, fifteen-minute openings, both opponents, both sides.
  - Final: final split from offset 10,000, seeds 670,010,000 to 670,010,015, scored once after the mechanism is frozen and committed.
  - Clips: demo split from offset 5,000,000, seeds 685,000,000 upward.
  - 3v3 check: final split from offset 20,000, seeds 670,020,000 to 670,020,063.
- **Decision rule.** *Win*: the normal and the bootstrap 95% interval of the pooled paired difference in direct receptions are both above zero, and the goal-difference interval is not entirely below zero. *Loss*: the direct-reception intervals are both below zero, or the goal-difference interval is entirely below zero. *Null*: anything else. Shots and goals are reported separately, in words, whatever the verdict. A null on goals is reported as a null. Nothing is tuned after the final.
- **Other checks, registered with the same care.** All on the final openings unless stated, after the final.
  - *Both teams with the option against both teams without.* I expect more passes and direct receptions for the match as a whole (about +10 direct receptions per fifteen minutes for both teams together), shots and goals within noise, and the possession team's goal difference within noise.
  - *The option on a team that plays the intensity plan*, against possession and low block. I expect direct receptions up by less than for the possession plan (about +3), because that plan values forward progress over a safe short pass.
  - *3v3, where the default is torso vision*, one-minute games against the held-out panel. Perfect vision is worth +0.25 direct receptions and nothing in goals there (experiment 06). I expect about +0.1 direct receptions per game and goal difference inside ±0.08.
- **Budget.** Two workers under `nice`, on a laptop shared with other experiments. Validation: 48 fifteen-minute games per iteration. Final: 16 openings, two opponents, both sides, three arms, 192 fifteen-minute games (2,880 simulated minutes).

## Why the game's looks leave this on the table

Measured before any change to the game, on development openings 645,000,000 to 645,000,005: five-minute openings, the possession plan against the intensity and low-block opponents, from both sides, 24 games per arm.
[trace.ts](trace.ts) wraps the `attention` and `value` hooks, passes every call through and records what the player looked at and knew. A traced team replays the untraced team exactly (same score, metrics and flags on seed 645,000,003 for both the game's looks and the rule, checked in the earlier session).
Numbers are for outfield players in open play. [results/trace-dev.json](results/trace-dev.json) has every figure.

### Where the 11v11 brain decides where to look

`squadBrain` in [decisions.ts](../../../../src/eleven/decisions.ts) hands `makeBrain` one `attention` function. It picks a look from the action the player just chose:

| Action | Look | Share of player time | Of which looking away from the ball |
| --- | --- | ---: | ---: |
| cover | `trackBall`: the ball, centred | 44.4% | 0 |
| support | `trackBall`: the ball, centred | 39.8% | 0 |
| press | `checkCover`: the ball, with a 0.2 s glance inside each second | 7.0% | 1.2% |
| scan (ball lost) | none, the torso turns | 2.8% | 0 |
| chase | `lookInside` for the strides after a touch, otherwise none | 2.8% | 0.7% |
| receive | `checkShoulder` from 0.8 s to 0.25 s before the ball arrives, otherwise none | 2.2% | 0.5% |
| pass, carry, hold, shoot | none: the eyes return to the torso | 1.0% | 0 |

The ball is in the centre of the view for 90.0% of player time. The three purposeful glances add up to 2.4%.
The view cone is about 220 degrees wide at rest and 172 at a sprint. A player who centres the ball never sees the 140 to 190 degrees behind him. For a supporting player ahead of the ball that is the part of the pitch further upfield.

### What the passer knows when he chooses

| Measure | Torso only | Game's looks | Research scan rule | Perfect vision (not playable) |
| --- | ---: | ---: | ---: | ---: |
| Direct receptions per five minutes | 12.5 | 12.8 | 16.3 | 17.2 |
| Passes per five minutes | 32.0 | 31.0 | 36.4 | 38.4 |
| Teammates remembered, all the time (of 10) | 8.43 | 8.53 | 9.90 | 9.97 |
| Teammates seen in the last 0.6 s, all the time | 7.66 | 8.03 | 9.48 | 9.86 |
| **When a kick is chosen:** teammates seen in the last 0.6 s | 7.06 | 7.53 | 9.33 | 9.85 |
| teammates forgotten | 1.84 | 1.42 | 0.08 | 0.01 |
| mean age of a remembered teammate (s) | 0.20 | 0.19 | 0.14 | 0.03 |
| opponents seen in the last 0.6 s (of 11) | 8.60 | 9.29 | 10.05 | 10.70 |
| mean age of a remembered opponent (s) | 0.17 | 0.15 | 0.14 | 0.05 |
| **passes the value step scores** | 6.95 | 7.45 | 9.24 | 9.77 |
| **When the choice was a pass:** passes scored | 7.80 | 7.93 | 9.45 | 9.79 |
| mean age of a remembered teammate (s) | 0.16 | 0.17 | 0.11 | 0.03 |
| Ball seen in this observation | 77.6% | 83.3% | 81.5% | 84.3% |
| Ball remembered but not seen | 16.7% | 13.9% | 15.8% | 13.6% |
| Believed ball outside the view cone | 4.30% | 0.02% | 2.27% | 0 |
| Turns of 60 degrees or more per player-minute | 0 | 8.8 | 68.8 | 8.3 |

- The passer only scores a teammate seen in the last 0.6 seconds (`mate.age > .6` in `chooseKick`), and both the common brain and the 11v11 value take two points off per second of age. A teammate behind the shoulder is not a worse option. He is not an option.
- With the game's looks the passer scores 7.45 passes per choice. With the rule he scores 9.24. Perfect vision scores 9.77. The rule recovers 77% of the gap, and 80% of the gap in direct receptions.
- The game's looks buy little over no looks at all: 7.53 teammates against 7.06, 12.8 receptions against 12.5. Their value is the ball: it is seen 83% of the time against 78%.
- The game's looks keep the ball in the cone 99.98% of the time. The rule gives up 2.3% of that. What hides the ball is mostly a body in the way (14% of observations under every arm), which no look cures.
- Opponents are not the cause. The passer has seen 9.3 of 11 recently under the game's looks and 10.0 under the rule, and their mean age barely moves.

### Which part of the rule carries the gain

The rule has three parts. Each arm removes one. Same openings, paired with the game's looks, one opening is one unit (six openings, so the intervals use Student's t with five degrees of freedom).

| Arm | Direct receptions per five minutes | 95% interval | Gained / lost | Teammates seen when choosing | Believed ball outside the cone | Turns per player-minute |
| --- | ---: | --- | --- | ---: | ---: | ---: |
| The whole rule | +3.50 | [+0.29, +6.71] | 5 / 1 | 9.33 | 2.3% | 68.8 |
| Without the stalest teammate (torso vision and the shoulder glances) | +0.67 | [-3.87, +5.20] | 3 / 3 | 7.94 | 3.9% | 46.1 |
| Without the shoulder glances | +4.46 | [+1.12, +7.80] | 6 / 0 | 9.44 | 2.4% | 44.9 |
| Without the clamp that keeps the ball in the cone | +1.38 | [-3.76, +6.51] | 4 / 2 | 9.42 | 8.8% | 74.4 |
| Torso only | -0.33 | [-4.72, +4.05] | 3 / 3 | 7.06 | 4.3% | 0 |
| Perfect vision (not playable) | +4.38 | [+0.24, +8.51] | 4 / 2 | 9.85 | 0 | 8.3 |

- **Refreshing the stalest teammate carries the gain.** Remove it and the passer is back to 7.9 teammates and the gain is gone. Keep it alone with the clamp and nothing is lost.
- **The shoulder glances add nothing.** The rule spends a quarter of its time on them. Looking at the teammate seen longest ago already sweeps both sides: 0.07 teammates are forgotten at a kick choice with or without the glances.
- **The clamp is needed.** Without it the player sees just as many teammates and passes just as often (38.1 passes against 36.4) but the ball is outside his view four times as often and the receptions do not follow (+1.4 against +3.5).
- Six openings are few. The intervals of the two failing arms overlap the rule's. The belief columns, which rest on about 4,500 kick choices per arm, are what separates them.

**The cause in one sentence:** the game treats watching the ball as centring it, which wastes the width of the view cone, so teammates behind the player go stale and drop out of the passer's options. The smallest rule that fixes it is the rule's first and third parts and nothing else: turn towards the teammate seen longest ago, as far as the ball stays in the cone.

## The option in the game's own attention code

[`lookAround`](../../../../src/small-match/perception/gaze.ts) is one pure function of the player's belief, applied by `makeBrain` after the brain's own `attention` choice when the brain option `lookAround` is on:

- **When.** The brain's look is at the ball (every `trackBall` look and the ball part of `checkCover`), or there is no look (the eyes would return to the torso). A glance away from the ball that the brain asked for is kept: the receiver's shoulder check, the presser's inside glance and the carrier's look infield.
- **Where.** Towards the remembered teammate seen longest ago, turned no further than keeps the believed ball inside the view cone with one gaze step (20 degrees, the motor's turn per observation) to spare. The cone's width is the sensor's own `viewCutoff` for this player's peripheral ability and current speed.
- **Nothing else.** With no ball in the belief, or every remembered teammate seen in this observation, the brain's look is unchanged. The sensor, the gaze motor, the decisions and the kick are untouched.

It is the research rule's stalest-teammate look and its clamp, stated once in the game's terms: no shoulder timer, no action table, no hold time, and no constant that is not already the sensor's or the motor's.
In the research core a team switches it on with `"lookAround": true` ([specs/around.json](specs/around.json)).

### On development openings

The same six openings as the trace, so the game's looks column is the same games. [results/trace-dev-option.json](results/trace-dev-option.json) has every figure. [trace.ts](trace.ts) records the look the brain holds after the option.

| Measure | Game's looks | Look around | Research scan rule |
| --- | ---: | ---: | ---: |
| Direct receptions per five minutes, paired difference | | +2.79 [-0.02, +5.60], 5 / 1 | +3.50 [+0.29, +6.71], 5 / 1 |
| against intensity / against the low block | | +5.25 / +0.33 | +5.17 / +1.83 |
| Passes per five minutes, paired difference | | +6.58 [+3.34, +9.83], 6 / 0 | +5.38 [+1.41, +9.34], 5 / 1 |
| Shots per five minutes, paired difference | | +0.12 [-0.70, +0.95] | +0.38 [-0.81, +1.56] |
| Possession | 37.0% | 49.3% | 46.0% |
| Look at the ball / away from it / none | 90.0% / 2.4% / 7.7% | 15.2% / 81.2% / 3.6% | 8.0% / 90.1% / 1.9% |
| Turns of 60 degrees or more per player-minute | 8.8 | 38.4 | 68.8 |
| Believed ball outside the view cone | 0.02% | 1.69% | 2.27% |
| Ball seen in this observation | 83.3% | 81.6% | 81.5% |
| **When a kick is chosen:** teammates seen in the last 0.6 s | 7.53 | 9.18 | 9.33 |
| teammates forgotten | 1.42 | 0.20 | 0.08 |
| passes the value step scores | 7.45 | 9.10 | 9.24 |
| Contact bursts per minute of possession | 2.75 | 2.20 | |
| Covering or pressing: ball seen in this observation | 85.1% | 83.6% | |
| Covering or pressing: opponents seen in the last 0.6 s (of 11) | 8.79 | 9.87 | |
| Keeper: ball seen in this observation | 62.4% | 65.5% | |

Intervals are Student's t over six openings. The option closes 71% of the gap to perfect vision in passes scored (the rule 77%) and delivers 80% of the rule's gain in direct receptions, all of it against intensity on these openings. The covering and keeper rows are the check that the spare width does not cost the defending side its view of the ball: the defender sees the ball 1.5 points less often and knows one more opponent. These rows also move with possession, so they are a check, not an effect.

## Results

Final openings 670,010,000 to 670,010,015, fifteen minutes from kickoff, against intensity and the low block, from both sides. 64 games per arm, 192 in all, scored once after the option was frozen at `c0732db`.
One opening is one unit: its four games (two opponents, two sides) are averaged before any interval. Intervals are the normal 95% interval, with the bootstrap beside the headline. Per team per fifteen minutes.

| Measure | Game's looks | Look around | Research scan rule | Look around minus game's looks | Gained / equal / lost | Rule minus game's looks |
| --- | ---: | ---: | ---: | --- | --- | --- |
| **Direct receptions** | 42.9 | 50.5 | 49.2 | **+7.66 [+4.74, +10.57]**, bootstrap [+4.88, +10.39] | 14 / 0 / 2 | +6.27 [+4.02, +8.52] |
| **Shots** | 2.48 | 3.95 | 3.73 | **+1.47 [+0.51, +2.43]** | 12 / 1 / 3 | +1.25 [+0.57, +1.93] |
| Goals | 0.27 | 0.30 | 0.23 | +0.03 [-0.14, +0.20] | 6 / 3 / 7 | -0.03 [-0.25, +0.18] |
| Goals conceded | 0.16 | 0.08 | 0.06 | -0.08 [-0.22, +0.06] | | -0.09 [-0.21, +0.02] |
| **Goal difference** | +0.11 | +0.22 | +0.17 | **+0.11 [-0.14, +0.36]** | 5 / 6 / 5 | +0.06 [-0.21, +0.34] |
| Shots against | 1.63 | 0.41 | 0.42 | -1.22 [-1.71, -0.73] | | -1.20 [-1.56, -0.84] |
| Passes | 101.1 | 112.2 | 112.5 | +11.1 [+6.9, +15.2] | 14 / 0 / 2 | +11.4 [+7.9, +14.9] |
| Possession | 36.7% | 46.1% | 48.1% | +9.4 points [+6.1, +12.7] | 15 / 0 / 1 | +11.5 points |
| Turnovers | 35.6 | 40.4 | 41.4 | +4.8 [+3.7, +6.0] | | +5.8 [+3.9, +7.7] |

| Opponent | Direct receptions: looks, option, rule | Option minus looks | Rule minus looks | Shots: looks, option | Option minus looks |
| --- | --- | --- | --- | --- | --- |
| Intensity | 41.7, 50.0, 49.8 | +8.28 [+4.21, +12.35] | +8.06 [+3.50, +12.62] | 0.03, 0.22 | +0.19 [-0.03, +0.40] |
| Low block | 44.1, 51.1, 48.6 | +7.03 [+3.39, +10.68] | +4.47 [+0.83, +8.11] | 4.94, 7.69 | +2.75 [+0.88, +4.62] |

**Verdict by the registered rule: win.** Both intervals of the paired difference in direct receptions are above zero, and the goal-difference interval is not entirely below zero. (The `verdict` field inside [results/final-around.json](results/final-around.json) is the core's goal-difference rule and reads `null`. The rule registered for this study is the one above.)

- **Shots moved, goals did not.** Shots rose by 1.47 [+0.51, +2.43], 12 openings gained and 3 lost, almost all of it against the low block. Against intensity the possession plan barely shoots under any look in its first fifteen minutes. Goals scored +0.03 [-0.14, +0.20], conceded -0.08 [-0.22, +0.06], goal difference +0.11 [-0.14, +0.36]: a null. At 0.27 goals a team per fifteen minutes, 16 openings cannot see a change of the size the shots suggest.
- **The extra play is possession, territory and the opponent's shots.** The team keeps the ball 9.4 points more, spends 12.6 points more of the time in the opponent's half and 8.6 points more in the final third, and the opponent takes 1.22 fewer shots (from 1.63 to 0.41).
- **The option recovers all of the research rule's gain.** Paired directly on the same games, the option minus the rule: direct receptions +1.39 [-1.76, +4.54], shots +0.22 [-0.59, +1.03], goal difference +0.05 [-0.13, +0.23] ([results/final-around-vs-rule.json](results/final-around-vs-rule.json)). No detectable difference, from one function with no timers, no action table and no shoulder glances.
- **Against the prediction.** Registered +6 receptions, +0.8 shots, +0.1 goal difference. Observed +7.66, +1.47, +0.11. Receptions landed inside the predicted range, shots above it.
- More passes bring more turnovers (+4.8) and more recoveries (+5.5): the team passes into more contested ground and wins the ball back sooner.

### Contact bursts

| Arm | Bursts | Possession | Bursts per minute of possession | Against intensity | Against the low block |
| --- | ---: | ---: | ---: | ---: | ---: |
| Game's looks | 954 | 36.7% | 2.71 | 3.01 | 2.38 |
| Look around | 1,099 | 46.1% | 2.49 | 2.63 | 2.33 |
| Research scan rule | 1,088 | 48.1% | 2.35 | 2.74 | 1.93 |

Bursts rise 15% with the option and possession rises 26%, so bursts per minute of possession fall 8%. The rise in contact bursts is the extra time on the ball, not a new contact pattern. On development openings the extra bursts were in the final third (1.5 against 0.7 a game) and fewer were in the team's own third (0.5 against 1.4), as possession moved upfield. Repeat strikes and concentrated contacts are zero in every arm. The furthest a runner left the pitch is 1.0 m for the game's looks, 1.1 m for the option and 1.4 m for the rule.
I did not watch replays of gained and lost openings: the protocol asks for three of each, and this study only read event logs.

### When both teams look around

Both teams with the option against both teams without, the same final openings and sides, the possession plan against intensity and the low block (each with or without the option). 128 games, 64 of them shared with the final. [results/both.json](results/both.json).

| Measure | Neither team | Both teams | Difference | Gained / equal / lost |
| --- | ---: | ---: | --- | --- |
| Direct receptions, both teams together | 73.6 | 80.8 | +7.20 [+3.63, +10.78] | 14 / 0 / 2 |
| Passes, both teams together | 167.5 | 188.6 | +21.0 [+15.9, +26.2] | 16 / 0 / 0 |
| Shots, both teams together | 4.11 | 3.45 | -0.66 [-1.89, +0.58] | 5 / 2 / 9 |
| Goals, both teams together | 0.42 | 0.28 | -0.14 [-0.37, +0.09] | 6 / 2 / 8 |
| Contact bursts, both teams together | 29.5 | 34.3 | +4.75 [+1.23, +8.27] | 12 / 0 / 4 |
| Possession team: direct receptions | 42.9 | 46.9 | +3.98 [+1.00, +6.97] | 11 / 0 / 5 |
| Possession team: shots | 2.48 | 2.94 | +0.45 [-0.55, +1.46] | |
| Possession team: goal difference | +0.11 | +0.22 | +0.11 [-0.10, +0.31] | 8 / 4 / 4 |
| Possession team: possession | 36.7% | 41.9% | +5.3 points [+2.6, +7.9] | |

The match gets more passing and more receptions, and the possession team keeps a smaller but clear gain (+4.0 receptions against +7.7 when only it scans). Shots and goals for the match are within noise, as registered. The registered guess of +10 receptions for the match came out at +7.2.

### The option on an intensity-plan team

The intensity plan with the option against the intensity plan without, against the possession plan (the game's looks) and the low block, the same final openings, both sides. 128 games, 32 of them shared with the final. [results/intensity-team.json](results/intensity-team.json).

| Measure | Pooled difference per team per fifteen minutes | 95% interval | Gained / equal / lost | Against possession | Against the low block |
| --- | ---: | --- | --- | --- | --- |
| Direct receptions | +3.58 | [+0.83, +6.33] | 12 / 0 / 4 | +2.34 [-1.18, +5.86] | +4.81 [+0.36, +9.27] |
| Shots | +1.13 | [+0.28, +1.97] | 11 / 0 / 5 | -0.31 [-1.37, +0.75] | +2.56 [+0.83, +4.30] |
| Goal difference | +0.09 | [-0.11, +0.30] | 6 / 5 / 5 | | |
| Goals | +0.11 | [-0.10, +0.31] | | -0.06 | +0.28 [-0.05, +0.62] |
| Passes | +7.2 | [+3.5, +10.9] | | | |
| Possession | +6.0 points | [+4.0, +8.0] | 15 / 0 / 1 | +1.2 points | +10.7 points |

As registered, the gain is about half the possession plan's (+3.6 against +7.7): the intensity plan prices forward progress above a safe short pass, so a teammate it rediscovers is less often the one it picks. Against the low block, where the ball has to go round a set defence, it gains as much in shots as the possession plan does. Contact bursts rose 6% against possession (possession +1.2 points) and 19% against the low block (possession +10.7 points).

### The second situation: 3v3 players with no look of their own

The 3v3 default is torso vision: no `attention`, so every look is "none". With the option on, a player keeps the ball inside his view and sweeps towards the stalest of his two teammates. One-minute games against the held-out 3v3 panel (compact, stretched, intermediate, unfamiliar, ball-tracking), final split from offset 20,000, seeds 670,020,000 to 670,020,063, both sides: 1,280 games. [results/small-match.json](results/small-match.json).

| Measure | Paired difference per game | 95% interval | Gained / equal / lost |
| --- | ---: | --- | --- |
| Direct receptions | -0.05 | [-0.20, +0.10] | 27 / 4 / 33 |
| Passes | +0.18 | [-0.07, +0.44] | 34 / 1 / 29 |
| Goals | +0.03 | [-0.04, +0.09] | 33 / 7 / 24 |
| Goals conceded | -0.08 | [-0.14, -0.02] | 23 / 12 / 29 |
| Goal difference | **+0.106** | **[+0.010, +0.203]**, bootstrap [+0.013, +0.200] | 37 / 2 / 25 (sign test p = 0.16) |
| Possession | +1.5 points | [-0.2, +3.2] | |

Not what I registered. I expected about +0.1 receptions and goal difference inside ±0.08. Receptions did not move, and goal difference rose by about 0.1 a minute, through fewer goals conceded.
On a 32 by 22 m pitch two teammates are rarely stale, so the stalest-teammate half of the option has little to do. What changes is that a torso-vision player now keeps the ball in his view. That reading is an interpretation: I did not trace 3v3 beliefs.
The goal-difference interval only just clears zero, the sign test does not, and experiment 06 saw a 3v3 validation gain of the same size vanish on its final seeds. Treat it as a lead to replicate, not a result. Contact bursts rose 5.9% with possession up 1.5 points, 2.8% per minute of possession (10% against the intermediate opponent).

### Ladder

[ladder.json](ladder.json) ranks the three arms in direct receptions per team per fifteen minutes on the final openings: the game's looks 42.9 (the anchor), the research scan rule 49.2 [46.9, 51.4] and the option 50.5 [47.6, 53.5]. Each interval is the baseline plus the arm's paired difference.

### Turning it on by default

The last commit on this branch is the proposal, kept separate so it can be dropped: `lookAround: true` in the 11v11 brain's options in [decisions.ts](../../../../src/eleven/decisions.ts). The 3v3 small match keeps its default: its one check gave a goal-difference gain I did not predict, which needs replicating first. Owner: perception and attention, in the [handoff table](../../../../docs/HANDOFF.md#who-changes-what).

- **Hashes.** Every 11v11 replay changes. `tools/play-match.ts --seconds 180`:

  | Seed | Passes in 180 s, before and after | eventHash after | finalHash after | coachHash after |
  | --- | --- | --- | --- | --- |
  | 83167 | 26, 42 | `a23bd807853d1f11…` | `2ce3c977fb40684e…` | `96b9579fd80e4891…` (an adjustment where there was none) |
  | 20261220 | 29, 43 | `a4d0fd5a8776dc17…` | `0a34820e56909250…` | `4f53cda18c2baa0c…` (no adjustment where there was one) |
  | 4242 | 40, 40 | `c5f295b59f1cea96…` | `00fe2c7bd317a977…` | `c461b1c3b143f84e…` (an adjustment where there was none) |

- **Tests.** With the flip alone, 213 of 216 pass. Three fail, each for a reason the flip intends:
  - `eleven-outlets`: *a receiver can glance inside during a pass…* asserts the eyes end where they started, on the ball. With the option they end on the ball's side of the view, turned towards the teammate the glance found.
  - `eleven-shape`: *a pressing defender can check for cover…* asserts the same after the presser's glance ("finish the glance and face the ball again").
  - `eleven-recording`: *a coach adjustment on the whistle is logged exactly once* needs a coaching adjustment in the first five minutes of the default opening. With the option the match takes a different course and the first adjustment on that opening comes at 881 s.
- **The commit adapts them without loosening what they test.** The two glance tests build their brain with the option off through the existing `tune` argument, so they still check the glance itself, and both still assert that the ball never leaves the view. The coaching probe uses opening 42, where the first adjustment comes at 50 s. With these, `npm test` passes 216 of 216, `tsc --noEmit` is clean and the research core's 8 checks pass.
- After the flip the research specs that mean "the game's looks" need `"lookAround": false` (see Reproduce).

## Improvements

One entry per validation iteration, written before the next run. Validation openings 665,000,000 to 665,000,005, fifteen minutes, both opponents, both sides.

| # | Expected | Observed | Change made |
| --- | --- | --- | --- |
| 1 | The option as committed in `c0732db`. Direct receptions about +6 per fifteen minutes, shots about +0.8, goal difference near zero, and the research rule a little ahead of the option on the same openings. | Option against the game's looks, 6 openings, 48 games: direct receptions **+5.96** [+2.05, +9.86], bootstrap [+2.29, +9.25], 5 gained and 1 lost; +7.25 against intensity, +4.67 against the low block. Shots +0.71 [-0.78, +2.19]. Goal difference +0.21 [-0.14, +0.55]. Passes +15.0, possession +6.3 points, turnovers +4.4. Bursts per minute of possession 2.59 to 2.71 against intensity and 2.10 to 1.99 against the low block. The research rule on the same openings: direct receptions +4.79 [+0.88, +8.70], shots +1.50 [+0.14, +2.86], goal difference 0.00 [-0.28, +0.28]. | **None. Frozen at `c0732db`.** The option met its registered expectation and matched the rule in receptions. The rule's larger shot gain is inside both shot intervals and nothing in the trace explains it, so changing the option to chase it would be tuning on six openings. |

## Limits

- **The sensor's view cone has a hard edge.** Inside it the ball and the players are seen as clearly as at its centre. The option's gain rests on that: it moves the ball from the centre of the view to its edge. Real peripheral vision reads speed and spin worse than central vision. With a graded sensor the option would trade some ball reading for teammates, and this study cannot price that trade.
- **Two opponents, both hand-written plans**, and one team plan with the option in the final (possession). The intensity-plan check is smaller and was run once on the final openings.
- **Fifteen minutes from kickoff, not whole matches.** Fatigue, substitutions, the score, the second half and set-piece-heavy phases are not covered.
- **Goals are rare.** The baseline scored 17 goals in 64 fifteen-minute games. Goal difference has little power at this sample, so the null on goals is a null, not evidence of no effect.
- **The trace is development data**: six five-minute openings. The belief columns rest on thousands of kick choices, the reception columns on six openings.
- **The covering and keeper checks move with possession**, so they show the option does not cost the defending side its view of the ball, not what it would do at equal possession.
- **No replays were watched.** The protocol asks for three gained and three lost openings before believing a number. Clips were chosen from event logs.
- **One validation iteration, no change.** The option was frozen after its first validation run because it met its registered expectation. Nothing was tuned on the final.
- **The 3v3 goal-difference gain was not predicted** and its interval only just clears zero.

## Simulations

About 2,030 games and 9,050 simulated minutes (150 hours of football), 214 million player decisions. Nothing was trained.

| Part | Games | Simulated minutes |
| --- | ---: | ---: |
| Development: traces, the ablation and earlier development runs (five-minute openings) | 282 | 1,331 |
| Validation, one iteration, three arms | 72 | 1,080 |
| Final, three arms | 192 | 2,880 |
| Both teams with the option, and the intensity-plan team (shared games counted once) | 160 | 2,400 |
| 3v3 | 1,280 | 1,280 |
| Identity runs, coaching probes and clips | 46 | 80 |

The workers recorded 1.96 hours for the 1,758 pooled games. The traces, identity runs, probes and clips did not record their time. The test suite runs are not counted.
Wall-clock time was dominated by other jobs on the same laptop: a fifteen-minute game took from 10 seconds to two minutes per worker depending on the load.

## Reproduce

Run from the repository root of this worktree. The final was scored at `f91ddf6`, with the option off by default. After the default-flip commit, add `"lookAround": false` to `specs/looks.json`, `specs/intensity.json`, `specs/low-block.json` and a copy of `../06-learned-gaze/specs/rule-both11.json` to replay the same games.

```bash
py=research/intelligence/.venv/bin/python
X=research/rl/experiments/10-scan-rule
export RL_WORKERS=2
# Identity with the option off: same eventHash, finalHash and coachHash as utkarsh/learned-gaze.
for seed in 83167 20261220 4242; do node tools/play-match.ts --seed $seed --seconds 180; done
node --test tests/*.test.ts
node --test research/rl/core/*.test.ts
# Development trace and ablation (train split from offset 45,000,000).
(cd $X && "$py" trace.py looks=specs/looks.json rule=specs/rule.json rule-no-mate=specs/rule-no-mate.json \
  rule-no-shoulders=specs/rule-no-shoulders.json rule-no-clamp=specs/rule-no-clamp.json torso=specs/torso.json \
  perfect=specs/perfect.json --count 6 --offset 45000000 --out results/trace-dev.json)
(cd $X && "$py" trace.py looks=specs/looks.json around=specs/around.json --count 6 --offset 45000000 --out results/trace-dev-option.json)
# Validation iteration 1 and the final: each arm against the game's looks.
for split in "validation 5000000 6 validation-1" "final 10000 16 final"; do
  set -- $split
  for arm in around:$X/specs/around.json rule:research/rl/experiments/06-learned-gaze/specs/rule-both11.json; do
    node research/rl/core/cli.ts paired --env 11v11 --seconds 900 --candidate ${arm#*:} --baseline $X/specs/looks.json \
      --opponents $X/specs/intensity.json,$X/specs/low-block.json --experiment 06-learned-gaze --split $1 --offset $2 --count $3 \
      --out $X/results/$4-${arm%%:*}.json
  done
done
# The option against the rule on the same games, and both teams with the option against both without.
node $X/both.ts --a specs/around.json --a-opponents specs/intensity.json,specs/low-block.json \
  --b ../06-learned-gaze/specs/rule-both11.json --b-opponents specs/intensity.json,specs/low-block.json \
  --first 670010000 --count 16 --seconds 900 --out results/final-around-vs-rule.json
node $X/both.ts --a specs/around.json --a-opponents specs/intensity-around.json,specs/low-block-around.json \
  --b specs/looks.json --b-opponents specs/intensity.json,specs/low-block.json --first 670010000 --count 16 --seconds 900 --out results/both.json
# 3v3 and the intensity-plan team.
node research/rl/core/cli.ts paired --env 3v3 --candidate $X/specs/around3.json --baseline $X/specs/baseline3.json \
  --opponents heldout --experiment 06-learned-gaze --split final --offset 20000 --count 64 --out $X/results/small-match.json
node research/rl/core/cli.ts paired --env 11v11 --seconds 900 --candidate $X/specs/intensity-around.json --baseline $X/specs/intensity.json \
  --opponents $X/specs/looks.json,$X/specs/low-block.json --experiment 06-learned-gaze --split final --offset 10000 --count 16 \
  --out $X/results/intensity-team.json
(cd $X && "$py" finalize.py && "$py" clips.py)
node research/rl/core/cli.ts record --media $X/media.json --out artifacts/rl-showcase/10-scan-rule/replays
```

## Shared changes

Every file changed outside this folder, all in `c0732db` unless stated.

- `src/small-match/perception/gaze.ts`: `lookAround(view, look, peripheral)`, the option itself. A pure function of the belief.
- `src/small-match/perception/sight.ts`: `viewCutoff(peripheral, speed)` exported, so the option asks the sensor for the cone's width instead of restating it. The sensor computes the same number as before.
- `src/small-match/player.ts`: the brain option `lookAround?: boolean`, off by default. With it on, `makeBrain` keeps gaze memory even without an `attention` hook and passes the hook's look through `lookAround`.
- `tests/small-gaze.test.ts`: one check. A teammate walking behind the shoulder stays in memory with the option and is forgotten without it, the ball is never lost, and a glance the brain asked for is left alone.
- `research/rl/core/spec.ts`: `TeamSpec.lookAround?: boolean`, opt-in, both formats.
- `research/rl/core/arena.ts`: passes `lookAround` to the 3v3 brain and, through the existing `tune` wrapper, to the 11v11 brain when a spec sets it. A spec without it builds exactly as before.
- `research/rl/README.md`: one line documenting the spec field.
- Last commit only, the proposal: `src/eleven/decisions.ts` sets `lookAround: true` for the 11v11 brain; `tests/eleven-outlets.test.ts` and `tests/eleven-shape.test.ts` build their glance brains with the option off; `tests/eleven-recording.test.ts` probes opening 42. See *Turning it on by default* above for the hashes and tests.

Identity with the option off, against `utkarsh/learned-gaze` at `dc5db1c`:

| Seed | eventHash | finalHash | coachHash |
| --- | --- | --- | --- |
| 83167 | `9cbbed8ee4885f15…` | `117b9837c8dac66d…` | `4f53cda18c2baa0c…` |
| 20261220 | `376da3d5eceebb3c…` | `e4ce20b2ec15122d…` | `86b6061bd2fcbc82…` |
| 4242 | `bafede7f5ed91079…` | `fadba06521462cc4…` | `4f53cda18c2baa0c…` |

`tools/play-match.ts --seconds 180`, identical before and after for all three hashes on all three seeds. `npm test`: 216 pass, 0 fail (215 before, plus the new check). `node --test research/rl/core/*.test.ts`: 8 pass, including the 3v3 identity check.
