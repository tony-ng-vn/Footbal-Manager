# What does missing one runner update change in 11v11?

**A teammate can still be remembered but too old to count for a particular decision.**
The first example occurred at 2.45 s of the [recorded minute](https://github.com/tony-ng-vn/Footbal-Manager/tree/95fe0836eb9194ff941a1879139892b937703212).
At tick 49, home #10 last saw home #11 at tick 38.
With that observation the track was 0.55 s old.
Without it the track was 0.60 s old, exactly the age at which the cover test excludes it.
The position errors were 1.17 m and 1.31 m.
Home #10 was offering a short passing option, with #11 ahead.
Age alone cannot tell us whether the run changed.

This is a [paired stress test](protocol.md) on an early full-pitch controller, recorded before offside was implemented.
Seed 20261220 is the integration owner's existing sample.
The player did not have a learned gaze policy.
No live player, coach, motor or match rule was changed here.

## What we measured

Every row below counts a gap that begins when a runner visible in one live frame is unseen in the next.
A gap belongs to one observer and one runner.
We withheld just that runner's last measurement in a private copy of the observer's memory.
We kept every physical occluder in the scene.
The test ends on reacquisition, expiry, a restart or the end of the recording.
The selection uses hindsight to test sensitivity.
It gives a live player no warning of a coming blind spot.

| Sample | Observed runner | Gaps | No estimate on next image | Excluded earlier by age or loss |
| --- | --- | ---: | ---: | ---: |
| First minute | Teammate | 5209 | 29 | 1393 |
| First minute | Opponent | 6145 | 24 | 1285 |
| Rebound excerpt | Teammate | 564 | 5 | 170 |
| Rebound excerpt | Opponent | 615 | 4 | 156 |

In the first minute 53 of 11354 updates left no estimate on the next image when withheld.
During 2678 gaps (23.59%) the two versions differed on at least one age check before seeing the runner again.
The [controller at 7000c8c](https://github.com/tony-ng-vn/Footbal-Manager/blob/7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e/src/eleven/decisions.ts) requires a teammate younger than 0.60 s for cover and an opponent younger than 0.80 s for marking.
It also checks geometry and the state of play.
These counts include keepers and players whose current job does not use that check.
They measure availability of information only.

For the 11301 next images with both estimates, mean age increased from 50 to 116 ms.
Mean position error rose from 1.62 to 6.87 cm.
Removing the update was worse in 10997 cases, better in 234 and effectively tied in 70.
An older estimate can be closer when a runner brakes or changes direction.
The separate rebound excerpt had 326 age or availability differences in 1179 gaps after two seconds of memory warmup.
Mean error rose from 1.69 to 7.17 cm when both estimates existed.
These samples come from one match.
There are no independent-match confidence intervals or claims of possession gains.

## Reproduce

From the repository root in Bash with Node 24.13 or newer, fetch the exact archived source and data if missing.

```bash
source cloud/env.sh
git fetch origin 7000c8cee0df4ffcf4a0e5bb551359f63cfd5d9e
git fetch origin 95fe0836eb9194ff941a1879139892b937703212
bash research/receiver-scanning/full-pitch/reproduce.sh check
```

The [script](reproduce.sh) uses a temporary export of the originating engine.
It reads the gzip recordings as data.
Before measuring, it compares the independent reconstruction to 26422 live private sensor outputs, 1201 physical frames including requests, and 165 events.
Before the first motor step the optional display speed can be absent.
The comparison then uses the recorder's speed from the two unchanged velocity components.
The scorer requires every other runner track and the ball to remain identical in each pair.
It checks 107599 gap observations in the minute and 11875 in the excerpt.
An independent tally from the original observer's sighting timestamps confirmed the first-minute counts.
The [report](results.json) includes a digest of every paired comparison.
The raw game data stay out of this branch.

The first measurement including validation took 4.54 seconds elapsed and 4.48 CPU seconds on one low-priority M4 Pro worker with Node 24.13.
There was no training, GPU or network compute.
