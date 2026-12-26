# Does waiting to glance change pass timing?

**The receiver struck a pass in the same 19 situations, with one direct reception in both versions.**
In 18 pairs they aimed at the same teammate and first requested a pass at exactly the same time.
The one substantial advance involved changing whom to pass to.
There is too little coverage to decide whether looking earlier generally helps.

## What changed?

The [pilot](../README.md) compared the usual gaze with an inside glance.
Here both receivers can glance inside.
One can ask immediately and the other must wait 250 ms before asking.
We blocked receiving glances only on the first five decisions.
Nothing was queued.
At 250 ms the player decided again, so a delayed glance could first affect sight at 300 ms.
The same 21 other players, physical controls, ball and referee continued from kickoff in each replay.

Each pair of counts below gives immediate access / waiting.
A change in sight means a difference from the usual gaze while the receiver still had the same physical inputs.
It includes losing sight of a rival.
It cannot tell us whether the same defender came into view earlier.

| Outcome | Press 0.64 | Press 0.86 |
|---|---:|---:|
| Opportunities | 52 | 38 |
| Asked to glance | 52 / 38 | 38 / 24 |
| Gaze changed | 51 / 38 | 35 / 24 |
| Set of freshly seen rivals changed | 50 / 36 | 35 / 24 |
| Set changed by the first new kick choice | 26 / 21 | 24 / 20 |
| Requested a pass | 14 / 14 | 8 / 9 |
| Struck a pass | 12 / 12 | 7 / 7 |
| Direct receptions | 1 / 1 | 0 / 0 |
| Openings with paired strikes (out of eight) | 8 | 5 |
| Mean time change with a three-second cap | -12.880881 ms | -0.000543 ms |

After waiting, the player asked at 250 ms in 62 cases and never asked before the opportunity closed in 28.
Both versions made a new kick choice in the same 50 situations.
In seven of these cases the waiting player never asked in time.
In another two the player asked without changing which rivals were freshly seen by the choice.
Across all 90 opportunities, 22 pairs requested a pass, 21 at the same instant.
In one more case only the waiting player requested a pass and the opportunity timed out.
Neither version requested a pass in the remaining 67.

## Three approaches to inspect

- On 78700000 at 0.64, Away 9 started at tick 634.
  The set of fresh rivals changed after 100 ms with immediate access and 300 ms after waiting.
  Both requested a pass to Away 8 at 1,500 ms and struck at 1,747.875 ms.
- On 78700005 at 0.64, Away 6 started at tick 357.
  Both could still look at 250 ms.
  At 700 ms one chose Away 10 and the other chose to carry, then chose Away 11 at 1,600 ms.
  With immediate access the pass request came 750 ms sooner and the strike came 669.764 ms sooner.
  The time from request to contact increased by 80.236 ms.
  Neither pass went directly to a teammate.
- On 78700000 at 0.86, Away 5 started at tick 929.
  Only the waiting player requested a pass at 1,650 ms.
  The other carried and neither struck a pass.

Of the 18 pairs aimed at the same teammate, 16 had identical strike times.
The other two, both Home 6 on 78700003, changed aim and struck less than 0.05 ms earlier.
Only Away 6 to Away 8 on 78700001 at 0.64 produced a direct reception in either version.

## How to interpret the comparison

The mean uses all opportunities, counting each missed strike as three seconds.
A negative difference means the time to strike was shorter with immediate access.
The single change of teammate accounts for almost the entire reduction at 0.64.
A direct reception requires uninterrupted teammate contact at least two metres away and control within two seconds of the strike.
The [protocol](protocol.md) requires paired strikes on six of eight openings at each press.
Before running the restriction we knew only five were possible at 0.86.
No controller or further evaluation was selected.

These 90 opportunities came from 32 one-minute development fixtures against one unfamiliar squad with fixed plans and both assignments of sides.
They share eight openings.
The [summary](results.json) keeps each opening together and includes the usual receiver as a separate reference.
The [replay](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/delay/audit.ts) checked all 38,432 original frames and both earlier histories against the [execution audit](../execution/README.md).
It compared private views through the first change in a movement command or the close of the opportunity, whichever came first.
Only 85 immediate paths still supported that comparison at 250 ms.
The pilot could inspect all 90 at that instant because it held the original movement fixed.

## Reproduce

Use the [pilot trace and pinned revisions](../README.md) from the repository root.
Fetch the measurement revision if missing and replace PATH/TO with the pilot output folder.

```sh
git fetch --no-tags --no-write-fetch-head --refmap= origin 58451084340781123cac419b0df722c91e9e160d
bash research/intelligence/stopping/receiving-glance/reproduce.sh --delay PATH/TO/openings.jsonl
```

Open `report.html` to step through the immediate and waiting timelines.
The viewer shows the usual strike as a reference.
The command writes `delay.json` and the complete records in `approaches.json`.
The latter has SHA-256 `4c5c0e1387ffee3d2cf28cfb0981a3ebd743b908e10cee24d85ec9eab34bd906`.

One low-priority worker on macOS arm64 used development openings 78700000 through 78700007.
The first opening took 31.98 s with 31.39 CPU seconds.
All 32 original paths and 180 receiver branches took 191.23 s with 189.55 CPU seconds.
The complete command took 203.79 s with 199.05 CPU seconds and reproduced both data files and the report byte for byte.
No training, new openings or gameplay changes were involved.
