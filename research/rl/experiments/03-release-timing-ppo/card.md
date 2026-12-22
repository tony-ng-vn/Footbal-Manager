# Give a player a crystal ball and holding the kick for a split second is worth three quarters of a goal a minute. Take the crystal ball away and it is worth nothing.

- Same 96 openings, five opponents it never trained against: goal difference per game was +0.010 hand-written and -0.034 learned, a change of -0.045 (95% interval -0.093 to +0.004; 35 openings better, 14 equal, 47 worse). An oracle that sees the next ten seconds gains +0.74 (+0.60 to +0.88).
- It took 14,108 games and 19,149 simulated minutes of football, nearly all 3v3, in about 1.1 CPU-hours: PPO over 2,880 whole games, an evolved rule over 3,240 and 35,061 branched futures of up to ten seconds.
- PPO tried holding one swing in five, found no payoff and went back to never waiting. The policy fitted to branched futures holds a swing about 1.5 times a minute, for a third of a second each time, and gives the ball away 0.11 more times a minute for it.

**Honest caveat:** This is 3v3 for one minute with 39 hand-built inputs, the oracle reads the true future so nobody can reach its +0.74, and the clip is one of only 2 openings in 800 where a held pass was completed after going at once lost the ball (the reverse happened in 16).

Clip: `wait-then-pass` · Ladder: `ladder.json` · Details: `REPORT.md`
