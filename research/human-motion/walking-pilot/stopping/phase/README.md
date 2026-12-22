# Stop timing across one walking step

The load-gated stop passed all 30 new cues.
Immediate replanning passed 29.
Both passed all 24 evenly spaced cues at 0.45 m/s and all three slower probes.
Only one of the three extra 0.45 m/s probes separated them on success.

At tick 1879, immediate replanning clipped commands for 18 ticks beginning at the left ankle pitch motor.
It still settled and met every other criterion.
Waiting avoided clipping at a cost of 314 mm more travel.
That was one rescue and zero lost successes.

## Cost of missing the transfer window

At tick 1860 the arriving foot already carried enough load, so both policies responded immediately.
A command just 2 ms later missed the 80 ms window and waited for the next transfer.
Both policies passed at both instants.

| Speed in m/s | Cue tick | Gated torque delay in ms | Immediate travel in mm | Gated travel in mm | Extra travel in mm |
|---|---:|---:|---:|---:|---:|
| 0.45 | 1860 | 0 | 144.175 | 144.175 | 0 |
| 0.45 | 1861 | 674 | 142.775 | 465.649 | 322.874 |
| 0.30 | 1860 | 0 | 97.247 | 97.247 | 0 |
| 0.30 | 1861 | 674 | 96.316 | 311.723 | 215.407 |

The longest time to sustained balance was 1.916 s with waiting at tick 1861 and 1.878 s with immediate replanning at tick 1521.
The largest paired increase was 722 ms at tick 1866.
All three occurred at 0.45 m/s.
Neither policy lost ground support or relied on another body part for support.
Maximum slip per foot was 6.37 mm with waiting and 7.79 mm with immediate replanning.

The grid found no failure of the load gate.
It can miss failures between sampled ticks and covers only one step with one lead on flat ground.
The large change in stopping distance at the window boundary matters wherever there is little space to stop.

## Frozen comparison

The [original experiment](../README.md) recorded 20 successful load-gated stops in 20 held-out trials.
This follow-up changes only when the command arrives and compares both policies at every new cue.
The [existing evaluator](../stop.py) checks each integration state through the cue before action and all earlier motor commands against a continued walk at that speed.

The main grid covers one 720 ms left-leading step at 0.45 m/s.
It starts 2 ms into step index 2 and samples every 30 ms for 24 cues, at ticks 1521 + 15*i for i from 0 through 23.
Three separate probes at ticks 1860, 1861 and 1879 check the last eligible transfer tick, the first tick after that window and the last tick before the next step.
At 0.30 m/s, ticks 1821, 1860 and 1861 check early transfer and the same window boundary.
None of these phase offsets occurred among the original development or held-out cues.

Any failure of the frozen criteria counts against the corresponding policy.
Each stop must change motor torque within 750 ms and sustain balance by 2 s through a 2.5 s observation.
The original fall, support, slip, lateral displacement and clipping limits still apply.
Travel is net forward pelvis displacement from the cue to the end of the observation.
A rescue means only waiting passed and a lost success means only immediate replanning passed.

## Replay

The [scan](scan.py) checks the frozen script and earlier results by hash.
Both continued walks matched their archived measurements.
The 60 stops completed 103,632 integration-state comparisons and matched all 103,572 earlier motor command vectors per suite.
The [measurements](scan.json) give the units, failure codes and one row per pair.
The evaluator applies its limits before rounding.

Run from the repository root in configured Cloud Bash with assertions enabled.
Use an allowed CPU if CPU 0 is unavailable.

```bash
source cloud/env.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
d=research/human-motion/walking-pilot/stopping/phase
set -o pipefail
taskset -c 0 research/.venv/bin/python -B "$d/scan.py" | cmp - "$d/scan.json"
```

The Cloud runs used checkout f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989 with the archived walking files, Python 3.12.14, MuJoCo 3.3.7 and NumPy 2.3.5.
Two independent single-CPU runs of 62 resets each produced byte-identical JSON in 76.916 and 76.815 seconds.
