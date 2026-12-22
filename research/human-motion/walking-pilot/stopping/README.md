# Unannounced stops

The original walking pilot stops at 5.8 s, at a known gait phase.
This experiment delivers a one-tick signal at different times during forward walking.
The controller gets the signal only when it arrives.
The walking controller, model, ground and actuator limits are unchanged.

## Replay

Run from the repository root in the configured Cloud environment.
The recorded runs used Python 3.12.14, MuJoCo 3.3.7 and NumPy 2.3.5 on one CPU.

```bash
source cloud/env.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
study=research/human-motion/walking-pilot/stopping
out=$(mktemp)
research/.venv/bin/python -B "$study/stop.py" > "$out" && cmp "$out" "$study/results.json"
rm "$out"
```

Keep Python assertions enabled.
The script checks the hashes of the original pilot, seven-trial metrics and player model.
It creates a private copy of the original walker function's globals for each trial so each can choose when to stop without editing the pilot.
It compares every integration state up to and including the cue before action, plus all earlier torques, with a matched continued walk.
The 0.45 m/s scheduled cases also check selected metrics against the original pilot.
The result file contains the schema, units, continued controls, scheduled cases, development pairs and held-out pairs.

## Comparison

Both policies keep the current forward step and bring the other foot alongside it.
The immediate policy changes the plan when signalled.
The waiting policy remembers the command and checks the last completed physics step for at least 100 N on the arriving foot within the first 80 ms of weight transfer.
After that window it waits until the next transfer.
A first development attempt with a 20 ms window sometimes missed the load.
The final rule was frozen after three development cue times at 0.45 m/s with the left foot leading.

Five separate held-out instants were tested with each lead at 0.30 and 0.45 m/s.
The 54 runs include four continued walks, four scheduled stops, six development stops and 40 held-out stops.
A tick lasts 2 ms.
Success requires a torque change within 0.75 s, sustained balance by 2 s and at least 0.5 s of confirmation through the end of the 2.5 s observation.
Balance requires at least 100 N on each foot, pelvis speed at most 0.05 m/s, pelvis height at least 0.85 m and chest tilt at most 8 degrees.
A fall, clipping, other ground support, more than 20 ms unsupported, slip of 5 cm or more per foot or absolute lateral position of 10 cm or more also fails the trial.
Slip is the integral of force-weighted tangential contact speed from reset.
Landing rows include forward and closing landings, with signed distance ahead of the opposite sole and sustained load.

## Findings

The waiting policy passed 20 of 20 held-out cases and immediate replanning passed 18.
Neither policy fell.
At 0.45 m/s one late-transfer cue per lead caused four ticks of ankle pitch clipping with immediate replanning.
Waiting avoided those clips but cost another 0.322 m in those two cases.
Median time to sustained balance increased from 1.350 to 1.556 s.
Maximum post-command travel increased from 0.385 to 0.450 m.
The waiting policy changes torque up to 0.652 s after the cue.
A second Cloud process produced byte-identical results.

This is a deterministic flat-ground test on one body with ideal feedback and fixed cadence.
The mirrored trials are correlated.
The result covers these instants and does not establish emergency stopping or robustness to disturbances.
