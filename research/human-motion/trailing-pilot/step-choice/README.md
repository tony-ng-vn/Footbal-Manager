# Can a single decision to stay standing improve Recovery?

## Numerical validity

All 168 fresh runs and 12 repeats were valid at f56db29 with MuJoCo 3.3.7.
There were no MuJoCo warnings, time resets, nonfinite values detected, friction mismatches or actual motor torque violations.
Each arm reached 100 percent of a motor limit somewhere on the grid.
The clock and finite integration state and accelerations were checked after each half of the split step.
Both warning callbacks and data counters were monitored, and any invalid triples would be marked INVALID and listed separately in invalid.csv.
All three histories agreed through step1 at the first request, or throughout when no request occurred.
Every selector trace matched the chosen policy exactly by cumulative SHA-256 of integration states and controls, with equal diagnostic arrays.
Four repeated triples (zero-based rows 0, 8, 44 and 55) matched including final digests.
All 26 mirrored push pairs agreed on decisions, outcomes and costs at recorded precision.

## Decision

The frozen selector passed this pilot with 40/56 stable at 8 s versus 30/56 for Recovery.
Reject for any numerical invalidity, stable loss, new fall, quiet regression or nonpositive paired net stable gain against Recovery.
All ten gains were rescues, with zero losses or new falls in every group.
No moving survivors or first falls after 5 s occurred, so both horizons have the same counts.
The selector reached the observed 40/56 hindsight union of stable reference cases.
Neither reference survived the other 16 starts.
This is evidence for independent validation on new disturbances, with no change to gameplay.

## Frozen design

Development used only ../first-step/cases.csv S and R stability at 8 s.
Of 44 starts, S had 16 stable, R had 20 and their union had 24, with four S-only wins at the same backward diagonal and eight R-only lateral wins.
No development rows enter the fresh totals.
We tested one supplied rule once on 14 fresh conditions at each of two grips and two sides, with distinct quiet onsets.
S is unmodified body.control, R is original Recovery including draw-back and C is a separate closed-loop run of the selector.
C calls R after step1 and records world whole-body COM velocity refreshed by R via mj_subtreeVel.
At R's first request, C vetoes if max absolute lateral velocity <=.36 m/s and min forward velocity <=-.03 m/s over the last 30 samples including now at 500 Hz.
This is the interval (now - 60 ms, now] including any standing history in it.
A veto replaces the current command with S before step2 and keeps S for the rest of the trial.
Otherwise C keeps R, including when no request occurs.
The decision receives no disturbance, surface, future or outcome information.

## Fresh counts at both horizons

Routes are no request (-), request kept (R) and request vetoed (V).
The union counts starts stable under either S or R and both-fall counts starts where both fell.

Grip | Push | n | -/R/V | Stable S/R/C | Union | Both-fall | Gains
---|---|---:|---:|---:|---:|---:|---:
.85 | Quiet | 2 | 2/0/0 | 2/2/2 | 2 | 0 | 0
.85 | Lateral | 10 | 2/8/0 | 4/8/8 | 8 | 2 | 0
.85 | Backward | 14 | 2/4/8 | 8/2/8 | 8 | 6 | 6
.85 | Forward | 2 | 0/2/0 | 2/2/2 | 2 | 0 | 0
.30 | Quiet | 2 | 2/0/0 | 2/2/2 | 2 | 0 | 0
.30 | Lateral | 10 | 2/8/0 | 4/8/8 | 8 | 2 | 0
.30 | Backward | 14 | 2/4/8 | 8/4/8 | 8 | 6 | 4
.30 | Forward | 2 | 0/2/0 | 2/2/2 | 2 | 0 | 0
Both | All | 56 | 12/28/16 | 32/30/40 | 40 | 16 | 10

All 12 nontriggers stayed stable, including all four quiet starts.
Of 44 requests, 28 kept R (16 stable) and 16 chose S (12 stable).
All vetoes occurred 14-56 ms after backward diagonal pushes.
Cases 8 and 9 were rescued on both grips and case 7 only on .85, with both sides matching.
Both policies stayed stable for case 7 on .30.
The four case 10 vetoes delayed falls from 964 to 1804 ms on .85 and 1018 to 1656 ms on .30.
All eight R-only stable lateral cases were retained.

## Matched costs

Each pair below gives R/C means over the named starts.
Per-start costs use the same ticks from push until the earlier first fall or 8 s, excluding the crossing tick.

Grip | Push | Slip mm | Unsupported ms | RMS Nm
---|---|---:|---:|---:
Both | Quiet | .046/.046 | 0/0 | 3.10/3.10
.85 | Lateral | 64.04/64.04 | 37.2/37.2 | 13.61/13.61
.85 | Backward | 25.41/12.13 | 1.71/0 | 24.25/19.52
.85 | Forward | 76.51/76.51 | 2/2 | 12.95/12.95
.30 | Lateral | 240.65/240.65 | 116/116 | 16.95/16.95
.30 | Backward | 275.08/125.59 | 104.29/46.57 | 25.20/20.81
.30 | Forward | 322.10/322.10 | 46/46 | 18.67/18.67
.85 | All | 41.05/34.41 | 14.29/13.43 | 18.13/15.77
.30 | All | 246.50/171.75 | 96.86/68.00 | 20.21/18.01
.85 | Vetoes | 28.93/5.69 | 3/0 | 26.16/17.89
.30 | Vetoes | 273.53/11.93 | 101/0 | 24.11/16.43
Both | Vetoes | 151.23/8.81 | 52/0 | 25.13/17.16
Both | All | 143.77/103.08 | 55.57/40.71 | 19.17/16.89

Every veto reduced matched slip and RMS with no increase in unsupported time.
These costs omit any time after the other arm falls and cannot establish full recovery cost.
Results depend on one idealized body, mirrored starts, a narrow impulse grid, clean sensing and a single disturbance per trial.
The gains span just three distinct impulse vectors and do not establish generalization to repeated contacts.

## Reading cases.csv

Each row gives effective grip mu, condition index k, signed lateral y and backward magnitude back in Ns, and onset ms.
Positive y is a leftward impulse at the right shoulder and negative y mirrors it.
The push is (-back,y,0), with k 0 quiet, 1-5 lateral, 6-12 backward and 13 forward.
At is first request time in ms from push and maxY/minX are decision features in m/s, blank without a request.
S, R and C encode 5 then 8 s as F for pelvis ever below .65 m, S for stable or M for another survivor.
Stability requires chest tilt <=8 degrees, pelvis height >=.85 m and root speed <=.20 m/s throughout the last 500 ms.
End is first fall time or 8000 ms and peak is the largest absolute actual motor torque divided by its limit including standing.
Slip integrates the instantaneous mean tangential speed across sole contacts weighted by solved normal force, zero without load.
Each post-step2 mj_contactForce is matched to its two tangential elliptic efc_vel rows.
Air counts ms below 20 N combined sole load and rms uses all unit-gear motor torques.

## Reproduction

Run from the repository root with the original pilot helpers and two workers.

```bash
source cloud/env.sh
./research/setup.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
research/.venv/bin/python -B research/human-motion/trailing-pilot/step-choice/choice.py
```
