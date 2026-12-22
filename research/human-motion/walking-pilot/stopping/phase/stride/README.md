# Shortening the last step during weight transfer

The new rule reduced the largest measured change in stopping distance between adjacent cues and preserved every successful stop.
It also introduced a sharp change in settling time.
Keep it as a research candidate pending denser testing near transfer.

| Measurement | Immediate | Load gate | Shortened step |
|---|---:|---:|---:|
| Passed | 27/28 | 28/28 | 28/28 |
| Largest adjacent change at 0.45 m/s in mm | 312.125 | 321.474 | 6.811 |
| Largest adjacent change at 0.30 m/s in mm | 214.276 | 214.476 | 4.545 |
| Maximum torque response delay in ms | 0 | 674 | 0 |
| Maximum time to sustained balance in s | 1.880 | 1.916 | 1.984 |
| Maximum forward travel in mm | 439.244 | 465.649 | 440.559 |
| Peak delivered motor torque in Nm | 129.13 | 129.13 | 129.13 |
| Clipped ticks | 18 | 0 | 0 |

Only immediate stopping failed, at tick 1879 at 0.45 m/s.
Clipping began at the left ankle pitch motor.
The shortened step traveled 313.440 mm farther in that case, its largest increase over immediate stopping.

## Where the distance went

Forward travel is net pelvis displacement from the cue through the 2.5 s observation.
At 0.45 m/s the load gate closed between ticks 1860 and 1861.
The shortened step increased travel before this boundary and reduced travel after it.

| Cue tick | Immediate mm | Load gate mm | Shortened step mm | Change from load gate in mm |
|---|---:|---:|---:|---:|
| 1859 | 145.579 | 145.579 | 391.697 | +246.118 |
| 1860 | 144.175 | 144.175 | 398.508 | +254.333 |
| 1861 | 142.775 | 465.649 | 404.923 | -60.726 |
| 1862 | 141.374 | 464.236 | 410.903 | -53.333 |

Across ticks 1860 and 1861 at 0.45 m/s the new rule changed travel by 6.415 mm.
Across the end of the step at ticks 1879 and 1880 the change was 1.315 mm in magnitude.
At 0.30 m/s the differences from the load gate at ticks 1860 and 1861 were +169.721 and -40.476 mm.
For both speeds the largest measured adjacent change with the new rule was between ticks 1859 and 1860.

## Why settling still jumps

Through the first tick of weight transfer the controller follows immediate stopping.
It matches all recorded immediate metrics for the earlier cues and for the first tick of the next step.
During the remaining transfer it replans on the cue, multiplying a full forward increment by the [pilot's](../../../pilot.py) smooth quintic function of elapsed transfer fraction.
The other foot closes at the same location.
The [implementation](stride.py) recomputes the forward balance reference from both ankle trajectories and planned load shares, then recomputes the center of mass trajectory and derivatives.
The physical solver still determines actual ground forces from the unchanged model and motor limits.

Even a tiny forward increment adds a full closing swing with normal lift.
Between ticks 1820 and 1821, the shortened step's settling delay rose from 1.278 to 1.984 s at 0.45 m/s and from 1.270 to 1.984 s at 0.30 m/s.
That leaves only 16 ms before failure at either speed.
The largest extra settling delay versus waiting was 720 ms at 0.30 m/s, tick 1860.

## Frozen test

The question was whether shortening the next step could reduce the largest observed change in stopping distance between adjacent cue ticks while retaining every successful load-gated stop.
The [earlier scan](../README.md) supplies the known transfer boundary and previously measured comparisons.
The [same evaluator](../../stop.py) applies its original success checks, including zero clipped commands, a torque response within 750 ms and sustained balance within 2 s.
It compares integration states through the cue before action and earlier motor commands against continued walking.

At each of 0.45 and 0.30 m/s with the left foot leading, the test uses two earlier cues, the start and end of transfer, and samples around the original gate.
There are 14 cues per speed, including six adjacent pairs within ticks 1819 to 1821, 1859 to 1862 and 1879 to 1880.
Adjacent differences refer to cues one 2 ms tick apart at the same speed.
The measurements cover selected cues on flat ground and leave gaps between samples.
No parameter was chosen using these new outcomes.

## Replay

The [results](results.json) mark the 12 baseline pairs reused from the frozen scan.
Each run used 62 resets for two continued walks, 16 new baseline pairs and 28 shortened stops.
Both continued references matched the archive and all 109,560 fresh state comparisons and pre-cue motor checks passed.
Two single-CPU Cloud runs produced byte-identical JSON in 79.407 and 79.175 seconds.

Run from the repository root in configured Cloud Bash with the earlier research files present and assertions enabled.
The checkout was f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989.
Choose an allowed CPU if CPU 0 is unavailable.

```bash
source cloud/env.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
d=research/human-motion/walking-pilot/stopping/phase/stride
set -o pipefail
taskset -c 0 research/.venv/bin/python -B "$d/stride.py" | cmp - "$d/results.json"
```
