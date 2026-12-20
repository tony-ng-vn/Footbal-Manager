# Does an earlier look lead to an earlier pass?

**No pass to the same teammate left sooner in this comparison.**
In 54 approaches we scheduled one earlier or one later reading of each selected rival.
Both paths obtained all scheduled readings in 53 approaches.
All 16 paired requests and 14 paired strikes went to the same teammates at the same times.
One request disappeared and another appeared.
Neither became a strike.

Moving two sightings per rival later added one strike in a second comparison.
It produced no direct reception.
Keep the current controller.

## A sharper picture can change the choice

The [previous test](../omissions/README.md) removed updates while the player continued to look.
The [new schedules](protocol.md) keep either the first or last available readings of the same opponents.
The two-reading schedules use disjoint pairs with equal spacing of at most 250 ms.
They cover a slightly different sample from the single readings.

First hold the physical play and gaze fixed.
At the [last common observation](../sightings/protocol.md) measure the distance from the true position and the size of the velocity error.
Score a rival only if its record still exists in both versions.
Each record covers one rival in one approach.
An early reading can expire during the window.

| Rival group | Looks | Records | Expired early / late | Scored | Position error early / late | Velocity error early / late |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Seen by both | 1 | 137 | 19 / 0 | 118 | 1.719 / 0.652 m | 2.287 / 2.309 m/s |
| Seen by both | 2 | 128 | 17 / 0 | 111 | 1.203 / 0.268 m | 2.799 / 1.242 m/s |
| Glance only | 1 | 24 | 1 / 1 | 23 | 1.271 / 0.760 m | 2.687 / 2.756 m/s |
| Glance only | 2 | 18 | 1 / 1 | 17 | 0.602 / 0.282 m | 2.393 / 1.527 m/s |

In the first group, both original paths saw the rival during the window and immediate access revealed them sooner.
In the second, only the original immediate glance revealed the rival.
Both new schedules keep that glance.
Only the selected observations can change.
All selected rivals in a group change together.

Of the 137 records in the first row, 58 already had a prior sighting in memory.
Even one fresh reading can then reveal movement if the gap is short enough.
Without prior memory the first reading gives no velocity.
The mean position error fell from 1.766 to 0.660 m on the 56 surviving remembered pairs and from 1.675 to 0.644 m on the other 62.
At the 39 comparable choices with a visible ball, the list of available passes changed 14 times.
The chosen action, teammate, aim or swing changed eight times.

## When the receiver can react

Replay each situation from kickoff.
The receiver's own gaze and movement determine which scheduled sightings actually arrive.
Verify the physical inputs and events through the first movement difference, including its decision tick.
Then let both games continue independently.

A request means the first positive request to swing for a pass.
A strike requires the ball to leave the boot as a pass before closure.
Each gain below occurred with the earlier schedule alone.
Each loss occurred with the later schedule alone.
The same approach can contribute to several rows.

| Rivals | Looks | Press | Approaches | Paired requests | Gained / lost requests | Paired strikes | Gained / lost strikes | Both received |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Seen by both | 1 | 0.64 | 34 | 10 | 1 / 0 | 9 | 0 / 0 | 0 |
| Seen by both | 1 | 0.86 | 20 | 6 | 0 / 1 | 5 | 0 / 0 | 0 |
| Seen by both | 2 | 0.64 | 34 | 10 | 1 / 0 | 9 | 0 / 0 | 0 |
| Seen by both | 2 | 0.86 | 19 | 6 | 1 / 1 | 5 | 0 / 1 | 0 |
| Glance only | 1 | 0.64 | 10 | 3 | 0 / 0 | 3 | 0 / 0 | 1 |
| Glance only | 1 | 0.86 | 5 | 0 | 0 / 0 | 0 | 0 / 0 | 0 |
| Glance only | 2 | 0.64 | 7 | 2 | 0 / 0 | 2 | 0 / 0 | 1 |
| Glance only | 2 | 0.86 | 5 | 0 | 0 / 0 | 0 | 0 / 0 | 0 |

The earlier schedule delivered all 453 planned updates across groups.
The later schedule missed eight, all in case 35 on opening 78700003 at press 0.64.
Three rivals accounted for three missed slots with one look and five with two.
Neither schedule produced a pass there.
Restricting the comparison to complete pairs left the request and strike counts unchanged.
The single direct reception is the same play in both rows.
No replay gained or lost one.

### Cases to inspect

- In case 19, with two looks, Away 9 asked to pass to Away 3 at 900 ms on the early path.
  On the late path the player initially chose Away 8, then asked to pass to Away 2 at 2,650 ms.
  Neither request produced a qualifying pass strike.
- In case 47, Home 8 carried on the early path.
  With two later looks at each of five opponents, Home 8 chose Home 6 at 950 ms, requested a pass at 1,350 ms and struck at 1,409.335 ms.
  Keeping just one sighting led to a carry at either time.
- In case 57, seeing Home 10 once at 200 or 400 ms led to the same carry followed by a pass to Away 11.
  Seeing Home 10 twice at 200 and 250 ms did the same.
  Two sightings at 350 and 400 ms led to a pass to Away 10 instead.
  The strike came 669.764 ms sooner, but neither pass reached a teammate directly.

The one-reading and two-reading comparisons in the main group had paired strikes in six openings at press 0.64 and four at 0.86.
The original pilot required six at each.
The eight development openings reuse one unfamiliar squad under two instructions and both side assignments.
We already knew the original outcomes, including the target change in case 57.
The schedules use hindsight and cannot guide a live player.
The current integration branch has different defending, interception and shooting.

## Reproduce

Use the [original pilot](../README.md#scope-and-replay) and [sighting comparison](../sightings/README.md#reproduce).
Pass the printed folder containing `approaches.json` and `sightings.json`.
Fetch the measurement commit only if missing.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 0c17a88b4db762171cec7b6db0f94a4737957396
bash research/intelligence/stopping/receiving-glance/reproduce.sh --matched PATH/TO/SIGHTING_RUN
```

Open `report.html` and compare each rival on the fixed path, then read both live timelines.
The [published summary](results.json) uses `parent` for the later schedule and `glance` for the earlier one in the timing counts.
The `complete` counts require every scheduled reading on both sides.
The command checks the pinned input hashes, all 90 unmodified receivers, 134 pairs and 268 live branches.
It writes `pairs.json` with SHA-256 `6130bfd67bbead8f1fdd75799b3ff19507870de0fff22b3bb4e9d95512fac5b9`.
Independent counting matched all 4,985 summary values and 89 fixed choice pairs (178 ranked choices).
The first opening and all 90 control plays reproduced exactly.

One low-priority worker on macOS arm64 used development openings 78700000 through 78700007.
The first opening took 41.24 seconds using 41.11 CPU seconds.
All eight took 317.38 seconds using 307.25 CPU seconds.
A clean run with 72 checks and report generation took 370.75 seconds using 337.70 CPU seconds.
Both datasets matched byte for byte.
We used no new openings, fitted policies or simulation changes.
