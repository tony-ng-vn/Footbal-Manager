# Does the first lateral step induce backward motion?

Yes on this body, and removing the explicit draw-back made stability worse.
Reject the ablation and retain unmodified Recovery.

## Frozen comparison

At f56db29 S is body.control, R is Recovery and N changes only the back coefficient from .10 to zero in a hash-guarded in-memory copy before clipping.
At 500 Hz on player.xml, mu is grip, ms is onset and k indexes quiet (0), lateral (1-6) and diagonal (7-10) cases in step.py.
Sign +1 pushes left from the right shoulder, -1 mirrors it and backward impulse is along -x.
Promotion requires net stable gains at 8 s, no new falls or quiet regressions and no increase in matched mean slip.

Group | n | stable S/R/N | R/N backward falls | R/N lateral falls | R/N slip mm
---|---:|---:|---:|---:|---:
Quiet both | 4 | 4/4/4 | 0/0 | 0/0 | .046/.046
Lateral .85 | 12 | 4/8/2 | 2/8 | 2/2 | 81.73/77.60
Lateral .30 | 12 | 4/8/2 | 4/10 | 0/0 | 301.08/344.86
Diagonal .85 | 8 | 2/0/0 | 4/4 | 4/4 | 26.97/28.06
Diagonal .30 | 8 | 2/0/0 | 6/4 | 2/4 | 324.51/310.73

N gained no stable cases and rescued no falls in any cell.
It lost six stable cases to new backward falls per grip, all lateral pushes (25.9 and 31.9 on both plus 37.9 on .85 and 40.9 on .30).
No moving survivors or first falls after 5 s occurred.
Across 44 starts R/N averaged 168.31/176.82 mm slip, 82.36/98.36 ms unsupported and 27.94/26.86 Nm RMS.
Mirrors are dependent and a single idealized body cannot establish human behavior.

## Time order

All 24 lateral R and N runs reached sustained vx <=-.02 m/s and none of the lateral S runs did.
S fell sideways 16 times and never backward on these pushes.
Relative to S, R first changed lead ankle pitch control at step start and hip pitch and knee at +2 ms.
Initial differences were forward in vx at +18 to +20 ms, pitch at +44 and pitch rate at +18.
R became slower in x than S by .02 m/s at +246 to +810 ms.
R and N hip and ankle commands first differed at +82 ms as back ramped up, then knee commands at +84 despite identical knee targets.
R minus N pitch rate first crossed negative at +122 to +124 ms and pitch at +156 to +164 ms.
Other targets and contact effects remain coupled.

trace.csv shows the smallest lateral R failure (37.9 Ns, .30, positive sign, step at push).
R unloaded at 30 ms and confirmed landing at 146 ms (186 mm outward, 525 N).
At 220 ms R still moved forward at +.1672 m/s despite -8.83 degrees pitch and -4.89 rad/s world y angular velocity.
Ground x impulse J fell from +12.499 to -3.941 Ns by 300 ms as vx reached -.0588 m/s (N -.0857, S -.0010).
The -16.44 Ns change agrees approximately with 75 kg times the velocity change (-16.95 Ns).
Maximum momentum residual at 300 ms was 1.54 Ns.
R fell backward at 4208 ms, N backward at 1752 and S sideways at 1156.
Trace uses step1 states, cumulative J before the tick, then solved ground Fx and lead normal load in N and pitch controls in Nm when available.

## Row key and checks

Times are ms from push, subtract step for relative times.
S/R/N give 5 and 8 s codes then end ms/chest up x and y in percent/peak motor limit percent.
At first pelvis height below .65 m classify dominant lateral lean including ties as L, otherwise B backward or F forward.
Stable S requires no fall and last 500 ms tilt <=8 degrees, pelvis >=.85 m and root speed <=.20 m/s, otherwise M if upright.
CostR/N give summed normal-force-weighted sole slip mm, combined load <20 N ms and motor RMS Nm through identical ticks before either falls or 8 s.
Slip integrates per-tick tangential efc_vel speed weighted by step2 mj_contactForce across both soles, zero when unloaded.
Lead fields give <20 N for 20 ms, next >100 N for 50 ms, same sustained load with >=30 mm outward travel, then outward ankle mm and N at landing.
Neg gives S/R/N sustained negative vx onset and J gives S/R/N total ground x impulse through 300 ms.
RS and RN give R minus S or N first hip/knee/ankle control differences above 1e-8 Nm then signed vx/pitch/rate onset and first negative vx difference onset.
Signs indicate direction at threshold, with . or - for missing.
Require 10 ms at .02 m/s, 1 degree or .2 rad/s using whole-body COM, chest up projected into world xz and world y rotation rate.

Quiet triples matched exactly, as did R/N state and control hashes through +80 ms and knee targets over shared ticks.
Four repeat triples matched including hashes and all mirrored rows agreed at displayed precision after lateral reflection.
The final mirror parser was corrected and checked on saved rows without rerunning trials.
Actual torque stayed within limits and sole friction was checked.

```bash
source cloud/env.sh
./research/setup.sh
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
research/.venv/bin/python -B research/human-motion/trailing-pilot/first-step/step.py
```
