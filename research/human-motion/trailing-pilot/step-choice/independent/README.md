# Independent test of the first request

The selector passed the frozen single-push rule against Recovery, but lost 12 stable outcomes when pushes reversed.
Do not use permanent veto as a general recovery policy.
Standing alone was stronger on this deliberately boundary-heavy grid.
This is an offline stress test, not a representative match distribution.

The [follow-up](rearm/README.md) tested one further decision after stable support.
The [snapshot comparison](rearm/snapshot/README.md) isolates which failures a fresh Recovery request could reverse.

## Single pushes

The [plan](plan.txt) fixed 20 new vectors, two signs, two bodies and three grips before any simulation.
No nonquiet vector matched the trailing, first-step or original selector grids.
Here S stands, R runs unmodified Recovery, and C tests the original selector separately.
O is the original model and X uses the exact [changed leg geometry](../../../proportions-pilot/README.md) with the same priority floor as O.
Counts are signed starts, not independent samples.
All 144 nonquiet mirror pairs, including the doubles below, agreed at saved precision.
Every survivor was stable at both 5 and 8 seconds and every fall occurred by 5 seconds.
All six quiet starts were stable without requests.

Body/grip | Starts | Stable S/R/C | C gains/losses vs R | Both S/R fell | Both R/C fell | Stable S missed by C
---|---:|---:|---:|---:|---:|---:
O .85 | 40 | 26/10/20 | 10/0 | 10 | 20 | 10
O .55 | 40 | 26/12/18 | 6/0 | 12 | 22 | 10
O .30 | 40 | 30/14/20 | 6/0 | 8 | 20 | 12
X .85 | 40 | 24/8/16 | 8/0 | 14 | 24 | 10
X .55 | 40 | 24/8/14 | 6/0 | 16 | 26 | 10
X .30 | 40 | 24/12/18 | 6/0 | 12 | 22 | 10
All | 240 | 154/64/106 | 42/0 | 72 | 134 | 62

C had 24 nonrequests, 132 kept requests and 84 vetoes.
C preserved all 14 R-only saves and rescued 42 falls across just five vectors (B5, B7, B8, D2 and D4).
On lateral pushes S/R/C saved 24/38/38 of 48.
On boundary pushes they saved 96/4/36 of 96, on backward diagonals 20/10/20 of 72 and on forward diagonals 14/12/12 of 24.
B1-B4 and B6 account for 60 missed saves, with another two at O .30 F2.
At O .55 the 26.91 and 27.09 N s lateral pushes B5 and B6 shared the same 5.13 N s backward component and onset.
The lateral maxima were .358972 and .361200 m/s.
C vetoed at 4 ms and survived B5, but kept the request at 2 ms and fell at 1176 ms on B6.
Standing survived both.
This is a sensitivity finding, with no threshold adjustment.

## Second push at 1800 ms

Each sequence reused D2 or B8 with a same-direction or reverse lateral push.
All 48 starts vetoed before the second push, with features and timing matching their single controls.
C then followed S for the entire trial.
The table separates the starts where all arms survived long enough to receive the push from those where R fell early.

Group | Starts | Stable S/R/C | C gains/losses vs R | Both R/C fell
---|---:|---:|---:|---:
Delivered T1 same | 8 | 8/8/8 | 0/0 | 0
Delivered T2 reverse | 8 | 0/8/0 | 0/8 | 0
Delivered T3 same | 8 | 8/4/8 | 4/0 | 0
Delivered T4 reverse | 8 | 0/4/0 | 0/4 | 4
All delivered | 32 | 16/24/16 | 4/12 | 4
R fell early (.85) | 16 | 8/0/8 | 8/0 | 8
All scheduled | 48 | 24/24/24 | 12/12 | 12

R received 32 follow-ups and S and C received all 48.
Eight apparent gains occurred after R had already fallen.
Even the four delivered gains were on X B8 where R also fell without a second push.
All 12 losses were new falls on two reverse sequences at .55 and .30 (T2 both bodies and T4 on O).
Both R and C had survived those single controls.
For example O .55 T2 vetoed at 50 ms with .313657 and -.054659 m/s.
Reversing with 28.13 N s made C fall at 3000 ms while R survived.
This comparison changes the first decision as well as the posture at the next push.
It cannot isolate how much a later decision could help.

## Costs

Values are means of per-start [measurements](results.txt) in the order R/C.
Full costs end at the arm's own fall or 8 s.
Matched costs stop both at the earlier fall or 8 s.
Each interval begins before the crossing and uses that step's solved forces.
An early fall reduces exposure.
The low-load measure counts time below 20 N combined sole force.
Each policy reached a motor limit somewhere, without exceeding it.

Group | Exposure | Slip mm | Low load ms | Mean load N | RMS Nm
---|---|---:|---:|---:|---:
Singles | Full | 132.03/99.77 | 45.72/31.48 | 667.96/689.42 | 22.43/18.52
Singles | Matched | 132.03/92.34 | 45.72/30.43 | 667.96/696.64 | 22.43/19.67
Delivered doubles | Full | 154.94/34.77 | 71.75/3.25 | 720.49/715.01 | 14.78/14.52
Delivered doubles | Matched | 150.64/27.66 | 71.75/2.63 | 720.49/719.66 | 17.04/14.63
All doubles | Full | 114.20/29.22 | 50.67/2.17 | 700.87/715.22 | 17.89/14.52
All doubles | Matched | 111.33/20.57 | 50.67/1.75 | 700.87/725.03 | 19.40/14.84

No signed single had higher slip or low-load time under C, but four had higher RMS torque.
Lower mean slip on doubles coincided with more falls in the delivered subset.

## Verification and replay

One Codex Cloud batch ran on f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989, Python 3.12.14, MuJoCo 3.3.7 and NumPy 2.3.5.
Cloud reported 326.192 wall seconds and 651.085 CPU seconds on two workers, 294 triples and six exact repeat triples, 900 arm runs.
Cloud received the exact local Choice and push definitions with their imports because they were absent on main.
The [runner](run.py) checks their source hashes, the body sources, the changed XML, limits, friction, clocks, finite values and warnings.
It checks first-request timing against the capture point and recomputes the gate from the independent R history.
It compares cumulative state and command hashes through the first decision and checks C against the chosen reference through termination, including unrounded costs.
Only validated results are printed.
After a CLI disconnect the same session supplied the completed output without a rerun.
The Mac verified all six 25-line blocks and the full output hash, then recomputed counts and costs with [report.py](report.py).
The Mac did not run physics.
Coordination was checked at 38e33b92d94c68ce96c3c90715a6892daf056bcf with no outstanding order for this audit.

The first column combines body, grip percent and plan ID.
A missing sign on a push represents two identical rounded records.
Route is no request (-), kept (R) or veto (V).
Only requests include time in ms, max absolute lateral and minimum forward velocity in millionths of m/s.
The next fields are S/R/C status pairs at 5 and 8 s, three end times in ms, three follow-up delivery bits and S/R peak torque fractions scaled by 10000.
Each cost group contains slip in micrometres, ms below 20 N, mean load in tenths of N and RMS torque in hundredths of Nm.
The first two groups are full S and R.
Full C equals S on veto and R otherwise.
Vetoes append matched R and C, with other rows identical to full R for both.

Use Bash at the root of the prepared Cloud checkout with the local pilot files present.

```bash
source cloud/env.sh
./research/setup.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1 MKL_NUM_THREADS=1
d=research/human-motion/trailing-pilot/step-choice/independent
timeout 1800 research/.venv/bin/python -B "$d/run.py" | cmp - "$d/results.txt"
(cd "$d" && sha256sum -c SHA256SUMS && python3 -B report.py)
```
