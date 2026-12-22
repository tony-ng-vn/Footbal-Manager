# Can one trailing pulse save a previous fall?

Yes for one of six falls, only from the early anchor on pair 10 at .85 grip.
Neither successful pulse preserved baseline slip over the common interval.
No Session 3 action saved a fall at the original gate or 100 ms later.
These are hindsight results for a fixed grid on reused starts, with no evidence of a deployable selector.
No MJPC execution, objective, data or selection entered this study.

## Frozen scope

At f56db29 the pilot had no archived calibration traces, so we replayed unchanged Recovery on player.xml.
We ran CAL[3] first (-24.3 lateral and -9 forward Ns at 436 ms), then the six specified pairs from ../pairs.csv.
CAL[3] fell at 1164 ms on .85 (H) and 1408 ms on .30 (L).
Pairs 10 and 18 on .85 and 34 and 40 on .30 fell, while lateral pairs 30 and 32 on .30 stayed stable.
All times use the push as zero unless specified.
We copied MjData and deep-copied Recovery after step1 and control at E (start +150 ms), G (original pilot gate), and P (G +100 ms).
All 24 snapshots were available, with no missing gates or skips.
Each had 14 continuations including unchanged Recovery and the old fixed positive pulse (delay 0, bend .35, reach .18) independently applied at each anchor.
The other 12 use the supplied d27b1e5 envelopes and nested zero-based order of delay (0,.10 s), bend (.2,.5 rad) and magnitude (.08,.18,.28 rad).
Reach is positive for negative sagittal capture at the anchor and negative otherwise.
Only three trailing pitch commands change, with original gains and clipping.
We used no future labels to set times or signs and tested no further settings.

A rescue requires pelvis never below .65 m through 8 s and final 500 ms chest tilt <=8 degrees, pelvis height >=.85 m and root speed <=.20 m/s.
Within each row we report the first stable grid action, otherwise first moving survivor, otherwise latest first fall with ties by lowest index.
This ranking describes feasibility after observation and cannot be used online.

## Results and costs

Of 216 grid continuations on falls, 214 fell and two were stable (E 2/72, G 0/72, P 0/72 stable).
On survivors 71/72 grid continuations lost stability by falling (E 23/24, G and P 24/24 each).
Only pair 32 E action 6 retained stability, with negative reach.
All 24 old pulses fell, including six losses on the two survivors.
No moving survivors occurred.
These repeated branches are dependent and the controls at different anchors share prefixes.

Pair 10 E was at 218 ms with no lead load and 573 N on the trail.
Actions 6 and 7 both delayed 100 ms, bent .2 rad and reached +.08 and +.18 rad respectively.
Both first changed control at 320 ms, 80 ms before confirmed lead loading at 400 ms on baseline and both replayed rescues.
Their trail load diverged at 362 and 328 ms and ankle position at 378 and 374 ms.
Sustained low load began at 376 and 390 ms and reload at 748 and 656 ms.
Through the baseline fall at 1312 ms, baseline/6/7 slip was 26.87/132.61/105.58 mm, unsupported time 6/28/156 ms, RMS torque 25.83/36.45/38.90 Nm and peak trail load 1500/3569/5255 N.
Full 8 s costs for 6 and 7 appear separately in rows.csv.
On pair 30 G the trail already carried zero load and the old pulse changed control in 2 ms, diverged in ankle position in 36 ms and never achieved sustained reload before falling at 730 ms.
The grid does not distinguish a timing effect from interacting posture, load, sign and amplitude effects.
The large instantaneous loads warrant caution even for stable finishes.

## Reading rows.csv

Start, tick and down are baseline Recovery start, anchor and pilot lead load confirmation in ms.
Down requires 20 ms below 20 N then 4 ms above 100 N and >=30 mm outward ankle travel using previous solved loads.
Cp is signed sagittal projected COM relative to mean ankles along mean foot forward in mm and lead/trail are prior loads in N.
Base gives F/S/M and first fall or horizon in ms.
Stable and fall are hex masks with bit k for action k and best is the ranked grid index.
Old and chosen encode state/end:times:matched baseline:matched action with an extra full action cost for rescues.
OtherRescues lists any additional rescue by index in the same format.
Times are ms from anchor to first changed control, absolute trail load difference >=50 N for 6 ms, horizontal ankle difference >=10 mm for 10 ms, trail load <20 N for 20 ms and subsequent >100 N for 50 ms.
Differences use shared exposure and support events start at or after first control change on the action's own run, so low load can predate intervention.
Times mark interval starts and a dash means absent.

Costs are slip mm/unsupported ms/RMS motor Nm/peak trail N from push to earlier fall or 8 s excluding the crossing tick.
Before Recovery starts the peak field uses the left sole by pilot convention.
At 500 Hz we integrate instantaneous normal-force-weighted tangential speed across both soles using step2 mj_contactForce and matching elliptic efc_vel rows, zero when unloaded.
Unsupported means combined force below 20 N.
Peak loads are unsmoothed and the idealized single body and surfaces limit inference.

## Checks and reproduction

Eight uninterrupted references and 336 branches ran with two workers in about 27 s on MuJoCo 3.3.7.
All 24 no-action restores matched every post-step qpos/qvel/ctrl hash and diagnostic trace exactly.
All six saved test references matched endpoint and status, and G old also matched pulse time, endpoint, status and matched slip, unsupported time and RMS to saved precision.
Calibration had only aggregate prior scores.
Actual motor bounds and effective sole friction were checked.
Two additional uninterrupted rescue checks confirmed stability and matched and full costs to displayed precision and measured down independently.
Run from the repository root after placing the files beside the original pilot as its feasibility subdirectory.

```bash
source cloud/env.sh
./research/setup.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
d=research/human-motion/trailing-pilot/feasibility
research/.venv/bin/python -B "$d/study.py"
research/.venv/bin/python -B "$d/replay.py"
```
