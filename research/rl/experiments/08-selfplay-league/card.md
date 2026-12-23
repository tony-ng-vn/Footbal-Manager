# Sixty-four generations of self-play found the loophole in 3v3: nobody is in goal, so shoot on sight

- Against the hand-written team on 128 fresh openings from both sides, the league champion scores 1.51 goals a game and concedes 0.04: +1.47 [1.38, 1.56], every opening gained, 223 wins, 32 draws, 1 defeat. On the ladder it climbs from 1000 to 1512.
- It took 93,068 games and 100,980 simulated minutes of football, about 4 CPU hours. A fresh exploiter given 4,432 games beats the hand-written team by 1.47 goals a game and loses to the champion by 0.52.
- The player who wins the ball shoots, from about 15 m: 10 shots and half a pass a game where the hand-written team takes 2.4 shots and makes 7 passes. The other two wait deep.

**Honest caveat:** it is a loophole, not better football: without its shot number the champion is level with the hand-written team, and on the 11v11 pitch, which has goalkeepers, the same numbers lose by 0.29 goals per ten minutes [-0.48, -0.10].

Clip: `climb-ends` · Ladder: `ladder.json` · Details: `REPORT.md`
