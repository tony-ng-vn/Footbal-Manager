# What does perception cost with 22 players?

**Keep the next test on a single CPU worker.**
All 22 sensors, short-term memory and the frozen gaze policy together took a median 2.57 ms per simulated second on the recorded minute.
The range was 2.14 to 3.31 ms.
No gameplay benefit follows from the timing.

| Workload | Elapsed ms per simulated second, median [minimum, maximum] | Median CPU ms per simulated second |
| --- | ---: | ---: |
| Torso vision and memory | 2.16 [2.03, 5.36] | 2.06 |
| Ball tracking and memory | 2.17 [1.90, 2.43] | 2.09 |
| Learned attention and memory | 2.57 [2.14, 3.31] | 2.44 |
| Separate original match including its ordinary vision and physics | 5.59 [4.20, 7.17] | 5.25 |

The last row times the complete original headless minute at 7000c8c, including the final frame and its live policies.
It is a scale reference.
The isolated learned workload was about 46% of that elapsed time.
Adding the two figures would count sensing twice.
We did not measure the time of a live match with the trained player.

## What ran

The [benchmark](bench.mjs) replays all 22 players in the same recorded 60 seconds at 20 Hz from seed 20261220.
At b029c82 the sensor evaluates each candidate against the other bodies, tracks motion and forgets old observations.
Each observer has its own memory, peripheral width and achievable gaze direction.
The loop excludes input preparation, rendering and physical execution.
It offers attention to everyone for the entire minute to measure high demand.
It does not use recorded intentions as policy features.
It verifies 26400 personal observations and 6600 forest evaluations on each learned run.
The full-match run independently verifies all 1201 frames and 165 events against the source recording, outside the timer.

There were two series, each with a warm-up and eight measured repeats per mode.
Order rotated and reversed so each mode occupied every position twice per series.
[Raw times](timing.json) are milliseconds for a full simulated minute, in round order within each mode.
The two learned medians were 2.51 and 2.65 ms per simulated second.
The learner took longer than ball tracking in all 16 paired rounds, by a median 0.38 ms per simulated second.
The torso comparison was noisier.
One 5.36 ms torso observation was retained.
No checks failed or results were dropped.

The machine was shared.
One-minute load averages ranged from 8.45 to 13.10 at the endpoints on a 12-logical-core Apple M4 Pro.
Node 24.13 ran single-threaded at low priority.
Across the timed learned rounds, CPU time was 93% of elapsed time.
A separate CPU profile attributed 650 of 867 samples under the sensor loop to the sensor function and 53 more to its visibility check.
The profile includes all three sensor modes and warm-up.
It excludes garbage collection samples outside the loop's stack.
Investigate filtering and memory work before growing the policy or buying hardware.

## Reproduce

Use the [same recording and engine history](README.md#reproduce) plus the merged player at b029c82.
Run each command from the repository root in Bash.

```bash
source cloud/env.sh
bash research/receiver-scanning/full-pitch/bench.sh profile
bash research/receiver-scanning/full-pitch/bench.sh time
```

The profile command keeps a separate diagnostic run.
Each timing command produces one series in `artifacts/scanning/full-pitch/time.json`.
Save it before running a second series.
Absolute timings vary by host and load.
The [earlier drill timing](../anticipation/README.md) used only three objects and cannot estimate full-pitch occlusion cost.
