# Keep Recovery

Offline support role, work f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989.
Mac owner supplied coordination 38e33b92d94c68ce96c3c90715a6892daf056bcf.
No remote checks or publication. Read AGENTS, football-research, roadmap,
handoff, experiment history and body/transfer. Prior grip work used .30 and
geometric contact. Browser 11/24 and reach 0/24 are supplied comparisons
against other controllers. This pilot compares only Recovery and Balance.

## Decision

Reject. D0-25 browser pushes 19/24 to 21/24 (+D21 forward and D24
backward, both .40). D36-45 protected 8/10 unchanged, both 40.5 fell.
D26-35 additional matched pushes 6/8 unchanged. Validation V 8/12 to
8/12, no changes in binary outcomes. Fresh H 15/24 to 15/24. H16 rescued
at .40, H9 lost at .85 (fell 2158 ms), both backward with negative y.
Fresh backward 1/8 each, forward 6/8 each, lateral 8/8 each. Nine falls
each, including an increase from four to five at .85. All quiet stable.
No lateral losses. Mean shared costs passed in each panel and grip,
although some individual costs rose. Neither holdout passed the gain gate.
Every inspected case is now development evidence.

## Timing and interpretation

D22-35 match onset, with |y| 32.3 for pushes. At 0 ms the backward impulse
changes chest rate from about -0.26 to -133 deg/s and Hy from -0.039
to -3.83. The projection is -24 mm, inside [-80,190]. Lateral rate
is -0.26 and forward +133 with projections +10 and +44. Initial rotation
alone tracks the imposed impulse. More revealing is how backward momentum
persists as COM speed recovers. Over the first 100 ms earlyV averages
-146 to -139 mm/s backward versus +8 to +10 lateral and +155 to +161
forward, quiet -3. D23 at 100 ms has vx +15, Hy -9.75 and ankle
correction only -1.9 Nm. The right heel carries 469 N. By 200 ms chest
pitch is -9.8 deg and still rotating at -91 deg/s. The rate briefly
reverses earlier, so chest motion alone misses whole-body rotation.

By 350 ms all four backward runs have transferred onto the push-side
foot alone. Projected COM trails the rearmost loaded point by 30 to
255 mm and correction is at -25 Nm despite pitch motors below 120 Nm
in magnitude. D22 first crosses behind at 270 ms, COM itself at 404.
D23 crosses at 328 as support shifts forward. D22/23 accumulate just
27/15 mm slip by 350 versus 163/151 at low grip. Large slip is not
required. D30 survives despite 168 ms behind in [250,450) and saturated
correction at 350. D24 has zero rear deficit samples in [450,700)
yet falls at 2186 ms. D35 fails forward with positive pitch at 350.

Inference: ankle feedback based on translation and ankle midpoint can
ease too early while body rotation persists, then run out of correction
as load transfers. Swing reach alone need not deliver usable rear load.
Balance modestly reduces earlyV magnitude in all four, yet only D24
recovers. At 600 ms D24 vx changes from -94 to -42 mm/s. Contact
timing also changes. No isolation of cause, proof of irreversibility,
or single universal failure threshold. No fixed-stance or reach rerun.

## Reading measurements.txt

D development, V validation, H fresh. Q quiet, L lateral, B backward,
F forward in group codes. B/b baseline, C/c candidate in columns.
S stable, F followed by first fall ms, M moving. X/Y world N s, +x forward,
+y left, grip in percent. Group rows give counts in header order then
all-case means. Shared rows restrict to jointly stable pushes.
Costs are summed loaded slip mm, unsupported ms and RMS Nm. From onset
through 5 s sample pose at both endpoints, fall below .65 m, final
.5 s tilt <=8 deg, pelvis >=.85 m and speed <=.2 m/s throughout.
RMS uses all 67500 motor samples including after falls. Before first
fall use same-step solved elliptic normal force and efc tangent velocity,
weight speed by positive normal force within each sole with >=20 N,
sum soles and integrate. Unsupported means neither reaches 20 N.

Trace time relative to onset. Chest up axis angle toward +x from +z
and derivative in deg and deg/s. Hxyz whole pelvis subtree angular
momentum about COM in world kg m^2/s. vx mm/s, COM x and projection
x+vx sqrt(z/g) in mm. lo/hi span positive-force ground points of loaded
soles, nan if absent. L/R N. Cumulative slip includes current interval.
corr is left pitch command minus raw PD, reflects motor clipping too
when left hits +/-120 (D25b 200). Final two columns pitch commands Nm.
earlyV uses mean vx+Hy/(75*0.99) with fixed nominal height in [0,100)
for description. Candidate uses actual height. rear250/rear450 count ms
xp below lo in [250,450) and [450,700), excluding unsupported samples.
These 1D spans ignore lateral feasibility, pressure distribution and
future steps. Ideal sensors, deterministic contacts, one body and two
fresh push blocks limit generalization. Shorter falls truncate costs.

## Reproduce from checkout root in Bash

Cloud MuJoCo 3.3.7, NumPy 2.3.5. Use a new ignored directory.
The run takes 176 trials. D baseline ran first, then candidate frozen
before D candidate and both holdouts. run.py wraps those batch calls.
All 86 paired pre-impulse qpos/qvel hashes matched and D22/D25 repeated
exactly for both policies. No renderer. Verify four source prefixes
d0c282edae60 66fc22b2d97f 22fe358e06a5 f52a85d64b03 in order.

```bash
source cloud/env.sh
sha256sum research/body/{player.xml,body.py,recovery.py,evaluate.py}
export OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1 OMP_NUM_THREADS=1 BLIS_NUM_THREADS=1 NUMEXPR_NUM_THREADS=1
P=research/human-motion/support-pilot
A=artifacts/support-replay
py=research/.venv/bin/python
nice -n 15 taskset -c 0 "$py" -B "$P/run.py" "$A"
nice -n 15 taskset -c 0 "$py" -B "$P/report.py" "$A" | diff "$P/measurements.txt" -
```
