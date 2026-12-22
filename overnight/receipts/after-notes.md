# A player receives a pass and slows almost to a stop

The clearest measurement is how far the player goes.
Over the second from 0.2 to 1.2 s after receipt, 12 of 127 simulated receivers moved at least two metres in a straight line between endpoints.
The two [Metrica Sports sample games](https://github.com/metrica-sports/sample-data) gave 241 of 483.
A player circling in place can have a long path but little net movement.
Neither a quick release nor a controlled stop automatically represents poor football.
See the [protocol and pilot disclosure](after-plan.md).

## Receptions selected before the test

The [space study](space-notes.md) supplied the selected short passes.
Requiring 8 to 16 m and 6 to 14 m/s on average and excluding incomplete incoming tracks left the same 499 and 128 selected cases.
The two games are anonymous complete recordings.
The simulation sample is six five-minute openings under three configurations.
Identical seeds under different conditions are related.

| Sample | Selected | After window available | At least 2 m by receiver | Median receiver movement | With the ball | Other teammate control |
|---|---:|---:|---:|---:|---:|---:|
| Game 1 | 229 | 218 | 106 | 1.97 m | 75 | 0 of 218 |
| Game 2 | 270 | 265 | 135 | 2.07 m | 83 | 0 of 263 |
| Original match | 128 | 127 | 12 | 0.79 m | 3 | 0 of 127 |
| Reversed ends | 133 | 133 | 13 | 0.92 m | 2 | 0 of 133 |
| Swapped plans | 115 | 115 | 7 | 0.78 m | 2 | 0 of 115 |

The last two columns require that both ball and player move at least 2 m in compatible directions and remain within 1.5 m on each of six observations.
The alternative teammate was chosen by proximity at receipt and held fixed.
At native timestamps as well as those observations, the counts with the ball are 75, 82, 3, 2 and 2 respectively.
The original physical game example counted as moving with the ball at 251.148250 s of 83167 is Away 2.
The first contrasting example with no early event or closer player in that game is Away 6 at 59.628878 s.
The inspection file [after-score.json](after-score.json) includes these identifiers and the two contrasting cases for each sample when available.

No real return was replaced with an estimated track.
Eight real cases lacked a ball sample, seven exceeded the ball increment limit and one exceeded the player limit.
One simulated passage ran beyond the recorded 300 s.
On all selected passes, assigning every missing outcome either way gives movement counts of 241 to 257 of 499 versus 12 to 13 of 128.
For the joint measure those bounds are 158 to 174 versus 3 to 4.
Another player was sometimes closer, but requiring a complete roster and no nearer player retained 155 and 3 of the measured joint cases.
The known counts were 167/482 and 149/482 after shifting the real window 80 ms earlier and later, compared with 2/127 and 4/127 in the original match.
The full cross of 1, 1.5 and 2 m proximity limits with 1, 2 and 3 m of movement did not reverse the difference.

## A challenge to the ball measurement

Among windows without the intervening actions defined in the protocol, the tracked ball never left a 12 cm radius around the player at native observations in 111 of 222 real passages.
For 76 of 222 the ball and the player had net displacement vectors within 5 cm of one another.
Neither was observed in the equivalent 98 simulated passages.
This does not establish how the provider produced the coordinates.
It makes any shoe-scale conclusion from them unsafe.
Removing near-linear ball tracks still gives 157 of 438 versus 3 of 127 for the joint motion test.

Ignoring the ball's observed path entirely after arrival, the receiver alone traveled 2 m in 136 of 222 passages without another event, versus 8 of 98, 5 of 88 and 4 of 90 in simulation.
There were 107 and 115 such measurable passages in the individual real games, with 62 and 74 successes.
Tags in the real games miss actions our engine records and vice versa.
That is why the unrestricted comparison above is important.
At 1 m the player-only counts were 187/222 and 33/98.
At 3 m they were 75/222 and 1/98.

Matching by 4 m of space at release and three speed groups before receipt retained 123 of 127 original simulation cases with at least five observations for both sources in each shared group.
After weighting the real rates to these simulated counts the estimated share of runners reaching two metres was 59.6% versus 8.9%.
With delivery length split again at 12 m it was 60.0% versus 8.5% for 117 cases.
Changing plans, reversing ends and excluding known early releases preserved the direction.
This comparison leaves the mix of body direction, attack situation and opposition partly uncontrolled.
It cannot determine the cause of a particular stop.

## Independent check using only the next two event positions

Source for the real comparison is [StatsBomb Open Data](https://github.com/statsbomb/open-data) from 60 Premier League games in 2015/16.
Use the original [timestamp exclusions and event definitions](tempo-notes.md) and the travel limits above.
Here the records for the simulation are six full games in each version.
Measure net change in the ball's recorded location from receipt to the next pass or shot by that receiver divided by elapsed time.
This is not running speed or an instantaneous ball speed.

| Source | Eligible | Under 0.25 s | 0.25 to under 1.2 s | 1.2 to 2.4 s | Later up to 5 s | No such follow-up | Median in 1.2 to 2.4 s | At least 2 m/s in that group |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| StatsBomb | 5375 | 1164 | 1463 | 1398 | 838 | 512 | 2.39 | 820 of 1398 |
| Original | 2347 | 21 | 299 | 628 | 333 | 1066 | 0.80 | 12 of 628 |
| Reversed ends | 2388 | 31 | 304 | 653 | 340 | 1060 | 0.83 | 16 of 653 |
| Plans exchanged | 2325 | 45 | 284 | 622 | 332 | 1042 | 0.84 | 14 of 622 |
| Shared turf | 2315 | 18 | 255 | 585 | 331 | 1126 | 0.85 | 11 of 585 |

Earliest annotated times include a 1e-9 s boundary allowance.
A missing follow-up can include an opponent touch, intervening contact, loss, stoppage or delayed action.
Provider possession and contact rules differ.
Four real records exceeded 10 m/s, an additional reason to use the median rather than claim exact speeds.
Splitting at 1.8 s gave 2.34 and 2.42 m/s in the real sample versus 0.84 and 0.75 m/s on the original engine.
Widening to 0.8 to 3.0 s gave 2.20 versus 0.82 m/s.
These results are consistent with a genuine difference in movement after receipt and do not identify an ideal target.

## Reproduction and decision

Do not calibrate a boot radius with this dataset.
Trace actual requests and forces before trying to change a carry.
Any experiment needs to distinguish an extra step after losing control from one that leaves the player able to play the ball again.
Compare the same pressure and available support, including a genuine need to slow down.

The shared [scorer and tests](afterplay.py) and [selection check](after-score.py) verify the exact earlier samples, matched groups and control cases.
The [tracking reader](after-real.py) consumes existing local files under /tmp/fmreview/real and the earlier downloaded event CSVs.
The [simulation reader](after-match.py) uses the original [frame clock](after-frames.mjs) with hash verification.
For an independent geometry recount run `python3 -B after-score.py` here.
The [event comparison](after-events.py) verifies the earlier game's full aggregate for every source before the additional count.
Results are split into [real](after-actions-sb.json) and [simulation](after-actions-base-flip-swap-ground.json).
Use a copy in a new output folder for regenerating inputs because the record writers refuse overwrites.
The event data and tracking are not redistributed in the game.
