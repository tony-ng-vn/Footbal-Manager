# Chase the ball or drop off after losing it? Four rounds of training later, the learned choice won it back 3,151 times and the plain chase 3,150

- Same 800 fresh openings, 5,785 turnovers: the hand-written chase won the ball back within five seconds in 3,150 (54.45%), the learned choice in 3,151 (54.47%). That is +0.02 points (95% interval -0.25 to +0.28), 34 turnovers gained and 33 lost. A null.
- It took 6,060 games and 10,402 simulated minutes, about 0.7 CPU hours, with every training decision played both ways from the same instant.
- The learned first pursuer now and then drops into cover instead of running at the ball. Always dropping off is worse: 1.7 points fewer recoveries, more danger and 937 on the ladder against the chase's 1,000. Dropping off for a single 50 ms decision changes who ends up with the ball in 801 of those turnovers, 314 for the better and 324 for the worse.

**Honest caveat:** this is a null in one small 3v3 game, the clips are single turnovers that flip either way, and the extra 11v11 shots rest on four openings with twice the contact bursts.

Clip: `cover-wins-it-back`, then its mirror `chase-wins-it-back` · Ladder: `ladder.json` · Details: `REPORT.md`
