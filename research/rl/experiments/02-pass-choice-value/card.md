# We asked a 3v3 player to learn which pass to play. It learned to pass less and shoot, and two hand-set numbers do just as well

- Goal difference rose from −0.02 to +0.52 a game against five held-out teams on the same 256 fresh openings: +0.54 [+0.49, +0.59], 229 openings gained and 20 lost. Contact flags rose too, so by its own registered rule it is not a win.
- It took 69,874 games, 73,010 simulated minutes of football and about 3 CPU hours. 36,912 of the games trained the policy.
- The learned player takes 5.7 shots and plays 4.9 passes a game where the hand-written team takes 2.5 and plays 7.5. On average it adds +2.5 to every shot and −1.9 to every pass. A hand-set team with just those two numbers scores +0.56.

**Honest caveat:** it is the open goal, not better passing: 3v3 has no goalkeeper, and on the 11v11 pitch the same weights take 5.7 more shots per fifteen minutes without clearly moving goal difference (+0.13 [−0.05, +0.30]).

Clip: `shoots-instead` · Ladder: `ladder.json` · Details: `REPORT.md`
