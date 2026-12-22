# A search over five coaching numbers made a passing side that almost never shot out-shoot the team pressing it, by turning it into a pressing side

- Same 24 fresh fifteen-minute openings against the pressing side: the reference plan took 5 shots and faced 71, the evolved plan took 33 and faced 23. Shot difference per fifteen minutes went from −1.38 to +0.21, a gain of +1.58 (95% interval +1.02 to +2.14), 20 openings better and 2 worse. Against a low block it never trained on, +8.04 (+5.97 to +10.11). Pooled, as registered: +4.81 (+3.79 to +5.84). A win.
- It took 2,109 matches and 464 simulated hours of 11v11, about 7.7 CPU hours: two rounds of evolution, a ladder, validation, the final, four full matches each way and an audit.
- The evolved team defends 1.4 m higher, closes down sooner, passes forward instead of sideways and its midfielders stop dropping to show. Its pressing and directness end above the reference pressing side's own. In four full ninety-minute matches it took 6 points to the reference plan's 1.

**Honest caveat:** most of the pooled gain is against a low block that never presses, and the "fixed" possession side is no longer a possession side, so the game's two contrasting reference styles would become two pressing styles if it were adopted.

Clip: `evolved-shoots-against-the-press`, and the worse case `evolved-concedes-a-shot` · Ladder: `ladder.json` · Details: `REPORT.md`
