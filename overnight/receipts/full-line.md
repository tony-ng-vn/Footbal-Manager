# Full-match check of the support-line correction

The repair stopped an artificial 1.4 m change in requested runs.
It passed the [matched input tests](line-check-notes.md).
It did not solve the uneven attack in this fixture.
There was no lineup or plan crossover in these six full games.
The separate opening checks include a change of ends and a plan swap.

| Seed | Original goals | With line change | Original shots | With line change |
| --- | --- | --- | --- | --- |
| 83167 | 2-1 | 0-3 | 3-5 | 6-12 |
| 2201 | 0-0 | 0-3 | 0-10 | 0-18 |
| 2202 | 1-0 | 0-0 | 2-6 | 2-7 |
| 2203 | 0-5 | 0-0 | 0-15 | 0-3 |
| 2204 | 0-2 | 0-0 | 1-8 | 1-6 |
| 2205 | 0-2 | 0-3 | 0-12 | 0-14 |

Totals changed from 6-56 to 9-60 shots and 3-10 to 0-9 goals.
An unchanged plan can be on the same side of an imbalance even when the numerical branch is fixed.
Different paths make these six scores poor evidence for attributing any one goal.

Across the six matches, pass strikes changed from 6,466 to 6,549, ball contacts from 40,693 to 42,973, and rapid groups from 746 to 846.
The most crowded 100 ms still had 29 touches.
Longest restart wait changed from 12.45 to 12.05 s and longest live still interval from 2.75 to 3.30 s.
The ball was live for 89.04 minutes per match on average and the average outfield distance was 14.24 km.
The shared opponent-first measure rose from 1,483 to 1,594.
These measures still warrant attention.
The screen flagged three speeds.
The [impact audit](rapid-notes.md) checked all three with the exact preceding incoming ball and requested strike.

## Source and verification

- [Exact two-file input](full-line.json), [source and research archives checked separately](line-archive-verified.json), [protocol](full-check.md).
- [221 tests](package-line-test01/proof.json), [build](package-line-build01/proof.json), [six archived results](full/line/screen.json), [historical reference](full/reference/screen.json).
- [Complete 83167 repetition](full/line/83167-repeat/passed.json) matched all event, frame, final-state and coach hashes of the first corrected game.
  The field named eventHash in the comparison with historical data is expected to be false.
  The field named repeat is the comparison within this version.
- This patch does not repair the [separate negative-depth cases](../line/NEGATIVE.md).
  The combined version is another experiment with its own source list.
