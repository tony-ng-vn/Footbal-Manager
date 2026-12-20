# Experiment 003. Learning during a pass

Can another observation help while the passer is already moving?
This directory contains offline research.
It does not change Match Lab or the production simulator.

## Starting evidence

The [replay](reference.ts) reproduced 5,707 immediate receptions, 5,825 with a plan from the opening and 5,830 with the original repeated reader on the 8,000 previously exposed starts.
That last change rescued eight and lost three.
The existing reader stops reconsidering when the approach begins.

The [independent audit](audit/README.md) found that 14 of 84 gains over immediate play turned into losses with a 50 ms change in defender timing.
Keep every start and distinguish clean passes, recoveries after a defender touch and close approaches to a defender's body.

## Coordination

The [protocol and seed reservations](protocol.md) separate pilot, practice, validation and fresh tests.
The timing game, physical controls, memory, spatial prediction, data checks and confirmation are independent jobs.
Keep new work in its assigned folder and raw artifacts in ignored storage.
The research adapter generates a checked copy of the existing possession loop under `artifacts/experiment-003/`.
If the production loop changes, review the hook locations and rerun parity before changing its fingerprint.

Run from the repository root with Node 24 or newer in Bash.

```bash
source cloud/env.sh
lab=research/intelligence/experiment-003
node --test "$lab/arena.test.ts" "$lab/audit/audit.test.ts"
node "$lab/reference.ts"
```

## Results and next session

Open the offline [paired pass replays](report/report.html) and [prediction charts](perception-report/report.html).
The [handoff](HANDOFF.md) links the individual training commands, checkpoints, results and limitations.

A learned opening command beat a strong constant by 270 receptions on 8,000 new starts.
Looking again during the approach added 76 against a matched opening plan, with 46 fewer clean receptions.
Those gains depended on the opponent and how long the receiver had to recover.
Keep the trained policies here.
Use the same measurement discipline when testing longer games.

To refresh the four recorded examples after a deliberate change, run the last command without `--check`.
It rewrites the embedded data only.

```bash
source cloud/env.sh
lab=research/intelligence/experiment-003
node --test --test-concurrency=1 $(find "$lab" -name '*.test.ts' | sort)
node "$lab/report/rebuild.ts" --check
```
