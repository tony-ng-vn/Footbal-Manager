# A teammate reached plenty of passes but rarely got through midfield

[Open the map](<../Shot map.html>), select **Passes into the final third** and exchange **All five**.
Both teams keep their players and starting places.
The side getting more entries changes.
The same side leads on shots.

## What changed in the six known starts

These are aggregate counts for 83167 and 2201 to 2205 on the [three-correction trial](combined-notes.md).
An attempt is the first ball strike labelled pass by any player in open play in the middle third, counted each time a player releases a pass.
The first ball contact following a restart cannot launch an open-play pass.
For a clean arrival, the next physical contact must be a different teammate within four seconds, with no other actor touching at that instant or opposing contact at the release.
A stoppage or a new half ends the search.
The receiver may lose the ball immediately.
An entry is a clean arrival in the attacking third.
The five-metre columns measure progress towards or away from the opposing goal line.

| Opening orders | Side | Attempts | Clean arrivals | Entries | Entry per attempt | Forward at least 5 m | Back at least 5 m |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Original | Home | 2009 | 1462 | 25 | 1.24% | 495 | 215 |
| Original | Away | 1880 | 1348 | 122 | 6.49% | 500 | 56 |
| All five exchanged | Home | 1863 | 1329 | 149 | 8.00% | 550 | 72 |
| All five exchanged | Away | 2036 | 1461 | 22 | 1.08% | 479 | 182 |

Home originally completed more short-term connections in this region.
It even had nearly the same number of gains over five metres.
Counting completed passes or positive yardage would conceal where the possessions ended up.
Rounding both x coordinates to one percent of pitch length before selection leaves 27 against 123 entries under the original instructions.

## Does the start location explain everything?

I repeated the five-value exchange under four assignments of starting places and role duties.
In all 24 historical pairs, the shot leader changed and the leader in both games had more entries, both absolutely and per attempt.
This also held when each team's rate gave equal weight to three equal-length starting zones across midfield.
The wider check repeated the test at two settings on four new seeds and once on four further seeds.
All 8 pairs in the first group and 4 in the second agreed on counts and raw rates.
The equal-weight comparison agreed on 8 and 3 respectively.
We reused seeds within each of these groups.
There are 14 starting seeds in total.

Changing one value is a useful counterexample.
When we exchanged only passing directness on the first four fresh seeds, Home led 11 to 3 on shots despite trailing 37 to 55 on these entries.
This exercise does not identify a single cause of shooting or a best instruction.
The original [protocol](territory-plan.md), [scorer](territory.py) and [team and match records](territory-3.json) keep this distinction visible.

## A reference outside the game

I used [Metrica Sports samples 1 and 2](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996) with their [event definitions](https://github.com/metrica-sports/sample-data/blob/master/documentation/events-definitions.pdf).
For the same four-second time window I kept named passes to a different teammate and removed set pieces, clearances, goal kicks and headers.
Home attacked towards increasing x in the first period of game 1 and decreasing x in game 2.
Each of the eight team-halves had a mean shot position on the attacking side of halfway after orientation.
We use the same nominal 105 by 68 m dimensions for both.
This reference uses tagged events.
The game uses the first touch of a physical object, which can include a deflection.

Of the named passes from midfield, 22/200 and 31/198 entered the final third in game 1.
In game 2 the counts were 40/291 and 28/198.
That is 121/887 arrivals.
Against this convention the original six simulated games gave 25/1462 and 122/1348.
Attempt counts cannot be used for that cross-source comparison.
The far smaller real sample, possible differences in camera tagging, unlabelled lofted passes and different opposition all limit the comparison.

[Where those passes began](entry-notes.md) exposed a separate problem with imposing a four-second clock on slower deliveries.
