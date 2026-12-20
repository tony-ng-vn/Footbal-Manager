# Can a player meet a moving ball under pressure?

**Yes, when they get there in time.** On the 384 fast-ball duels the learned fixed forecast turned 46 direct goals into 107. It rescued 73 and lost 12. Its 15.89 percentage point advantage over the same actor at the same rate had a paired 95% interval of +11.45 to +20.32. It reached the ball first 198 times versus 200. The larger difference was a powered strike before the defender made contact, 198 versus 156. This is evidence of better contact while moving. It does not show that the player reads its opponent.

The adaptive estimate met the primary criterion with 97 goals, below the fixed estimate on this panel. The three fixed runs scored 107, 108 and 107 versus 97, 116 and 111 for adaptive. Keep the validation-selected fixed forecast (seed 419, about 169 ms). It only projects the sensed ball. The player moves immediately and re-evaluates every 100 ms.

| Direct goals in 384 starts | Game | Prior actor 5 Hz | Same actor 10 Hz | Fixed 10 Hz | Adaptive 10 Hz |
| --- | ---: | ---: | ---: | ---: | ---: |
| Wide | 166 | 212 | 209 | 246 | 242 |
| Fast sideways | 4 | 40 | 46 | 107 | 97 |
| Faster sideways | 5 | 20 | 33 | 56 | 61 |
| Fast with more central opponent | 9 | 49 | 60 | 145 | 141 |
| Same fast starts alone | 98 | 261 | 168 | 348 | 307 |

The first column uses a controller that can choose a different football action from a shot. On fast starts the game recorded 44 attacking-end goals in total versus 174 with the fixed estimate, including play after a challenge. The dedicated actor always tries to finish. These results cannot establish better full-match decision-making.

## Reproduce

From the repository root with [the same environment](README.md), read [pressure.json](pressure.json) or run these commands. The second command retrains into a new file. It uses one low-priority worker and 27,648 practice episodes across both arms.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
py=research/intelligence/.venv/bin/python
"$py" -B "$lab/pressure.py" verify
"$py" -B "$lab/pressure.py" train --file "$lab/pressure-repeat.json"
```

Keep the 004 speed actor frozen. Test one player's estimate of where the ball will be when they move. Only the estimate can change. Use the existing short rolling projection from the player's sensory memory. No ball velocity is shown at the first sighting. The player gets no access to a later frame or hidden trajectory. A block can still hide the ball.

## Study design

- Reuse the game motor, individual sensors, moving boots, ball and whole-ball line crossing. The other player runs the standard 3v3 controller with its own memory. Both begin at rest. No keeper or teammates. Allow 4.8 s or until the ball goes out. Count a direct goal only after attacker contact and before any opponent contact. For evaluation also count all attacking-end goals including deflections, recoveries and own goals. A defender touch ends eligibility for the primary outcome even if the attacker recovers. No intermediate reward.
- Use the wide 004 distribution. Place the rival 0.85–3.35 m goal side of the ball, 1.3–4.4 m to either side, looking towards it. Each opponent starts independently of the ball's motion. No decision specifies the winner. Use 20 observations/s, 120 physics ticks/s and compare the learned controllers at 10 commands/s. Include the original 5 commands/s and game controller at 20 commands/s for context.
- A pilot on development starts (191717) suggested that changing command frequency alone helped the player arrive but did little for direct goals on fast starts. Testing estimated future positions on those same starts motivated this new study. All pilot starts are excluded from training, validation and testing.
- Fit two estimates with matched budgets. The first learns one fixed forecast time. The second learns an intercept and four coefficients for observed distance, ball speed, relative closing speed and relative sideways speed. Clamp forecasts to 0–0.8 s and use the same rolling estimate for both. This is the time span of a prediction. The motor continues to act on every decision.
- Use three independent training seeds 417–419, eight rounds of nine candidate estimates each, 64 identical starts per round for each group. Half wide and half with lateral speeds of 1.6–2.5 m/s. The best three on that round guide the next search. Score each round's leading candidate and the original on 256 fixed validation starts (4080000). Keep the earliest best validation result within a run, then the first best seed across runs.
- Freeze both estimates before evaluating independent starts (4080219), 384 per panel. Primary comparison is adaptive forecast against no forecast at the same 10 Hz on fast balls with an opponent. Require a positive lower paired 95% limit and positive changes for at least two seeds. Prefer the simpler fixed estimate unless adaptation also improves on that estimate with a positive lower limit. Intervals describe variation over starts for fixed policies. Also report wide starts, previously unseen 2.55–3 m/s balls, a more central opponent and the very same fast starts without a rival. Never deploy from this test.
