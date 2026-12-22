# Does reopening the decision after a veto help?

Reject this change.
One new decision after measured stable support recovered neither earlier failure pair and added no stable starts.
Full slip nearly doubled on the 64 fresh double pushes.
There were no false second requests, no lost C successes and no new falls versus C at either horizon.

The subsequent [snapshot comparison](snapshot/README.md) tested the same failures with hindsight of the push time.

## Frozen intervention

R runs original Recovery, C permanently stands after a veto and A may reconsider once.
The [plan](plan.txt) required more stable delivered reverse starts versus C, preservation of C successes, no new falls, unchanged single and quiet trajectories and no false requests.
After the first veto, A requires 250 consecutive 2 ms intervals with both soles individually carrying at least 20 N, pelvis at least .85 m, chest tilt at most 8 degrees and root speed at most .20 m/s.
The check uses pose and velocity at the interval start and force solved over that interval.
Reopening takes effect at the next control tick.
[Reconsider](probe.py) carries the measured velocity history into a new copy of Choice.
No disturbance, delay, sign, surface or outcome labels reach the policy.
A never reopens after a commanded step or a second veto.
This test does not cover recovery after a completed step.

## Results

Each cell gives stable R/C/A at 8 seconds.
Fresh doubles used two first pushes, two relative directions and two delays on O .55, X .55, O .85 and X .30.
These are eight distinct sequences, with two mirrored signs in every setting.
Every mirror agreed at recorded precision.
The previously observed O .55 regressions are separate.

Group | Signed starts | All scheduled | Received by all three | Stable among those
---|---:|---:|---:|---:
280 ms same | 16 | 4/0/0 | 16 | 4/0/0
280 ms reverse | 16 | 12/16/16 | 16 | 12/16/16
2400 ms same | 16 | 10/0/0 | 10 | 10/0/0
2400 ms reverse | 16 | 10/16/16 | 10 | 10/10/10
Fresh doubles | 64 | 36/32/32 | 52 | 36/26/26
Earlier 1800 ms reverse | 4 | 4/0/0 | 4 | 4/0/0

At 5 s, six late reverse starts were still moving under C and A.
Fresh totals then were 36/26/26 and delivered totals 36/20/20.
R fell before the 2400 ms push on 12 starts, six in each direction.
All C and A starts received both pushes.
Among the 52 fully delivered pairs A gained four and lost 14 against R at 8 s.
On all 64 A gained ten and lost 14 against R, with six gains after R had already fallen.
There were no gains or losses against C.
All four quiet controls stayed stable without requests.
Of 24 singles R/C/A saved 16/22/22 and the two failures shared by all arms were the mirrored X .55 lateral starts.
The comparisons confirm A and C had identical single and quiet trajectories.

## When the gate reopened

- All 64 fresh doubles vetoed at the first request, matching the corresponding single controls.
- On the 280 ms starts no decision reopened before the second push.
  The 16 reverse starts reopened later at 2272-3532 ms without a second request.
  The 16 same-direction starts fell without reopening.
- On all 32 late starts the decision reopened at 1860-2006 ms, matching the corresponding singles.
  All 16 same-direction second requests were kept at 2400 ms.
  Both C and A fell on all 16, with A falling earlier on ten and later on six.
  A had greater full slip on all 16.
  The 16 reverse requests came 0-86 ms after the push and were vetoed again.
  C already survived every one, leaving zero possible stable gains on the 26 fully delivered fresh reverse starts.
- On the four original reverse regression starts neither case reopened before falling.
  The R and C first request, delivery, fall times, outcomes and rounded full costs matched the original T2 and T4 rows on O .55.
  Both signs fell at 3000 ms for P and 3596 ms for Q2 under A and C.
- The 16 diagonal singles reopened without another request.
  Across all 96 triples there were 64 reopenings, 32 second requests and zero requests before a scheduled second push or on a quiet or single start.

## Costs and checks

Each pair is C/A with the [original definitions](../README.md#costs).

Group | Exposure | Slip mm | Below 20 N ms | Load N | RMS Nm
---|---|---:|---:|---:|---:
Fresh doubles | Full | 25.72/49.54 | 3.00/11.00 | 700.44/700.62 | 14.71/15.64
Fresh doubles | Matched | 23.61/46.87 | 2.31/10.13 | 703.23/702.33 | 14.71/15.66
All received | Full | 26.99/53.16 | 3.69/12.85 | 696.20/696.46 | 14.65/15.38
All received | Matched | 24.58/49.88 | 2.85/11.77 | 697.75/698.55 | 14.65/15.42

The same CPU-only Cloud session used f56db29, Python 3.12.14, MuJoCo 3.3.7 and NumPy 2.3.5.
Cloud reported 152.478 s wall and 303.316 s CPU for 96 triples plus four exact repeat triples, 300 arms.
Numerical and parity assertions passed, including the C/A history through step1 at the second request and the entire trial if no new step was kept.
Local verification covered two output block hashes, the combined [results](results.txt), the matched original controls and [recomputed counts](report.py), with no local simulation.
Use the parent setup and environment with this directory as d.

```bash
d=research/human-motion/trailing-pilot/step-choice/independent/rearm
timeout 900 research/.venv/bin/python -B "$d/probe.py" | cmp - "$d/results.txt"
(cd "$d" && sha256sum -c SHA256SUMS && python3 -B report.py)
```

The key gives body, grip percent and plan ID.
An unsigned nonquiet key represents two matching signs.
Next are first route, first request, reopening, second request and second route, with ms from onset or a dash for absence.
The remaining fields are R/C/A status pairs at 5 and 8 s, three end times, three delivery bits, three peak torque ratios times 10000, then full R and C costs.
Only a kept second request appends full A, matched C and matched A cost groups because the other trajectories equal C.
The four cost units are micrometres, ms, tenths of N and hundredths of Nm.
