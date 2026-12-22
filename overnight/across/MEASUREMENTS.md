# Measurements from frozen paths

The first five panels contain 128 independently drawn starts in all.
Each start ran on the right and the left for all seven arms.
The slowFollow panel reuses the 32 follow draws with a slower dry roll through the same pitch mark at the same time.
Do not pool that panel or count the mirrors as independent observations.
Numbers below come from the raw records and agree with the original summaries.
Use [the handoff](HANDOFF.md) for the decision and [the ledger](ledger.csv.gz) for individual paths.

## First touches in both mirrors

Each cell counts starts for which both mirrors passed the same test.
First requires an applied impact before the first credibility warning.
Forward adds the direction, through-step support, movement, time and no-early-repeat requirements.
Driven is a forward by the active requested toe.
Long is a forward with the additional 58.3 ms support screen.
The historical timing metric is separate and retains its original speed, phase and driven-strike requirements.
Next requires a fresh supported physical contact and the full observation window, independently of first direction.
Only the final two columns count individual sides.
A failed launch is an admitted swing without a driven forward first touch.

| Panel | Arm | Starts | First | Forward | Driven | Long | Next | Launched sides | Failed launches |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| validation | stride | 16 | 3 | 1 | 0 | 1 | 0 | 0 | 0 |
| validation | fixed | 16 | 2 | 0 | 0 | 0 | 0 | 10 | 10 |
| validation | clock | 16 | 3 | 0 | 0 | 0 | 0 | 18 | 18 |
| validation | original | 16 | 3 | 1 | 0 | 1 | 0 | 0 | 0 |
| validation | ready | 16 | 3 | 1 | 1 | 0 | 0 | 26 | 24 |
| validation | guard | 16 | 3 | 0 | 0 | 0 | 0 | 14 | 14 |
| validation | reserve | 16 | 3 | 1 | 1 | 0 | 0 | 2 | 0 |
| cross | stride | 32 | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| cross | fixed | 32 | 8 | 3 | 3 | 1 | 0 | 22 | 16 |
| cross | clock | 32 | 9 | 3 | 3 | 1 | 0 | 46 | 40 |
| cross | original | 32 | 7 | 0 | 0 | 0 | 0 | 0 | 0 |
| cross | ready | 32 | 10 | 1 | 1 | 0 | 0 | 58 | 56 |
| cross | guard | 32 | 10 | 1 | 1 | 0 | 0 | 48 | 46 |
| cross | reserve | 32 | 9 | 1 | 1 | 1 | 0 | 4 | 2 |
| follow | stride | 32 | 14 | 0 | 0 | 0 | 0 | 0 | 0 |
| follow | fixed | 32 | 12 | 0 | 0 | 0 | 0 | 26 | 26 |
| follow | clock | 32 | 13 | 1 | 1 | 1 | 0 | 46 | 44 |
| follow | original | 32 | 14 | 0 | 0 | 0 | 0 | 0 | 0 |
| follow | ready | 32 | 14 | 0 | 0 | 0 | 0 | 2 | 2 |
| follow | guard | 32 | 14 | 0 | 0 | 0 | 0 | 0 | 0 |
| follow | reserve | 32 | 14 | 0 | 0 | 0 | 0 | 0 | 0 |
| unseen | stride | 32 | 3 | 2 | 0 | 0 | 0 | 0 | 0 |
| unseen | fixed | 32 | 4 | 2 | 1 | 1 | 0 | 26 | 24 |
| unseen | clock | 32 | 5 | 4 | 3 | 3 | 0 | 52 | 46 |
| unseen | original | 32 | 3 | 2 | 0 | 0 | 0 | 0 | 0 |
| unseen | ready | 32 | 5 | 3 | 2 | 2 | 0 | 54 | 50 |
| unseen | guard | 32 | 5 | 3 | 2 | 2 | 0 | 48 | 44 |
| unseen | reserve | 32 | 4 | 3 | 1 | 1 | 0 | 2 | 0 |
| head | stride | 16 | 10 | 5 | 0 | 5 | 0 | 0 | 0 |
| head | fixed | 16 | 12 | 6 | 4 | 4 | 0 | 12 | 4 |
| head | clock | 16 | 11 | 5 | 5 | 3 | 0 | 24 | 14 |
| head | original | 16 | 13 | 7 | 6 | 4 | 0 | 14 | 2 |
| head | ready | 16 | 10 | 5 | 5 | 3 | 0 | 30 | 20 |
| head | guard | 16 | 9 | 4 | 4 | 3 | 0 | 20 | 12 |
| head | reserve | 16 | 10 | 5 | 3 | 5 | 0 | 8 | 2 |
| slowFollow | stride | 32 | 17 | 2 | 0 | 2 | 0 | 0 | 0 |
| slowFollow | fixed | 32 | 18 | 6 | 4 | 4 | 0 | 26 | 18 |
| slowFollow | clock | 32 | 20 | 10 | 8 | 8 | 0 | 46 | 30 |
| slowFollow | original | 32 | 17 | 2 | 0 | 2 | 0 | 0 | 0 |
| slowFollow | ready | 32 | 19 | 10 | 10 | 8 | 0 | 54 | 34 |
| slowFollow | guard | 32 | 20 | 12 | 10 | 10 | 0 | 42 | 22 |
| slowFollow | reserve | 32 | 20 | 11 | 9 | 10 | 0 | 22 | 4 |

## Paired changes in forward touches

Reserve appears first in the two counts.
Each change gives gains and losses against that comparator on the same starts.
The clean comparison requires both arms to finish both mirrors with no cutoff anywhere in two seconds.
That comparison changes the denominator and can remove a case precisely because one arm failed.
It is a diagnostic alongside the all-start analysis.

| Panel | Against | All | Reserve / other | Change | Both clean | Clean counts | Clean change | Long on all |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| validation | stride | 16 | 1/1 | +0/-0 | 15 | 1/1 | +0/-0 | 0/1 |
| validation | fixed | 16 | 1/0 | +1/-0 | 13 | 1/0 | +1/-0 | 0/0 |
| validation | clock | 16 | 1/0 | +1/-0 | 13 | 1/0 | +1/-0 | 0/0 |
| validation | original | 16 | 1/1 | +0/-0 | 15 | 1/1 | +0/-0 | 0/1 |
| validation | ready | 16 | 1/1 | +1/-1 | 14 | 1/1 | +1/-1 | 0/0 |
| validation | guard | 16 | 1/0 | +1/-0 | 15 | 1/0 | +1/-0 | 0/0 |
| cross | stride | 32 | 1/0 | +1/-0 | 28 | 1/0 | +1/-0 | 1/0 |
| cross | fixed | 32 | 1/3 | +0/-2 | 27 | 1/2 | +0/-1 | 1/1 |
| cross | clock | 32 | 1/3 | +0/-2 | 27 | 1/2 | +0/-1 | 1/1 |
| cross | original | 32 | 1/0 | +1/-0 | 28 | 1/0 | +1/-0 | 1/0 |
| cross | ready | 32 | 1/1 | +1/-1 | 25 | 1/1 | +1/-1 | 1/0 |
| cross | guard | 32 | 1/1 | +1/-1 | 26 | 1/1 | +1/-1 | 1/0 |
| follow | stride | 32 | 0/0 | +0/-0 | 27 | 0/0 | +0/-0 | 0/0 |
| follow | fixed | 32 | 0/0 | +0/-0 | 26 | 0/0 | +0/-0 | 0/0 |
| follow | clock | 32 | 0/1 | +0/-1 | 26 | 0/1 | +0/-1 | 0/1 |
| follow | original | 32 | 0/0 | +0/-0 | 27 | 0/0 | +0/-0 | 0/0 |
| follow | ready | 32 | 0/0 | +0/-0 | 27 | 0/0 | +0/-0 | 0/0 |
| follow | guard | 32 | 0/0 | +0/-0 | 27 | 0/0 | +0/-0 | 0/0 |
| unseen | stride | 32 | 3/2 | +1/-0 | 29 | 3/2 | +1/-0 | 1/0 |
| unseen | fixed | 32 | 3/2 | +1/-0 | 28 | 3/2 | +1/-0 | 1/1 |
| unseen | clock | 32 | 3/4 | +1/-2 | 28 | 3/3 | +1/-1 | 1/3 |
| unseen | original | 32 | 3/2 | +1/-0 | 29 | 3/2 | +1/-0 | 1/0 |
| unseen | ready | 32 | 3/3 | +1/-1 | 29 | 3/3 | +1/-1 | 1/2 |
| unseen | guard | 32 | 3/3 | +1/-1 | 29 | 3/3 | +1/-1 | 1/2 |
| head | stride | 16 | 5/5 | +1/-1 | 14 | 4/4 | +0/-0 | 5/5 |
| head | fixed | 16 | 5/6 | +0/-1 | 15 | 5/5 | +0/-0 | 5/4 |
| head | clock | 16 | 5/5 | +0/-0 | 15 | 5/5 | +0/-0 | 5/3 |
| head | original | 16 | 5/7 | +0/-2 | 15 | 5/6 | +0/-1 | 5/4 |
| head | ready | 16 | 5/5 | +1/-1 | 13 | 4/5 | +0/-1 | 5/3 |
| head | guard | 16 | 5/4 | +1/-0 | 14 | 4/4 | +0/-0 | 5/3 |
| slowFollow | stride | 32 | 11/2 | +9/-0 | 25 | 10/2 | +8/-0 | 10/2 |
| slowFollow | fixed | 32 | 11/6 | +5/-0 | 25 | 10/6 | +4/-0 | 10/4 |
| slowFollow | clock | 32 | 11/10 | +1/-0 | 27 | 11/10 | +1/-0 | 10/8 |
| slowFollow | original | 32 | 11/2 | +9/-0 | 25 | 10/2 | +8/-0 | 10/2 |
| slowFollow | ready | 32 | 11/10 | +2/-1 | 25 | 9/9 | +0/-0 | 10/8 |
| slowFollow | guard | 32 | 11/12 | +0/-1 | 27 | 11/11 | +0/-0 | 10/10 |

## What blocks a second play?

Here a side is one two-second path.
Raw first and raw second count paths with at least that many impulses, including censored suffixes.
Later means the second impulse came more than 100 ms after the first.
Fast is a repeat within 100 ms after either of the first two contacts.
Fast is a screening rule, not a diagnosis of every fast pair as an impossible collision.
Geometry counts an unhandled boot entry, occupied second surface, excess overlap or bad impulse.
Body counts a conservative limb envelope before the required horizon, even when it precedes any boot hit.
Support counts a failed short opposite plant on either touch, including an unavailable support window.
Short means fewer than 500 ms after first or fewer than 100 ms after the second.
A cutoff can precede the contact that generated a warning.
The warnings overlap and do not sum to the failure count.

| Panel | Arm | Sides | Raw first | Clean miss | Raw second | Later | Fast | Geometry | Body | Support | Short | Next |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| validation | stride | 32 | 8 | 24 | 0 | 0 | 0 | 0 | 2 | 6 | 0 | 0 |
| validation | fixed | 32 | 8 | 24 | 4 | 2 | 2 | 2 | 4 | 8 | 0 | 0 |
| validation | clock | 32 | 8 | 24 | 6 | 2 | 4 | 2 | 4 | 8 | 0 | 0 |
| validation | original | 32 | 8 | 24 | 0 | 0 | 0 | 0 | 2 | 6 | 0 | 0 |
| validation | ready | 32 | 8 | 24 | 4 | 0 | 4 | 2 | 2 | 6 | 0 | 0 |
| validation | guard | 32 | 6 | 26 | 2 | 0 | 2 | 0 | 2 | 6 | 0 | 0 |
| validation | reserve | 32 | 8 | 24 | 0 | 0 | 0 | 0 | 2 | 6 | 0 | 0 |
| cross | stride | 64 | 14 | 50 | 2 | 0 | 2 | 2 | 4 | 14 | 0 | 0 |
| cross | fixed | 64 | 18 | 46 | 0 | 0 | 0 | 0 | 4 | 12 | 0 | 0 |
| cross | clock | 64 | 20 | 44 | 0 | 0 | 0 | 0 | 6 | 12 | 0 | 0 |
| cross | original | 64 | 14 | 50 | 2 | 0 | 2 | 2 | 4 | 14 | 0 | 0 |
| cross | ready | 64 | 28 | 36 | 2 | 0 | 2 | 2 | 12 | 20 | 0 | 0 |
| cross | guard | 64 | 26 | 38 | 0 | 0 | 0 | 0 | 10 | 18 | 0 | 0 |
| cross | reserve | 64 | 18 | 46 | 2 | 0 | 2 | 2 | 6 | 14 | 0 | 0 |
| follow | stride | 64 | 34 | 28 | 6 | 2 | 4 | 3 | 7 | 30 | 0 | 0 |
| follow | fixed | 64 | 32 | 30 | 8 | 2 | 6 | 5 | 7 | 28 | 0 | 0 |
| follow | clock | 64 | 34 | 28 | 8 | 2 | 6 | 5 | 7 | 28 | 0 | 0 |
| follow | original | 64 | 34 | 28 | 6 | 2 | 4 | 3 | 7 | 30 | 0 | 0 |
| follow | ready | 64 | 34 | 28 | 6 | 2 | 4 | 3 | 7 | 30 | 0 | 0 |
| follow | guard | 64 | 34 | 28 | 6 | 2 | 4 | 3 | 7 | 30 | 0 | 0 |
| follow | reserve | 64 | 34 | 28 | 6 | 2 | 4 | 3 | 7 | 30 | 0 | 0 |
| unseen | stride | 64 | 10 | 54 | 2 | 0 | 2 | 0 | 6 | 6 | 0 | 0 |
| unseen | fixed | 64 | 12 | 52 | 2 | 0 | 2 | 2 | 6 | 8 | 0 | 0 |
| unseen | clock | 64 | 14 | 50 | 2 | 0 | 2 | 2 | 4 | 6 | 0 | 0 |
| unseen | original | 64 | 10 | 54 | 2 | 0 | 2 | 0 | 6 | 6 | 0 | 0 |
| unseen | ready | 64 | 14 | 50 | 2 | 0 | 2 | 0 | 6 | 6 | 0 | 0 |
| unseen | guard | 64 | 14 | 50 | 2 | 0 | 2 | 0 | 6 | 6 | 0 | 0 |
| unseen | reserve | 64 | 12 | 52 | 2 | 0 | 2 | 0 | 6 | 6 | 0 | 0 |
| head | stride | 32 | 22 | 10 | 3 | 1 | 2 | 2 | 0 | 10 | 0 | 0 |
| head | fixed | 32 | 24 | 8 | 1 | 1 | 0 | 0 | 0 | 12 | 0 | 0 |
| head | clock | 32 | 24 | 8 | 3 | 1 | 2 | 2 | 0 | 12 | 0 | 0 |
| head | original | 32 | 26 | 6 | 1 | 1 | 0 | 0 | 0 | 12 | 0 | 0 |
| head | ready | 32 | 26 | 6 | 7 | 1 | 6 | 4 | 2 | 12 | 0 | 0 |
| head | guard | 32 | 22 | 10 | 5 | 1 | 4 | 4 | 0 | 10 | 0 | 0 |
| head | reserve | 32 | 22 | 10 | 3 | 1 | 2 | 2 | 0 | 10 | 0 | 0 |
| slowFollow | stride | 64 | 36 | 28 | 16 | 7 | 12 | 14 | 2 | 23 | 3 | 0 |
| slowFollow | fixed | 64 | 38 | 26 | 14 | 7 | 10 | 12 | 2 | 19 | 3 | 0 |
| slowFollow | clock | 64 | 42 | 22 | 11 | 5 | 8 | 8 | 2 | 15 | 0 | 0 |
| slowFollow | original | 64 | 36 | 28 | 16 | 7 | 12 | 14 | 2 | 23 | 3 | 0 |
| slowFollow | ready | 64 | 42 | 22 | 15 | 5 | 12 | 12 | 2 | 15 | 0 | 0 |
| slowFollow | guard | 64 | 42 | 22 | 11 | 5 | 8 | 8 | 2 | 11 | 0 | 0 |
| slowFollow | reserve | 64 | 42 | 22 | 13 | 5 | 10 | 10 | 2 | 11 | 0 | 0 |

## Overlapping warnings among paths with a raw second impulse

Fast 1 is a second within 100 ms of first.
Fast 2 is a third within 100 ms of second.
No gap means the trajectory did not show a full sample more than 2 mm clear of every boot between the first two impulses.
A missing time window can also prevent any second impulse from being observed.
Those missing windows appear in the preceding table.

| Panel | Arm | Raw second | Fast 1 | Fast 2 | No gap | Geometry | Body | First plant | Second plant | Short |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| validation | stride | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| validation | clock | 6 | 4 | 0 | 2 | 2 | 4 | 4 | 4 | 0 |
| validation | reserve | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| cross | stride | 2 | 2 | 0 | 1 | 0 | 2 | 2 | 2 | 0 |
| cross | clock | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| cross | reserve | 2 | 2 | 0 | 1 | 0 | 2 | 2 | 2 | 0 |
| follow | stride | 6 | 4 | 2 | 3 | 3 | 1 | 1 | 4 | 0 |
| follow | clock | 8 | 6 | 3 | 5 | 5 | 1 | 3 | 4 | 0 |
| follow | reserve | 6 | 4 | 2 | 3 | 3 | 1 | 1 | 4 | 0 |
| unseen | stride | 2 | 2 | 0 | 0 | 0 | 2 | 2 | 2 | 0 |
| unseen | clock | 2 | 2 | 0 | 0 | 0 | 2 | 2 | 2 | 0 |
| unseen | reserve | 2 | 2 | 0 | 0 | 0 | 2 | 2 | 2 | 0 |
| head | stride | 3 | 2 | 0 | 2 | 2 | 0 | 1 | 1 | 0 |
| head | clock | 3 | 2 | 2 | 2 | 2 | 0 | 1 | 1 | 0 |
| head | reserve | 3 | 2 | 2 | 2 | 2 | 0 | 1 | 1 | 0 |
| slowFollow | stride | 16 | 9 | 4 | 9 | 14 | 2 | 7 | 4 | 3 |
| slowFollow | clock | 11 | 6 | 3 | 6 | 8 | 2 | 4 | 3 | 0 |
| slowFollow | reserve | 13 | 8 | 3 | 8 | 10 | 2 | 4 | 3 | 0 |

## One primary outcome per side for reserve

This summary assigns one reason in order of the observed cutoff, repeat, separation, time, support and travel checks.
Escaped means no second impulse despite a complete running window and short first support.
An escaped ball can follow a useful forward pass.
The extra slower development rows show why a short observation can matter even when its frozen count is zero.

| Panel | Sides | deep overlap | early repeat | escaped | first support | limb bound | miss | residual entry | second support | short record |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| validation | 32 | 0 | 0 | 2 | 4 | 2 | 24 | 0 | 0 | 0 |
| cross | 64 | 0 | 0 | 2 | 8 | 6 | 46 | 2 | 0 | 0 |
| follow | 64 | 0 | 1 | 2 | 23 | 6 | 28 | 3 | 1 | 0 |
| unseen | 64 | 0 | 0 | 6 | 0 | 6 | 52 | 0 | 0 | 0 |
| head | 32 | 0 | 0 | 10 | 10 | 0 | 10 | 2 | 0 | 0 |
| slowFollow | 64 | 0 | 0 | 23 | 8 | 2 | 22 | 8 | 1 | 0 |
| slow2.2 | 48 | 0 | 0 | 6 | 18 | 2 | 18 | 4 | 0 | 0 |
| slow3.2 | 48 | 2 | 1 | 6 | 13 | 0 | 18 | 6 | 0 | 2 |
| slow4.2 | 48 | 14 | 2 | 0 | 0 | 4 | 24 | 4 | 0 | 0 |

## What could be seen before the decision deadline?

A sighting may arrive too late, especially when the pass starts behind the runner.
Count deliveries by 650 ms even when the controller had already committed.
The reserve policy itself stops reading at commitment.
The two clocks require a timely pair and ignore values, whereas the patient clock needs only time and plant.

| Panel | Sides | No image by 650 ms | Less than two | Reserve launches | Ready launches | Guard launches | Patient launches |
| --- | --- | --- | --- | --- | --- | --- | --- |
| validation | 32 | 0 | 0 | 2 | 26 | 14 | 18 |
| cross | 64 | 0 | 0 | 4 | 58 | 48 | 46 |
| follow | 64 | 54 | 54 | 0 | 2 | 0 | 46 |
| unseen | 64 | 2 | 2 | 2 | 54 | 48 | 52 |
| head | 32 | 0 | 0 | 8 | 30 | 20 | 24 |
| slowFollow | 64 | 0 | 0 | 22 | 54 | 42 | 46 |

## Agreement at the shoe

The gap is the shortest distance from the ball centre to the posed contacting shoe minus the 110 mm ball radius.
A negative sign indicates intrusion and a positive sign indicates separation.
Close means an absolute error no greater than 5 mm at the impulse.
It is a diagnostic alongside the registered proxy score.
The final column shows how many original forward pairs also passed the longer support and close shoe screens on both sides.

| Panel | Arm | Forward sides | Driven sides | Close sides | Skin mm min / median / max | Forward pairs | Also long and close |
| --- | --- | --- | --- | --- | --- | --- | --- |
| validation | stride | 2 | 0 | 0 | 11.55 / 11.62 / 11.69 | 1 | 0 |
| validation | clock | 0 | 0 | 0 | - | 0 | 0 |
| validation | guard | 0 | 0 | 0 | - | 0 | 0 |
| validation | reserve | 2 | 2 | 0 | 10.27 / 10.27 / 10.27 | 1 | 0 |
| cross | stride | 0 | 0 | 0 | - | 0 | 0 |
| cross | clock | 6 | 6 | 0 | 5.88 / 8.39 / 16.35 | 3 | 0 |
| cross | guard | 2 | 2 | 2 | -4.18 / -4.13 / -4.09 | 1 | 0 |
| cross | reserve | 2 | 2 | 0 | 5.88 / 5.88 / 5.88 | 1 | 0 |
| follow | stride | 1 | 0 | 1 | 3.70 / 3.70 / 3.70 | 0 | 0 |
| follow | clock | 3 | 2 | 1 | 3.70 / 16.06 / 16.06 | 1 | 0 |
| follow | guard | 1 | 0 | 1 | 3.70 / 3.70 / 3.70 | 0 | 0 |
| follow | reserve | 1 | 0 | 1 | 3.70 / 3.70 / 3.70 | 0 | 0 |
| unseen | stride | 4 | 0 | 4 | 0.37 / 2.13 / 3.05 | 2 | 0 |
| unseen | clock | 8 | 6 | 2 | 0.37 / 10.25 / 16.13 | 4 | 0 |
| unseen | guard | 6 | 4 | 2 | 0.37 / 10.11 / 16.13 | 3 | 0 |
| unseen | reserve | 6 | 2 | 4 | 0.37 / 2.97 / 16.13 | 3 | 0 |
| head | stride | 10 | 0 | 1 | 4.91 / 14.35 / 21.84 | 5 | 0 |
| head | clock | 10 | 10 | 8 | -12.61 / -1.12 / 3.41 | 5 | 3 |
| head | guard | 8 | 8 | 8 | -4.86 / 0.36 / 3.41 | 4 | 3 |
| head | reserve | 10 | 6 | 7 | -1.12 / 3.41 / 10.52 | 5 | 3 |
| slowFollow | stride | 4 | 0 | 4 | -1.74 / -0.69 / 0.35 | 2 | 2 |
| slowFollow | clock | 20 | 16 | 8 | -11.79 / -1.25 / 15.94 | 10 | 3 |
| slowFollow | guard | 24 | 20 | 8 | -11.79 / -4.01 / 15.94 | 12 | 4 |
| slowFollow | reserve | 22 | 18 | 8 | -11.79 / -1.67 / 15.94 | 11 | 4 |

## Matched support movement

A distinct active path is a complete trajectory with a different SHA-256 over the frames and impulses.
Multiple arms that produced the same recording are counted once in this diagnostic.
The table compares each active forward case to its ordinary stride over exactly the same opposing anchor and physics steps.
The support ankle, heel, toe and anchor histories matched throughout.
The statistic is a lower bound on horizontal movement in mm for the recorded, linearly interpolated triangles.
The near-ground bound allows a different material point on every interval, including edge crossings through a plane 3 mm above the pitch.
The unrestricted bound allows the whole shoe as possible support and is more permissive.
The absence of material in the 3 mm band makes that sum undefined.
It does not justify claiming zero slip.
Load, pressure and actual ground forces are unknown.

| Panels | Pose source | Paths | Whole shoe min / median / max | Complete band | Band min / median / max | Any high frame | Empty interval |
| --- | --- | --- | --- | --- | --- | --- | --- |
| five main panels | active | 32 | 32.23 / 41.44 / 129.47 | 30 | 32.39 / 43.14 / 112.98 | 4 | 2 |
| five main panels | passive | 32 | 0.09 / 0.19 / 3.51 | 32 | 0.85 / 1.70 / 5.07 | 0 | 0 |
| slower repeat | active | 22 | 29.26 / 41.02 / 103.41 | 22 | 31.32 / 43.03 / 103.58 | 0 | 0 |
| slower repeat | passive | 22 | 0.14 / 0.20 / 1.20 | 22 | 1.13 / 1.51 / 1.95 | 0 | 0 |

The offline pose diagnostic crossed the two recorded action mixtures and kick clocks with the two observed boot arrays.
It preserved x, velocity, gait phase, idle clock, cadence and opposite boot.
All 54 recorded support summaries, including the lowest point on each frame, followed the mixture exactly in the two synthetic combinations.
The observer never gave a ball, hybrid pose, score or correction to the live runner.
The four corners are physical kick, physical stride and two synthetic numerical queries.
Only the first two are playable records.

## Raw evidence

Use the [individual measurements](metrics.json), [verified event streams](REPLAY.md), [whole plants](matched-plants.json), [pose diagnostic](pose-diagnostic.json) and [decision check](gate.json) for precise values.
The complete JSON Lines for each panel preserve collapsed and overlapping reasons, the actual decisions and all observations.
The compressed ledger is an additional flat index with 4,426 path rows from the six frozen panels and seven example panels.
Each row includes the passive trajectory digest, its outcome and the matching side and key.
Phase at the precise event fraction in the ledger is available in the six frozen panels.
All raw rows also have phase at the beginning of the relevant step, exact hit fractions and actual elapsed time.
