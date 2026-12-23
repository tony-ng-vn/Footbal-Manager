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
