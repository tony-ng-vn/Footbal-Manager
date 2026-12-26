# Did seeing the same defender earlier help?

**The receiver saw an initially hidden opponent sooner in 54 of 90 approaches.**
Of 137 earlier sightings, 127 left matching records by the last shared observation.
In the five comparable choices where information about these opponents still differed, replacing their records alone never changed the kick.

The pass that left 669.764 ms sooner involved a different kind of change.
One rival appeared on the early path alone.
At the first decision, adding that rival to the waiting player's view reproduced the choice to pass.

## Which players appeared sooner?

The [delay comparison](../delay/README.md) let the receiver ask for an inside glance immediately or after 250 ms.
Here we [match each player by identity](protocol.md) on the same 90 approaches.
Count only fresh observations after the decision to receive.
Compare through the earliest new kick choice, change in movement command relative to the usual receiver or final live decision.
The observation informing a command counts, while one arriving with the event that closed the opportunity does not.
One window at press 0.86 ended before any new sighting was possible.

The counts below cover rivals who started out of view.
Earlier, later and tied compare the first sighting of the same rival on both paths.
Early only and wait only mean the rival was seen on just one path within this window.
The last column counts rivals missing from both paths.

| Press | Starting information | Earlier | Later | Tied | Early only | Wait only | Neither |
|---|---|---:|---:|---:|---:|---:|---:|
| 0.64 | Remembered | 30 | 2 | 40 | 10 | 1 | 18 |
| 0.64 | No record | 56 | 2 | 24 | 17 | 0 | 37 |
| 0.86 | Remembered | 28 | 2 | 30 | 7 | 4 | 16 |
| 0.86 | No record | 23 | 0 | 22 | 7 | 1 | 44 |

The median lead among earlier sightings was 250 ms at both presses.
Each rival counts once per approach, so one receiver can contribute several sightings.
At each press one receiver saw one rival earlier and another later on the same approach.
These figures cover 421 of the 990 rival records.
The other 569 rivals were already visible when the approach began.
The [summary](results.json) also counts teammates, repeats for players in view at the start and all eight openings by press.

## Did the earlier information survive?

| Press | Cases | At least one earlier rival | Earlier rivals | Matched by the end | Age or presence differed | Motion alone differed |
|---|---:|---:|---:|---:|---:|---:|
| 0.64 | 52 | 34 | 86 | 79 | 7 | 0 |
| 0.86 | 38 | 20 | 51 | 48 | 2 | 1 |

On opening 78700000 at 0.64, Away 9 began receiving at tick 634.
The early glance revealed Home 5 at 100 ms and waiting revealed the same opponent at 350 ms.
Both saw Home 5 on every observation from 350 through 550 ms.
By the choice at 1,000 ms they had the same estimate of that player.
Both requested a pass to Away 8 at 1,500 ms and struck at 1,747.875 ms.

Seeing someone at the same time can still leave different estimates of movement.
On 78700007 at 0.86, Away 6 started at tick 893.
Both last saw Home 5 at 450 ms.
Only the early receiver had also seen Home 5 on the preceding observation and could measure the run.
The two estimates differed at 750 ms, but the first choice stayed the same.

## What changed the first choice?

Of the 50 approaches with new kick choices, 49 had both choices on the same physical inputs with a fresh ball.
On 78700007 at 0.86, Away 9 at tick 963 changed the movement command after six ticks, before choosing after 17.
Keep that approach in the sighting and outcome counts.

In 39 of the 49 comparable choices, the early receiver had seen at least one initially hidden rival sooner.
Only five retained a different record for any of those rivals.
We [replayed the waiting player's choice](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/sightings/decision.ts) with just those rivals' records replaced, then the remaining rivals and then all rivals.
The player's ball, teammates, run estimates and scoring rules stayed fixed.
The records include later observations and estimates of motion.
These comparisons isolate information available to the choice.
They do not isolate the effect of a single look on the whole match.

- On 78700005 at 0.64, Away 6 started at tick 357.
  At 700 ms, replacing the records for Home 1, 3, 4 and 5, the four rivals seen earlier, left the choice to carry unchanged.
  The only other differing rival was Home 10, visible from 200 through 400 ms with early access and absent after waiting.
  Replacing the remaining rivals reproduced the choice to pass to Away 10.
  In play the waiting receiver later chose Away 11.
  Neither pass produced a direct reception.
- On 78700000 at 0.86, Away 5 started at tick 929.
  Replacing all rival records changed the waiting player's target from Away 3 to Away 10.
  With the full early view the player actually carried.
  Opponent records alone did not reproduce that choice.

## What happened to the passes?

In the 54 approaches with an earlier rival sighting, the receiver requested a pass on both paths in 17 and struck on both in 15.
The 14 pairs aimed at the same teammate first requested the pass at the same time.
Two of those strike times changed by less than 0.05 ms.
Across the other 36 approaches, the corresponding counts were five requests and four strikes.
One further request after waiting ended without a pass.
The only direct reception came in this second group and happened on both paths.

These groups were formed after play.
They cannot establish that seeing a rival sooner affected the chance of a reception.
The same eight development openings used one unfamiliar squad under two pressing instructions with both assignments of sides.
The [six-opening coverage rule](../delay/protocol.md#coverage-known-before-the-restricted-replay) still fails at 0.86.
Do not use these cases to pick a controller.

## Reproduce

Start with the [pilot trace and pinned revisions](../README.md) from the repository root.
Fetch the measurement revision if missing and replace PATH/TO with the pilot output folder.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 354fb7e7f4205306570eebff582a5baf90e8ecd5
bash research/intelligence/stopping/receiving-glance/reproduce.sh --sightings PATH/TO/openings.jsonl
```

Open `report.html` and choose a situation and a player.
The fields show fixed movement at the three pilot times.
The sighting strips compare the live paths only while they share physical inputs.
The command reproduces `delay.json` and `approaches.json` before writing `identities.json` and `sightings.json`.
The latter has SHA-256 `c9e8897e19413928ce7e92a7405c0d2c57e25e232b36164c5c2dfb859fdcea5e`.

One low-priority CPU worker on macOS arm64 used development seeds 78700000 through 78700007.
The first opening took 30.96 s using 30.59 CPU seconds.
Replaying all 32 one-minute fixtures and 180 receiver branches with the extra observation log took 189.69 s using 187.93 CPU seconds.
The complete command took 206.62 s using 200.71 CPU seconds.
Both case files, the delay summary and the viewer matched byte for byte.
The new summary matched after removing formatting.
These observations come from the archived 356cf8e and 4d02730 players.
Later changes to lateral approaches, restarts and defending are outside this study.
No new fixture, gameplay change, training or evaluation opening was used.
