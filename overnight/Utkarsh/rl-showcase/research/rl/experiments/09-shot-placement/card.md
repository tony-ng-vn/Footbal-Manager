# The hand-written striker was already aiming for the corner. Its own foot was dragging the ball back to the keeper. Fix the strike and it scores two thirds more, with no training at all.

- Same 4,000 chances against a goalkeeper, same legal leg: the hand-written player scores 198, the same player placing its contact 331, the trained forward 579. That is 5.0% of chances against 8.3%, +3.3 points (95% interval +2.5 to +4.1), a third of what training found. With no leg limit, which is how the game plays, it scores 682 against 433, level with the trained forward's 685.
- It took about 404,000 chances and 800 short matches to trace, fix and check: 20 days of simulated football in about 0.7 CPU hours. Nothing was trained.
- The cause is one line of physics. The player squares its boot to the aim but swings along the line it ran in on, and the ball leaves between the two: 1.1 m inside the aim at the goal line, back towards the keeper.

**Honest caveat:** this is a finishing drill. In 48 paired 11v11 openings the team took 7 shots with the change and 8 without, so match play shows nothing either way, and its passes, though more accurate, were not received more often. The keeper here saves with his boot only: 60 of the hand-written player's 198 goals rolled through the spot where his body stands, against 49 of the 331.

Clip: `same-chance-hand-written-vs-placed` · Ladder: `ladder.json` · Details: `REPORT.md`
