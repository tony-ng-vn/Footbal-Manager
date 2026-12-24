# Finishing eval: does the RL finishing gain hold, reach real matches, and stack?

Group `finishing`, seed sub-block 1,130,000,000 to 1,130,999,999.
Finishing is the skill where the RL work gained most: experiment [07](../../experiments/07-finishing-vs-keeper/REPORT.md) learned a correction to the forward's request, and follow-up [09](../../experiments/09-shot-placement/REPORT.md) wrote the cause into the hand-written player as `placeContact`.
This eval asks three questions of those two pieces of work, on seeds neither has seen.

1. Does the drill gain hold on fresh chances once the results are broken down?
2. Does it carry over into real matches with keepers, in the 11v11 game and in 3v3?
3. Do 07 and 09 stack?

## Expectation

Written, committed and pushed before any final number exists.
Development used seeds 1,130,000,000 to 1,130,001,299 (drill plumbing, 300 chances on every arm and a 1,000-chance probe) and 1,130,000,001 to 1,130,000,004 (one 90-minute 11v11 match, five 3v3 openings). None of them is reused below.

### What is compared

| Arm | What it is |
| --- | --- |
| Hand-written | The game's 11v11 forward ([`squadBrain`](../../../../src/eleven/decisions.ts), shirt 9) unchanged |
| `placeContact` | The same forward with 09's option on: the boot contact is placed so the ball leaves along the aim, and the corner aims move out |
| Learned, legal leg | 07's frozen forward trained under the trial leg limit ([`final-legal.json`](../../experiments/07-finishing-vs-keeper/weights/final-legal.json)) |
| Learned, unlimited leg | 07's frozen forward trained without the limit ([`final-unlimited.json`](../../experiments/07-finishing-vs-keeper/weights/final-unlimited.json)) |
| `placeContact` + learned | Each learned correction applied to the request of the forward with `placeContact` on |

Every arm plays on two legs: **no leg limit**, which is the game's motor, and **the legal leg**, 07's trial limit of 7.557 m/s relative to the runner, on every player.
The game has no leg limit, so the no-limit rows are how the game plays. The legal-leg rows check 07's own numbers on fresh chances.

### Seeds

| Use | Seeds |
| --- | --- |
| Development (spent) | 1,130,000,000 to 1,130,099,999 |
| Drill final, familiar condition | 1,130,100,000 to 1,130,109,999: 10,000 chances, every arm on both legs |
| Keeper panels | 1,130,100,000 to 1,130,103,999: the first 4,000 drill final chances, so each panel is paired with the familiar condition on the same ball and forward |
| 11v11 final | 1,130,200,000 to 1,130,200,047 |
| 3v3 final | 1,130,300,000 to 1,130,301,999 |
| `placeContact` 3v3 identity check | 1,130,390,000 to 1,130,390,049 |
| Clips | Final seeds once scored, and 1,130,800,000 onward for drill moments. Never quoted as statistics |

### 1. The drill on fresh chances

- **Design.** 07's drill, unchanged: a moving ball 8 to 20 m from goal, one forward, the game's keeper, a chasing defender on half the chances, eight seconds. Eval harness: [`chances.ts`](chances.ts), whose `check` command proves its copy of the drill loop plays exactly what 07's `drill.ts` plays (1,440 episodes, every arm, both legs, two conditions).
- **Primary metric.** Direct goals per 100 chances: the ball crosses the line after only the forward touched it. Paired by chance, normal and bootstrap 95% intervals from [`core/stats.ts`](../../core/stats.ts). A win needs both intervals above zero.
- **Reported beside it.** On-target rate (the ball's starting line crosses between the posts), how far the keeper stands from that line at the strike, aim error against the forward's own request (positive is away from the goal's centre), what happened to the shot (goal, keeper save, blocked, wide, over the bar), time to the shot, and 07's strict count with every chance that has a contact burst scored as no goal for both arms.
- **Breakdown.** Distance band (8 to 11, 11 to 14, 14 to 17, 17 to 20 m), angle from the centre line (0 to 0.25, 0.25 to 0.5, 0.5 to 0.75 rad), defender present or absent, incoming ball speed (1 to 2, 2 to 3, 3 to 4, 4 to 5 m/s) and whether the ball rolls towards the forward.

Expected, from 07's and 09's finals and the 300 development chances:

| Comparison, per 100 chances | Legal leg | No leg limit (the game) |
| --- | --- | --- |
| Learned (legal) minus hand-written | +10 (+8 to +12): a win | +6 (+4 to +8): a win |
| Learned (unlimited) minus hand-written | +10 (+8 to +12): a win | +15 (+13 to +18): a win |
| `placeContact` minus hand-written | +3.3 (+2 to +5): a win | +6 (+4 to +8): a win |

- The gain should be positive in every distance and angle band when no defender is present, and smaller with a defender present. I register no expectation about how it changes with distance, angle or ball speed.
- The cause should stay what 07 and 09 found: the hand-written ball starts on a line about 0.6 m from the keeper, the learned and placed balls about 1.4 to 1.6 m from him. The hand-written ball leaves about 0.08 rad inside its aim, the placed ball within about 0.02 rad, the learned ball about 0.04 rad outside. The learned forward misses the target more often (on target about 75% legal, 88% unlimited, against 94% hand-written).

### 2. Do 07 and 09 stack?

- **Rule.** They stack if `placeContact` + learned beats the learned forward alone, with both intervals above zero, on the leg that forward was trained for: `placeContact` + legal minus legal on the legal leg, and `placeContact` + unlimited minus unlimited with no limit. The same comparisons on the other leg, and against `placeContact` alone, are reported beside it.
- **Expected: they do not stack.** Both fix the same cause, the ball leaving inside the aim. The learned correction already pushes the ball outside the hand-written aim, and `placeContact` both moves the aim towards the post and puts the ball on it. Together they over-correct: more shots wide (on target 40% to 65%), the keeper further from the line, and direct goals level or lower, between −4 and +1 per 100. A null or a loss.

### 3. Real matches

**11v11.**
- **The hook.** The 07 policy corrects the player's request (step, facing, swing). The 11v11 brain had no hook at that level when this was written. The game-runtime agent is adding an optional one; this eval uses it, or adds the smallest optional hook itself if it does not arrive, off by default with default play byte-identical. The correction is active only while a player's own hand-written plan is a shot at goal, which is 07's 3v3 transfer rule. It is applied to every outfield player of the candidate team, never to the keeper, on the game's motor (no leg limit). If the hook cannot give the policy its stride phase, the policy reads zero there. On 1,000 development chances that cost the unlimited forward 0.7 points and the legal forward 2 points, so the drill is also scored that way for the arm that goes into matches.
- **Fixture.** The research arena's 11v11 fixture: regulation pitch, offside, two halves of 45 minutes, **full 90-minute matches**. The candidate team is the game's intensity plan (the reference away side, its own abilities). The opponent is the game's possession plan, hand-written. The baseline is the same intensity team without the change, on the same opening and side. Every opening is played from both sides. The intensity side is chosen because finishing needs shots: in the development match it took 12 shots in 90 minutes and the possession side none.
- **Arms and openings.** The finisher with the unlimited-leg weights on 48 openings (1,130,200,000 to 1,130,200,047). The finisher with the legal-leg weights, `placeContact`, and `placeContact` + finisher (unlimited weights) on the first 24 of them.
- **Primary metric.** Goals per 90 by the candidate team, paired per opening (the mean of its two sides), with the normal and bootstrap intervals. A win needs both above zero.
- **Reported beside it.** Goal difference per 90, shots per 90, goals per shot (pooled, with a bootstrap over openings), shots on target, shots against, and the exploit flags.
- **Expected.** Match shots come under pressure, and in the drill a close defender erases most of the gain (07: +0.7 points with the defender starting close). So goals per shot should rise less than in the drill: by 20% to 50% for the finisher with the unlimited-leg weights, about +0.2 to +0.5 goals per 90. With about 12 shots per team and 90 minutes, 48 openings give an interval of about ±0.3 to ±0.4, so **the most likely verdict is no clear difference with a positive point estimate**. `placeContact`: 0 to +0.2, a null. `placeContact` + finisher: no better than the finisher alone.

**3v3.**
- **Design.** 07's transfer check on 2,000 fresh openings ([`small.ts`](small.ts)): per opening, two ordinary sides, then the learned side from both ends against an ordinary side, one minute each. Every player has the same leg.
- **Arms.** Legal weights on the legal leg (07's own check), legal weights with no limit, unlimited weights with no limit (how the game would play it), unlimited weights on the legal leg.
- **Metric.** Goal difference per game for the learned side, one opening one unit. A win needs both intervals above zero.
- **Expected.** Legal weights on the legal leg: +0.08 (+0.05 to +0.11), a win, as in 07. With no leg limit: smaller but positive, +0.03 to +0.08, because a 4 m goal with no keeper leaves less to gain from placement and nothing from the run-up. `placeContact` is not scored in 3v3: 09 found that 3v3 never reaches the code it changes. The identity check expects 50 identical openings out of 50.

### 4. Keeper robustness

The engine's keeper saves with his feet only. Nothing in the game is changed here. Each panel varies the defending side through settings that already exist, on the 4,000 keeper-panel chances, every arm on both legs.

| Panel | What changes |
| --- | --- |
| Keeper on his line, keeper far out | 07's held-out drill conditions: starting depth 0.1 to 0.4 and 1.5 to 2.0 of his step |
| Defender close | 07's held-out condition: a defender always, starting 2.5 to 4 m from the ball |
| Narrow and wide view cone | The keeper's `peripheral` ability at +0.2 and −0.2 |
| Reference keeper | The game's reference keeper abilities (peripheral −0.08, lead 1) |
| Defending side looks around | The game's `lookAround` option (10) on the whole defending side |
| Defending side places contact | The game's `placeContact` option (09) on the defending side |
| Intensity defence, low-block defence | The defending side uses the intensity plan or the research low block |

- **Rule.** A gain is robust to a panel if learned minus hand-written (and `placeContact` minus hand-written) stays a win there by the same rule. The change from the familiar condition on the same chances is reported.
- **Expected.** Every gain holds in every keeper panel, as 07 found for the starting depth. With the defender close every arm scores about once in a hundred chances and the gains shrink to under 2 points, possibly a null for `placeContact` on the legal leg. The view cone and the reference abilities change little, because the keeper keeps the ball in view. The engine has no keeper reaction or positioning setting beyond these: the keeper's positioning (`guard`) has no parameter, and `lead` only changes how far a pass leads a teammate.

### Budget

At most two simulation workers. About 120,000 drill chances on the familiar condition and 480,000 on the keeper panels, 20,000 3v3 games, and about 340 full 11v11 matches (roughly 5 to 8 CPU hours, most of it the matches).

## Results

Everything below was scored once, after the expectation above was pushed (`4d28bebd`).
Summaries are in [`logs/`](logs/) and the campaign rows in [`results.json`](results.json).

### Answers

1. **Drill gain on fresh chances: yes, every registered row is a win.** These are 10,000 fresh chances, scored with no leg limit as the game plays. The unlimited-leg finisher adds +14.6 direct goals per 100 chances (+13.7 to +15.5), `placeContact` +7.3 and the legal-leg finisher +8.0. The gain is placement: the keeper stands 1.4 m from the shot's line instead of 0.7 m. It grows with distance and shrinks to a quarter with a chasing defender.
2. **Carry-over into matches: yes.** In 11v11, full 90-minute matches on 48 openings, the finisher adds **+0.73 goals per 90 (+0.45 to +1.01)**, and goals per shot rise from 0.128 to 0.247. In 3v3, on 2,000 openings, it adds +0.057 goal difference per game (+0.031 to +0.084). The game's own match paths reproduce these games exactly. `placeContact` alone is a null in 11v11 (+0.19) and does nothing in 3v3.
3. **Do 07 and 09 stack? No, not in the game.** In the drill, `placeContact` adds +1.1 (+0.3 to +1.9) to the unlimited-leg finisher, a small registered win against my expectation. That win is a null in every keeper panel, and a loss for the legal-leg finisher (−5.3 on its leg). In 11v11 the stack equals the finisher alone (+0.02 on 24 openings, −0.04 on 48). Both fix the same fault. Together they push the ball past the post: on target falls from 89% to 54%.
4. **Keeper robustness: every gain holds in every panel.** Of the engine's keeper settings, only his starting depth and a close defender change the outcome.

### 1. The drill on fresh chances: the gain holds, and it is a gain in placement

10,000 fresh chances (1,130,100,000 to 1,130,109,999), familiar condition, every arm on the same chances ([`logs/drill-familiar.json`](logs/drill-familiar.json)).
Direct goals per 100 chances, and the paired difference from the hand-written forward with its normal 95% interval. The bootstrap interval agrees to 0.05 everywhere.

| Arm | No leg limit (the game) | Difference | Legal leg | Difference |
| --- | ---: | --- | ---: | --- |
| Hand-written | 10.96 | | 4.75 | |
| `placeContact` | 18.27 | +7.31 (+6.59 to +8.03) | 8.62 | +3.87 (+3.36 to +4.38) |
| Learned, legal-leg weights | 18.97 | +8.01 (+7.14 to +8.88) | 15.69 | +10.94 (+10.18 to +11.70) |
| Learned, unlimited-leg weights | 25.58 | **+14.62 (+13.71 to +15.53)** | 15.52 | +10.77 (+10.02 to +11.52) |
| `placeContact` + legal weights | 12.58 | +1.62 (+0.81 to +2.43) | 10.40 | +5.65 (+4.97 to +6.33) |
| `placeContact` + unlimited weights | 26.68 | +15.72 (+14.77 to +16.67) | 14.37 | +9.62 (+8.89 to +10.35) |

- **Every registered drill row is a win, inside its registered range.** On the legal leg the learned forward gains +10.9, against 07's +10.2 and its re-run's +11.6, and `placeContact` gains +3.9 against 09's +3.3. With no leg limit, the leg the game has, the forward trained for that leg gains +14.6, `placeContact` +7.3 and the legal-leg forward +8.0 (registered: +15, +6 and +6).
- **The cause is the one 07 and 09 found.** The hand-written ball starts on a line 0.68 m from the keeper (median, no leg limit). `placeContact` moves it to 1.67 m, the learned forwards to 1.40 to 1.44 m. The hand-written ball leaves 0.048 rad inside its aim (median signed error), the placed ball 0.003 rad, the learned balls 0.039 to 0.047 rad outside. Keeper saves fall from 3,037 to 2,646 (placed) and 1,818 (learned, unlimited weights).
- **The learned forwards buy it with misses.** On target: hand-written 95%, `placeContact` 97%, unlimited weights 90%, legal weights 74%. Shots wide: 129, 113, 221 and 683.
- **Not from a faster or earlier shot.** Ball speed at the shot is within 0.6 m/s of the hand-written forward's for every arm on the game leg (16.2 m/s). The median shot comes 0.1 to 0.3 s earlier for every changed arm.
- **Not from contact bursts.** The registration above words 07's strict count as "no goal for both arms". 07's code (`lab.py`) and my first summary (`strictNoBurst` in [`logs/drill-familiar.json`](logs/drill-familiar.json)) zero a chance only for the arm that had the burst. All three versions are in [`logs/strict.json`](logs/strict.json) ([`strict.ts`](strict.ts)). With no leg limit, unlimited weights minus hand-written:
  - per arm (07's code): +13.5 (+12.7 to +14.4);
  - both arms (the registered wording): +10.8 (+10.0 to +11.6);
  - only the 7,288 chances where neither arm had a burst: +14.8 (+13.7 to +15.9).

  "Both arms" is the burst-free gain scaled by the share of burst-free chances (73%), so it is smaller without being a different result. Under every definition each arm still beats the hand-written forward: `placeContact` +7.1, +5.7 and +7.0; legal weights +5.7, +4.8 and +7.9. The unlimited-weights forward has as many chances with a burst as the hand-written one (1,554 against 1,553). The legal-weights forward has twice as many (3,014), as 07 reported.
- **The audit's finding F4 shows here too.** On the legal leg (07's setting), unlimited weights minus legal weights is +1.3 (+0.5 to +2.0) per arm, −0.8 (−1.4 to −0.2) both arms, and −1.25 (−2.2 to −0.3) on burst-free chances. 07's "unlimited ahead of legal" depends on the per-arm count. On the game's leg, the unlimited weights lead under every definition (+7.9, +4.4, +6.9).

**Breakdown, no leg limit, unlimited weights minus hand-written** (per 100 chances in each band, normal 95% interval):

| Slice | Band | Chances | Hand-written | Learned | Difference | `placeContact` difference |
| --- | --- | ---: | ---: | ---: | --- | --- |
| Distance | 8 to 11 m | 2,511 | 18.8 | 24.3 | +5.5 (+3.7 to +7.4) | +6.4 (+5.1 to +7.8) |
| | 11 to 14 m | 2,492 | 11.3 | 25.6 | +14.4 (+12.5 to +16.2) | +8.8 (+7.3 to +10.3) |
| | 14 to 17 m | 2,515 | 6.2 | 25.1 | +18.9 (+17.1 to +20.6) | +7.4 (+5.9 to +8.8) |
| | 17 to 20 m | 2,482 | 7.5 | 27.3 | +19.8 (+18.0 to +21.6) | +6.7 (+5.2 to +8.2) |
| Angle from the centre line | 0 to 0.25 rad | 3,335 | 14.1 | 34.7 | +20.6 (+18.9 to +22.4) | +6.7 (+5.3 to +8.0) |
| | 0.25 to 0.5 rad | 3,354 | 11.6 | 27.6 | +16.0 (+14.4 to +17.6) | +8.8 (+7.5 to +10.1) |
| | 0.5 to 0.75 rad | 3,311 | 7.2 | 14.4 | +7.2 (+5.9 to +8.5) | +6.5 (+5.4 to +7.6) |
| Defender | absent | 5,004 | 16.1 | 39.7 | +23.6 (+22.1 to +25.1) | +11.1 (+9.9 to +12.4) |
| | present | 4,996 | 5.8 | 11.5 | +5.6 (+4.7 to +6.5) | +3.5 (+2.8 to +4.2) |
| Incoming ball speed | 1 to 2 m/s | 2,434 | 17.6 | 35.7 | +18.0 (+16.0 to +20.1) | +10.2 (+8.5 to +11.8) |
| | 2 to 3 m/s | 2,458 | 11.5 | 27.5 | +16.0 (+14.1 to +17.9) | +9.8 (+8.2 to +11.4) |
| | 3 to 4 m/s | 2,451 | 9.1 | 24.5 | +15.4 (+13.6 to +17.2) | +5.9 (+4.5 to +7.3) |
| | 4 to 5 m/s | 2,657 | 6.1 | 15.6 | +9.5 (+8.1 to +11.0) | +3.7 (+2.6 to +4.8) |
| Ball's roll | away or across | 2,933 | 12.4 | 34.8 | +28.2 (+25.5 to +30.8) | +8.1 (+6.4 to +9.8) |
| | towards the forward | 7,067 | 10.3 | 21.7 | +10.9 (+9.9 to +12.0) | +5.0 (+4.3 to +5.8) |

- **Positive in every band, as registered.** The learned gain is a long-range, central-shot, open-goal gain. The hand-written forward's conversion falls from 18.8 to 7.5 per 100 between 8 and 20 m; the learned forward's stays at 24 to 27. A forward placing the ball 1.4 m from the keeper's line still scores from 20 m, one placing it 0.7 m from him does not.
- **It is weakest exactly where matches put shots.** With a chasing defender the gain is a quarter of what it is without (+5.6 against +23.6), and it halves at wide angles and for a fast ball rolling at the forward.
- **The legal-leg weights on the game leg have a hole close in:** at 8 to 11 m they score 17.8 per 100 against the hand-written 18.8 (−1.0). The same weights gain +5.3 there on the leg they were trained for.

### 2. Do 07 and 09 stack? On the registered rule: one small stack and one loss

| Leg | Registered test | Difference per 100 | Verdict |
| --- | --- | --- | --- |
| No leg limit (the game) | `placeContact` + unlimited weights minus unlimited weights | +1.10 (+0.32 to +1.88), bootstrap +0.35 to +1.89 | **Win: they stack, a little** |
| Legal leg | `placeContact` + legal weights minus legal weights | −5.29 (−6.02 to −4.56) | **Loss** |

Reported beside them: on the game leg, `placeContact` + legal weights is −6.39 (−7.19 to −5.59) under the legal weights alone. On the legal leg, `placeContact` + unlimited weights is −1.15 (−1.82 to −0.48) under the unlimited weights alone.

- **The registered expectation was wrong for the forward that matters in the game.** I expected no stack. With no leg limit the unlimited-weights forward gains a further 1.1 points from `placeContact`, all of it from 14 m out (+4.2 at 14 to 17 m and +4.1 at 17 to 20 m over the forward alone), and it loses 3.8 points close in (8 to 11 m).
- **The mechanism I registered is real.** Every combination over-corrects. The ball starts on a line 2.2 to 2.4 m from the keeper instead of 1.4 m, on target falls from 90% to 61% (unlimited weights) and from 74% to 38% (legal weights), and shots wide go from 221 to 586 and from 683 to 1,423. The unlimited-weights forward is accurate enough that the extra distance from the keeper pays for the extra misses at long range. The legal-weights forward is not.
- So 07 and 09 are two answers to one cause. In the game they do not add up: the stack adds 1.1 points to a 14.6-point gain, and only for one of the two learned forwards.

### 3. Real matches

#### 3v3: a small win in every arm, smaller than 07 reported

2,000 fresh openings (1,130,300,000 to 1,130,301,999), 60-second games, 20,000 games ([`logs/small.json`](logs/small.json)). Per opening, the side with the finisher plays from both ends against a hand-written side. The baseline is two hand-written sides on the same opening and leg. One opening is one unit. The finisher acts only while its player's plan is a shot at goal.

| Weights : leg | Goal difference per game | Goals for | Goals against | Goals per shot (finisher side vs hand-written) | Verdict | Registered |
| --- | --- | --- | --- | --- | --- | --- |
| Unlimited : no leg limit (the game) | **+0.057 (+0.031 to +0.084)** | +0.065 (+0.040 to +0.090) | +0.008, null | 0.111 vs 0.099 | win | +0.03 to +0.08 |
| Legal : no leg limit | +0.033 (+0.007 to +0.060) | +0.027 (+0.001 to +0.053) | −0.006, null | 0.103 vs 0.099 | win | +0.03 to +0.08 |
| Legal : legal leg (07's setting) | +0.045 (+0.019 to +0.071) | +0.046 (+0.023 to +0.068) | +0.001, null | 0.087 vs 0.079 | win | +0.08 (+0.05 to +0.11) |
| Unlimited : legal leg | +0.032 (+0.007 to +0.057) | +0.026 (+0.004 to +0.048) | −0.006, null | 0.084 vs 0.079 | win | not registered |

- **The finishing gain carries into 3v3 games.** The side with the finisher scores more from the same number of shots (shots per game: null in every arm, −0.08 to +0.15). It concedes no more. Goals per shot rise 13% in the game's setting (0.0985 to 0.111).
- **07's own setting comes in below its registered range.** 07 reported +0.08 on its 1,000 openings. On 2,000 fresh openings it is +0.045, and the interval (+0.019 to +0.071) excludes +0.08. The sign holds and the size was optimistic.
- The bootstrap intervals agree with the normal ones to 0.002. The finisher sides have fewer contact bursts than the hand-written sides (22,973 against 26,343 on the game leg), so the gain does not come from bursts.
- **`placeContact` does nothing in 3v3**, as 09 found: 50 of 50 fresh openings (1,130,390,000 to 1,130,390,049) are identical with and without it. 3v3 shots never take the timed route it changes. It has no 3v3 arm.

#### 11v11: the finisher carries over at full size

Full 90-minute matches, not 45 ([`logs/eleven.json`](logs/eleven.json), [`matches.ts`](matches.ts)). The candidate is the game's intensity side (the reference away team) with the change. It plays the game's possession side, and the same intensity side hand-written plays the same opening. Every opening is played from both ends and paired per opening. Every arm is built from the game's own runtime and preset files ([`runtime.ts`](runtime.ts)). The registered set is 336 matches, 5.5 CPU hours.

| Arm (game preset) | Openings | Goals per 90, hand-written → arm | Difference per 90 | Sign test p | Goals per shot | On target | Verdict | Registered |
| --- | ---: | --- | --- | ---: | --- | --- | --- | --- |
| Finisher, unlimited weights (`finisher-unlimited`) | 48 | 1.135 → 1.865 | **+0.73 (+0.45 to +1.01)** | 0.00003 | 0.128 → 0.247 | 91% → 88% | **win** | likely a null, +0.2 to +0.5 |
| `placeContact` + finisher | 24 | 1.125 → 1.875 | +0.75 (+0.16 to +1.34) | 0.017 | 0.127 → 0.238 | 93% → 54% | win | |
| `placeContact` + finisher against the finisher alone | 24 | 1.854 → 1.875 | +0.02 (−0.47 to +0.51) | 1.0 | 0.240 → 0.238 | 89% → 54% | **no stack** | no better than the finisher alone |
| `placeContact` (`place-contact`) | 24 | 1.125 → 1.313 | +0.19 (−0.32 to +0.69) | 0.41 | 0.127 → 0.149 | 93% → 93% | null | 0 to +0.2, a null |
| Finisher, legal-leg weights (`finisher`) | 24 | 1.125 → 0.979 | −0.15 (−0.60 to +0.31) | 1.0 | 0.127 → 0.108 | 93% → 62% | null | not registered |

The bootstrap intervals agree within 0.05.
Beyond the registration, with the machine free, I played the last three arms on openings 25 to 48 too (144 more matches, [`logs/eleven-48.json`](logs/eleven-48.json)). Over all 48 openings:
- `placeContact` + finisher: +0.69 (+0.31 to +1.07) over hand-written, and −0.04 (−0.40 to +0.31) against the finisher alone.
- `placeContact`: +0.26 (−0.09 to +0.61).
- Legal-leg weights: −0.20 (−0.48 to +0.09).

No verdict changes.

- **The finishing skill carries into real matches, at the size the drill predicts.** The finisher's side converts 24.7% of its shots against 12.8%, a factor of 1.9. In the drill it is 2.3 (25.6 against 11.0 per 100 chances). It wins 34 of the 48 openings on goals, draws 7 and loses 7. Goal difference rises +0.76 per 90 (+0.47 to +1.05). The gain is all conversion: the side shoots less (−1.3 per 90, −2.1 to −0.5) and concedes no more.
- **The registered expectation was too cautious.** I expected match noise to bury most of the drill gain. It does not, because of what this fixture is: the possession side takes 1.1 shots a match against the intensity side's 8.9. Almost every match is the intensity side attacking a set defence and keeper, so finishing decides it. This is one opponent, and a passive one. Against a side that attacks back the gain per 90 would be smaller.
- **The game plays exactly what was measured.** The match worker's recorder with the presets reproduces the eval's matches goal for goal: 0–1 hand-written and 0–3 with the finisher on 1,130,200,017 ([`eleven-game.ts`](eleven-game.ts), [`logs/eleven-game.jsonl`](logs/eleven-game.jsonl)). The 3v3 builder reproduces 600 of 600 eval games ([`small-game.ts`](small-game.ts)).
- **`placeContact` works in matches but does not score more.** It cuts the median aim error from 0.053 to 0.006 rad with on target unchanged, as in 09, and its gain in goals is a null on 24 and on 48 openings.
- **They do not stack in matches either.** `placeContact` on top of the finisher scores the same as the finisher alone (+0.02 on 24 openings, −0.04 on 48). It costs 2 shots on target per 90 (on target 89% to 54%), the drill's over-correction again. The extra misses and the extra distance from the keeper cancel.
- **The game's `finisher` preset is the wrong one for the game.** The preset named `finisher` carries 07's legal-leg weights, and the game has no leg limit. With them, in matches, shots on target fall from 93% to 62% and goals do not rise (−0.15 on 24 openings, −0.20 on 48). In the drill on the game's leg they gain +8.0 per 100 chances against the unlimited weights' +14.6. The skill in this report is the `finisher-unlimited` preset.

### 4. Keeper robustness: every gain holds, and the engine barely varies its keeper

4,000 chances per panel (1,130,100,000 to 1,130,103,999), every arm on both legs ([`logs/drill-keepers.json`](logs/drill-keepers.json)). Direct goals per 100 and the difference from the hand-written forward with no leg limit. "Changed" is how many of the hand-written forward's 8,000 chances (both legs) play out differently from the familiar condition.

| Panel | Changed | Hand-written | Unlimited weights minus hand-written | `placeContact` minus hand-written | Legal weights minus hand-written |
| --- | ---: | ---: | --- | --- | --- |
| Familiar (same 4,000 chances) | | 11.28 | +13.9 | +7.6 | +7.2 |
| Keeper on his line | 4,637 | 12.20 | +15.2 (+13.7 to +16.6) | +8.2 (+7.0 to +9.4) | +7.1 |
| Keeper far out | 5,013 | 10.25 | +12.4 (+11.0 to +13.8) | +5.6 (+4.5 to +6.6) | +5.1 |
| Defender close | 7,546 | 2.30 | +3.1 (+2.3 to +3.8) | +1.1 (+0.5 to +1.6) | +0.1, null |
| Keeper view cone narrow (+0.2) | 261 | 11.28 | +13.8 (+12.4 to +15.2) | +7.6 (+6.4 to +8.7) | +7.2 |
| Keeper view cone wide (−0.2) | 212 | 11.28 | +13.9 (+12.4 to +15.3) | +7.6 (+6.4 to +8.7) | +7.2 |
| The game's reference keeper | 95 | 11.28 | +13.9 (+12.4 to +15.3) | +7.6 (+6.4 to +8.7) | +7.2 |
| Defending side looks around (10) | 498 | 11.30 | +13.8 (+12.4 to +15.3) | +7.5 (+6.4 to +8.7) | +7.2 |
| Defending side places contact (09) | 244 | 11.28 | +13.9 (+12.4 to +15.3) | +7.6 (+6.4 to +8.7) | +7.2 |
| Intensity defence | 895 | 11.30 | +13.7 (+12.2 to +15.1) | +7.5 (+6.4 to +8.7) | +7.3 |
| Low-block defence | 957 | 11.22 | +13.7 (+12.2 to +15.1) | +7.6 (+6.5 to +8.8) | +7.3 |

- **Every gain holds in every keeper panel, by the registered rule.** On the legal leg too: the learned forwards gain +8.5 to +11 everywhere except with the defender close, where only the legal weights stay a win (+0.7) and `placeContact` (+0.17) and the unlimited weights (+0.2) are nulls.
- **The stack is not robust.** `placeContact` + unlimited weights minus unlimited weights is a null in every keeper panel on the game leg (−0.1 to +1.1) and a loss with the keeper far out on the legal leg (−1.1).
- **What the panels say about the engine.** The keeper's own settings hardly matter. A view cone 0.2 wider or narrower changes 3% of chances, and lookAround on his side 6%. He keeps the ball in view, and nothing else in his behaviour has a parameter: his positioning (`guard`) is fixed, he has no reaction delay, no hands and no dive. Only where he starts and whether a defender is close change the outcome. So "robust to the keeper" here means robust to the keeper this engine can produce, which is one keeper.
