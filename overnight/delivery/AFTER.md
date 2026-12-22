# Interceptions before and after an opponent acts

This [descriptive extension](LATER.md) adds no starts and changes no pass label.
The six historical starts are pooled over both teams.
The confirmation rows use the same 16 seeds for both opponents.
Home is the unchanged possession team.
See [opponent actions and the next play](later.csv) for the individual event indices.

## First contact and loss

The first four counts after Opp foot partition all opponent-first contacts.
Held is our next action before any settled interception.
Regain requires an opponent control followed by our deliberate play.
Rest includes unresolved cases and awards to the passing team.
Other loss starts with any other foot outcome.
Overall loss equals Lost at foot plus Other loss.
Lost at foot means a loss at the primary endpoint among opponent-first contacts.

| Sample | Releases | Opp foot | Lost at foot | Held | Regain | Rest | Other loss | Overall loss |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| openings / both teams / reference | 45 | 5 | 3 | 1 | 0 | 1 | 4 | 7 |
| openings / both teams / turf | 44 | 5 | 5 | 0 | 0 | 0 | 4 | 9 |
| openings / both teams / forecast | 51 | 9 | 8 | 1 | 0 | 0 | 2 | 10 |
| openings / both teams / both | 47 | 12 | 7 | 3 | 1 | 1 | 5 | 12 |
| low / home / reference | 95 | 16 | 8 | 0 | 1 | 7 | 7 | 15 |
| low / home / turf | 93 | 19 | 13 | 0 | 1 | 5 | 5 | 18 |
| low / home / forecast | 78 | 11 | 9 | 1 | 0 | 1 | 9 | 18 |
| low / home / both | 102 | 21 | 14 | 4 | 1 | 2 | 4 | 18 |
| low / away / reference | 92 | 19 | 14 | 2 | 0 | 3 | 5 | 19 |
| low / away / turf | 95 | 24 | 19 | 1 | 1 | 3 | 9 | 28 |
| low / away / forecast | 91 | 15 | 9 | 3 | 0 | 3 | 5 | 14 |
| low / away / both | 84 | 14 | 6 | 4 | 1 | 3 | 7 | 13 |
| equal / home / reference | 109 | 18 | 17 | 1 | 0 | 0 | 13 | 30 |
| equal / home / turf | 116 | 24 | 16 | 4 | 0 | 4 | 9 | 25 |
| equal / home / forecast | 90 | 22 | 13 | 3 | 0 | 6 | 0 | 13 |
| equal / home / both | 117 | 23 | 19 | 2 | 0 | 2 | 4 | 23 |
| equal / away / reference | 101 | 18 | 13 | 2 | 0 | 3 | 7 | 20 |
| equal / away / turf | 92 | 17 | 12 | 3 | 0 | 2 | 6 | 18 |
| equal / away / forecast | 109 | 17 | 11 | 4 | 0 | 2 | 5 | 16 |
| equal / away / both | 114 | 26 | 13 | 4 | 1 | 8 | 6 | 19 |
| confirmation / both teams / all | 1578 | 304 | 206 | 38 | 6 | 54 | 101 | 307 |

## One further deliberate action

Here an opponent has already played the next ball within four seconds.
The next action must happen by six seconds from the original pass.
Back by 4 s is a subset of Back by 6 s.
Again means another opponent action, by the same or a different opponent.
Dead includes whistles before a new action.
Unknown means no second action or whistle by the deadline.
These repeats and recoveries are descriptive and overlap later passes.

| Sample | Opp action | Back by 4 s | Back by 6 s | Again | Contest | Dead | Unknown |
| --- | --- | --- | --- | --- | --- | --- | --- |
| openings / both teams / reference | 7 | 0 | 0 | 6 | 0 | 0 | 1 |
| openings / both teams / turf | 9 | 1 | 1 | 7 | 0 | 0 | 1 |
| openings / both teams / forecast | 10 | 1 | 2 | 7 | 0 | 0 | 1 |
| openings / both teams / both | 11 | 3 | 4 | 5 | 0 | 0 | 2 |
| low / home / reference | 15 | 1 | 2 | 10 | 0 | 0 | 3 |
| low / home / turf | 18 | 1 | 2 | 12 | 0 | 0 | 4 |
| low / home / forecast | 18 | 1 | 3 | 11 | 0 | 0 | 4 |
| low / home / both | 18 | 7 | 7 | 8 | 0 | 0 | 3 |
| low / away / reference | 18 | 0 | 1 | 13 | 0 | 1 | 3 |
| low / away / turf | 28 | 4 | 5 | 16 | 0 | 1 | 6 |
| low / away / forecast | 14 | 4 | 4 | 10 | 0 | 0 | 0 |
| low / away / both | 12 | 1 | 1 | 8 | 1 | 0 | 2 |
| equal / home / reference | 30 | 2 | 6 | 14 | 1 | 0 | 9 |
| equal / home / turf | 25 | 6 | 7 | 14 | 1 | 0 | 3 |
| equal / home / forecast | 13 | 0 | 0 | 9 | 0 | 0 | 4 |
| equal / home / both | 23 | 1 | 6 | 14 | 0 | 0 | 3 |
| equal / away / reference | 20 | 1 | 2 | 13 | 0 | 0 | 5 |
| equal / away / turf | 18 | 2 | 4 | 10 | 0 | 0 | 4 |
| equal / away / forecast | 16 | 2 | 3 | 9 | 0 | 0 | 4 |
| equal / away / both | 19 | 3 | 3 | 13 | 0 | 0 | 3 |
| confirmation / both teams / all | 305 | 36 | 56 | 184 | 3 | 2 | 60 |
