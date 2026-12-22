# trailing-pilot | f56db29 | Cloud body study

The pulse failed the frozen test by adding four falls and 57.16 mm of mean slip without a rescue.
Keep original Recovery for this comparison.
All 28 baseline falls had backward chest lean at first crossing.
The pulse delayed 24 of them, including pair 40 from 832 to 3890 ms, but none survived.
No first falls occurred after 5 s and all survivors were stable at both horizons.

## Held-out pairs

A is Recovery and B adds one pulse.
Gates on stable A are in parentheses and reload counts sustained trailing support events.
Falls and stable counts apply at both horizons.
There were zero rescues and zero stability gains in every cell.
All four new falls and stability losses were lateral at .30 grip.

Group | Grip | N | Gates (stable A) | Reload | Falls A/B | Stable A/B | Mean slip mm A/B
---|---|---:|---:|---:|---:|---:|---
Quiet Q | .85 | 2 | 0 (0) | 0 | 0/0 | 2/2 | .05/.05
Q | .30 | 2 | 0 (0) | 0 | 0/0 | 2/2 | .05/.05
Mild M | .85 | 4 | 0 (0) | 0 | 0/0 | 4/4 | 7.64/7.64
M | .30 | 4 | 0 (0) | 0 | 0/0 | 4/4 | 12.27/12.27
Lateral L | .85 | 4 | 4 (4) | 4 | 0/0 | 4/4 | 68.58/112.62
L | .30 | 4 | 4 (4) | 0 | 0/4 | 4/0 | 256.05/514.71
Boundary B | .85 | 6 | 6 (0) | 6 | 6/6 | 0/0 | 26.87/93.11
B | .30 | 6 | 6 (0) | 6 | 6/6 | 0/0 | 267.23/463.42
Diagonal D | .85 | 8 | 6 (0) | 4 | 8/8 | 0/0 | 24.41/49.34
D | .30 | 8 | 8 (0) | 6 | 8/8 | 0/0 | 315.34/285.22
All | both | 48 | 34 (8) | 26 | 28/32 | 20/16 | 122.10/179.27

Both survivors (16 pairs) averaged 22.13/33.14 mm, both falls (28) averaged 160.09/214.84 mm and rescue slip is undefined (0).
Mean unsupported time rose from 52.7 to 143.8 ms and mean RMS torque from 23.75 to 33.97 Nm.
Both arms reached motor limits without exceeding them.
Even the four high-grip lateral survivors slid more on average.
All four losses had low trailing load at pulse onset and no sustained reload before falling.
Low load at onset also occurred in two high-grip survivors, so it alone does not explain failure.

## Frozen comparison and fields

Use player.xml through transfer/footing.surface and mirror the chest impulse at the opposite upper arm when y changes sign.
Impulse is (-back,y,0) Ns after ms milliseconds of standing, with positive y from the right shoulder.
CAL and TEST reserve deterministic cases under trailing-pilot without random seeds.
The two quiet onsets per grip are distinct.
Recovery runs unchanged after step1 on every tick.
After its start require lead force below 20 N for 20 ms, then above 100 N for 4 ms with outward ankle travel at least 30 mm from start.
For up to 160 ms from that confirmation require lead force above 100 N and sagittal capture below cut in metres.
Use previous solved load and current projected COM relative to mean ankles along mean foot forward.
Only the three trailing pitch controls receive clipped proportional offsets with cubic envelopes ending at 780 ms.
The supplied d27b1e5 formula informed the design only, with no MJPC execution, data or pooled inference.

Rank 12 settings on 16 starts by most 8 s rescues minus losses, least mean slip change, fewest stable baseline gates then grid index.
Every setting lost one or two cases with zero saves.
The first row of freeze.csv selected id 7 (-70 mm, zero delay, .35 rad bend and .18 rad reach) before test.
Pass requires positive net saves at 8 s, quiet stable without triggers and nonpositive mean paired slip change.
No retuning followed calibration.

In pairs.csv A and B encode 5 then 8 s as F for first pelvis height below .65 m by then, S for stable and M for other survivors.
Stability requires final 500 ms chest tilt <=8 degrees, pelvis height >=.85 m and root speed <=.20 m/s throughout.
End times in ms stop at first fall or 8000 and fallX is chest local up along world x at crossing.
Slip, air and rms use identical ticks from push until the earlier end, excluding the crossing.
At 500 Hz integrate summed normal-force times tangential speed divided by summed normal force across both soles, zero when unloaded, in mm.
Match step2 mj_contactForce to each elliptic contact's two tangential efc_vel rows.
Air counts ms below 20 N combined and rms uses all unit-gear actuator forces over matched ticks.
Peak is maximum absolute actual torque as a fraction of its limit over the individual run including standing.

Start, down, gate and pulse are ms from push for Recovery start, confirmed lead loading, gate and first changed control.
Capture is signed mm at gate and blanks mean absent.
Median gate latency from start was 294 ms (180-416), from down 0 ms (0-126), and control changed 2 ms later.
Motion, unload and reload are ms from first changed control to the start of each sustained event.
Motion measures trailing ankle horizontal separation from the paired baseline >=10 mm for 10 ms within matched exposure, a diagnostic only.
All 34 pulses showed motion after 34-40 ms (median 38).
All reached <20 N for 20 ms (median onset 36 ms including six already low).
Of those, 26 subsequently exceeded 100 N for 50 ms (median onset 314 ms, range 280-622) before their own end.
Reload can occur during the pulse and does not establish a new stable stance.

## Reproduction from repository root

```bash
source cloud/env.sh
./research/setup.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
research/.venv/bin/python -B research/human-motion/trailing-pilot/pilot.py cal
research/.venv/bin/python -B research/human-motion/trailing-pilot/pilot.py test
```

MuJoCo 3.3.7 with two workers took about 50 s for 208 calibration runs (16 shared baselines and 192 variants) and 29 s for 96 test runs plus eight repeat runs.
Repeats of pairs 0, 18, 24 and 42 matched rows and state/control hashes exactly.
All 14 untriggered test pairs matched traces and diagnostics.
One idealized body, mirrored dependent starts, few magnitudes and severe diagonals limit generalization.
The gate confirms force and displacement, not sole clearance, and matched slip omits later exposure after the other arm falls.
A future independent study could test whether the trailing foot still bears load before commanding flexion.

## Incremental compute latency

One Cloud worker (AMD EPYC 9V74, Python 3.12.14) replayed CAL[2] at .85 grip eight times with setting 7 only.
Pooled Pulse.add median/p95 in us (ticks) was 1.412/42.042 (1096) from Recovery start through gate, 11.317/16.353 (3112) during the active pulse and 1.021/1.773 (29896) while idle before start or after release.
The gate subset evaluating sagittal capture took 38.632/91.927 us (200).
Separate post-step2 sole load reads including contact traversal took 115.251/201.477 us (34104).
These perf_counter_ns wall times exclude Recovery, solver and scoring but include timer overhead and Cloud scheduling noise on one repeated trajectory.
The SHA-256 hashes of pilot.py, freeze.csv and pairs.csv remained unchanged.
After the setup and thread exports above run research/.venv/bin/python -B research/human-motion/trailing-pilot/timing.py from the repository root.
