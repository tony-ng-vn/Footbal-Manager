# One team should not vanish from the shot count

An ordinary Joint match in this sample produced 14.0 attempts and 2.83 goals on average.
The two real seasons produced 24.99 attempts and 2.79 goals per match.
The near agreement on goals conceals a failure in how chances are shared.
Three of six Joint games left one team without any shot.
There was no such game among the 760 real fixtures.

This compares declared shoot events and awarded corner restarts with public counts.
It sets a scale for investigation, not a calibration target.
Real matches have different event conventions, added time and opponents.
The simulation sends the same two squads back out in different conditions.

## How often was a side unable to shoot?

| Sample | Games | One side had no shot | One side had at most one shot | At least 90% of attempts by one side | Median total shots | Median share of the side with more shots | Corners |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| English Premier League 2019-20 | 380 | 0 | 1 | 6 | 24 | 62.3% | 4068 |
| English Premier League 2022-23 | 380 | 0 | 4 | 6 | 25 | 63.2% | 3841 |
| Original | 6 | 3 | 4 | 3 | 9.5 | 94.4% | 6 |
| Original with ends reversed | 6 | 4 | 5 | 4 | 9 | 100% | 13 |
| Original with plans exchanged | 6 | 5 | 6 | 6 | 10 | 100% | 4 |
| Joint | 6 | 3 | 3 | 3 | 13.5 | 90.9% | 8 |
| Joint with ends reversed | 6 | 3 | 4 | 4 | 12 | 95.0% | 14 |
| Joint with plans exchanged | 6 | 5 | 6 | 5 | 7 | 100% | 7 |

Every game in every row had at least one shot.
The zero count is also zero among 1,520 real team performances.
Both actual clubs sometimes dominated shots.
Of 38 league fixtures involving Liverpool in 2019-20 and 38 involving Manchester City in 2022-23, each set had just one match where either side took 90% or more of the attempts.
The reference styles belong to different seasons.
Their four actual meetings over the two seasons ended with shot counts of 12-18, 14-11, 13-16 and 17-4 in chronological home-away order.

## Count the goal even when the last action was not a shot

Every one of the 13 original baseline goals followed a shoot strike as the last deliberate ball impulse.
For Joint 16 of 17 did.
In 2203 Home 1's carry at 3155.98738 s and passive touch at 3156.00096 s preceded the award to Away at 3156.48445 s.
This is about the event history, not a claim about how an official would classify the goal.
The goal counts and shoot counts remain independent.

## Evidence and limits

The [England archive](https://football-data.co.uk/englandm.php) provides the [2019-20 CSV](https://football-data.co.uk/mmz4281/1920/E0.csv) and [2022-23 CSV](https://football-data.co.uk/mmz4281/2223/E0.csv).
Use [the field definitions](https://football-data.co.uk/notes.txt) for team shots, on-target attempts, goals and corners.
The [importer](real-fetch.py) checked 20 distinct teams, complete home and away pairings, dates, non-negative counts and the on-target subset before retaining only the relevant columns.
See [2019-20 values and source hash](real-1920.json) and [2022-23 values and source hash](real-2223.json).
The October 2022 count also matches [TNT Sports](https://www.tntsports.co.uk/football/premier-league/2022-2023/live-liverpool-manchester-city_mtc1354543/live-stats.shtml).
The April 2023 count matches [Planet Football](https://www.planetfootball.com/quick-reads/man-city-liverpool-stats-outrageous-statement-guardiola-grealish-de-bruyne).
Different publications may share one underlying provider.

[Question before obtaining the data](reality-plan.md), [computation](reality-score.py), [event and fixture records](reality.json), [how swapping the plan affected play](formation-notes.md).
Replay the calculation with python3 -B reality-score.py from this directory.
The original audit archive is required for the original games.
Recounting the stored events matched the saved result.
There is no claim here about other divisions, counterfactual real managers, statistical independence across simulation rows or the frequency of an official shot without a shoot command.
