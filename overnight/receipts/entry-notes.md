# The four-second cutoff hides some long passes

I checked the high-speed delivery question twice because a display cutoff can change the answer.
An entry from midfield requires a different teammate to be the first new physical actor in the attacking third after an open-play pass from the middle third.
A real entry here is a named pass in the [two Metrica Sports examples](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996), using the [same filters](territory-notes.md).
Length is the planar distance between endpoints.
The source does not tell us the real launch angle or spin.

| Latest arrival | Over 30 m among simulated entries | Over 30 m among the two real games |
| --- | ---: | ---: |
| 2 seconds | 0 / 2390 | 4 / 92 |
| 4 seconds | 0 / 2606 | 22 / 121 |
| 6 seconds | 2 / 2636 | 23 / 122 |
| 10 seconds | 6 / 2640 | 23 / 122 |
| Until the next physical actor or stoppage | 6 / 2640 | 23 / 122 |

The 100 game records come from 14 repeated starting seeds.
This is a retrospective screen of the existing panels.
At 3694.86476 s of seed 9898104 with all three exchanges, Home 2 released a pass that travelled 36.31 m between contacts.
Home 9 touched it at 3702.90494 s, more than eight seconds later.
The six unchanged-instruction historical games alone gave 0/147 long entries at four seconds and 0/148 under the full window.
The [clock table](entry-clock.json) and [29 qualifying longer deliveries](entry-sanity.json) preserve the examples.
No inference about an absolute physical maximum follows.

## Where does the pass begin?

Split the middle third into three equal zones along the direction of attack.
An entry from either of the first two zones starts less than 5.833 m past halfway.
At the four-second cutoff, this includes 23/2606 simulated entries and 21/121 tagged entries.
Rounding simulated coordinates to one percent of both pitch dimensions before selection gives 23/2662.
Moving the deeper-zone boundary by one metre in each direction gives 9 to 36 simulated and 20 to 25 tagged.
On short deliveries of 8 to 16 m at a mean speed of 6 to 14 m/s it is 4/1420 and 1/25.
One real observation in this band cannot establish a reliable rate.
See the [distance report](entry-distance.json) for each game and each sample.

## Verification

The [distance breakdown](entry-distance-plan.md) led to the [clock check](entry-clock-plan.md).
The first independent JavaScript recount found 57 rather than 53 entries in game 1.
It looked up the function itself in the stoppage set instead of calling it on each row.
The [row comparison](entry-debug.py) identified four extra set pieces in game 1 and two in game 2.
The [corrected check](entry-sanity-v2.mjs) checks the throw-in at frame 43113 and agrees on the entry counts for all 102 games across five clock limits.
The original Python counts did not change.
The [additional flight comparison](../flight/HANDOFF.md) did not run before the cutoff.

To verify against the saved inputs from this directory, run the following separately.

~~~sh
python3 -B entry-distance.py
python3 -B entry-clock.py
node --single-threaded entry-sanity-v2.mjs
~~~
