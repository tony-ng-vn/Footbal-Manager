# Does one recovery step transfer to different leg proportions?

At default grip, changing leg proportions erased the net stability benefit of the recovery controller.
At reduced grip the benefit survived, with substantial sliding.

## Paired outcomes

Each row covers ten pushes, excluding the quiet control.
A letter includes both directions.
S is the standing controller and R is the one-step recovery controller.
Slip is the mean distance over all ten pushes, including falls.

| Body | Grip | Stable S | Stable R | R rescues vs S | R losses vs S | S slip (cm) | R slip (cm) |
| --- | ---: | ---: | ---: | --- | --- | ---: | ---: |
| Original (O) | 0.85 | 4 | 8 | C, D | None | 0.81 | 7.15 |
| Changed (X) | 0.85 | 4 | 4 | C | B | 0.80 | 6.90 |
| Original (O) | 0.30 | 4 | 8 | C, D | None | 4.65 | 28.11 |
| Changed (X) | 0.30 | 4 | 8 | C, D | None | 4.43 | 30.39 |

Against standing on X at 0.85, recovery rescued both C pushes and lost both B pushes.
Against recovery on O at 0.85, recovery on X lost four stable outcomes across B and D.
Both controllers fell on X at D, so D is a lost rescue across bodies and does not count as a new loss against standing on X.
Standing lost no successes across bodies, and neither policy lost successes across bodies at 0.30.
All eight quiet controls were stable with no qualifying step.
All unstable outcomes were falls.

## What changed and what was measured

The [frozen plan](plan.txt) maps A through E to impulse and onset, Q to quiet and +/- to lateral direction at the right shoulder.
The [original script](run.py) changes both thigh-to-knee offsets from (0.04, 0, -0.44) to (0.03990768034877086, 0, -0.47) m and both knee-to-ankle offsets from (-0.04, 0, -0.44) to (-0.03990768034877086, 0, -0.41) m.
Capsule endpoints follow those offsets so MuJoCo recomputes inertia at fixed segment masses.
The summed length is 0.883629 m per leg, total body mass is 75 kg and the soles start 0.000001 m into the ground.
Grip changes the plane and both soles together.
The same 27 motor limits and 0.002 s timestep apply throughout.

[Trials](trials.csv) contains 88 rows with distances, RMS torque and time to fall in seconds rounded to three decimals.
An empty fall time means no fall.
Stability requires pelvis height never below 0.65 m and, over the final 0.5 s of five seconds, chest tilt at most 8 degrees, pelvis height at least 0.85 m and pelvis speed at most 0.20 m/s.
Step distance is the longest pre-fall sole flight spanning at least 3 cm horizontally with 1 cm clearance and 40 ms airborne.
Even standing can produce a qualifying step.

Slip integrates tangential speed at sole-ground contact points with normal force above 0.000001 N.
The contact Jacobian uses pre-integration velocity including rotation and the same step's solved force.
Average speeds equally within each foot, then equally over loaded feet, with zero when neither is loaded.
Integrate from push onset until the first fall or five seconds.
Falls shorten slip exposure while torque includes post-fall effort.
Five mirrored pairs and one synthetic body cannot establish real turf performance or population effects.

## Evidence and reproduction

The Cloud run used commit `f56db29e41e7d2e93ba1e8ee148b4a4e4e6d5989`, Linux, Python 3.12.14, MuJoCo 3.3.7 and NumPy 2.3.5.
Cloud reported four exact replays, valid inertias and contacts, no warnings and 66.24 CPU seconds.
These runtime checks were not independently repeated locally.
Local checks matched the script, plan, five body source files, reconstructed XML and rounded CSV to Cloud hashes and recomputed the outcomes from the CSV.
[Cloud hashes](cloud.sha256) records the six original outputs plus the CSV projection.
Full rows, validation, summary and generated XML were left in temporary Cloud storage and may expire.
The CSV omits trajectory hashes and per-foot diagnostics.
Timing and hardware metadata can change the validation hash on replay.
The script records the original commit as a constant, so verify the checkout separately.

Use Bash at the repository root in the prepared Linux Cloud environment with the original body sources.
Copy both files into a new temporary directory because the script writes beside itself on first run.

```bash
source cloud/env.sh
pilot=research/human-motion/proportions-pilot
d=$(mktemp -d /tmp/fm-repeat-XXXXXXXX)
cp "$pilot"/{run.py,plan.txt} "$d/"
PYTHONDONTWRITEBYTECODE=1 research/.venv/bin/python -B "$d/run.py"
(cd "$d" && sha256sum -c SHA256SUMS)
```
