# Earlier sightings against unfamiliar defenders

**Keep the current controller.**
Remembering the defender's position and velocity at the opening did not establish an improvement in pass timing.
Both learned passers saw the current view at 200 ms and had the same nine approach times.
The Early passer also remembered the opening.

## What changed

Each row uses the same 10,000 new openings with a different set of initial run durations.
The two unfamiliar groups include only durations absent from practice.
Read rows separately because the openings are shared.
The change is Early minus Current in percentage points, with a paired 95% interval.

| Defender runs | Current | Early | Starts changed | Rescued | Lost | Change and interval | Exact p |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| Primary unfamiliar | 5,730 | 5,713 | 907 | 43 | 60 | -0.17 [-0.37, +0.03] | 0.114 |
| Second unfamiliar | 5,748 | 5,730 | 864 | 37 | 55 | -0.18 [-0.37, +0.01] | 0.076 |
| Familiar reference | 5,667 | 5,664 | 1,022 | 35 | 38 | -0.03 [-0.20, +0.14] | 0.815 |

Neither unfamiliar group met the [decision rule](../../early-transfer.md).
The intervals also allow small losses.
Clean receptions changed by +6 and -3 in the two unfamiliar groups.
Remembering the 100 ms view instead gave 5,724 and 5,733 receptions.

## When did the earlier view supply information?

We kept the Early model fixed and reconstructed the opening from the current velocity.
In each unfamiliar group the defender was still coasting at 200 ms on 7,487 plays.
The real and reconstructed views produced identical approach times on every one of those plays.
Early and Current can still disagree because they are different fitted predictors.

On the other 2,513 plays, the real sighting changed 560 decisions in the primary group and 498 in the second.
It rescued 21 and lost 15 against reconstruction in the primary group, then rescued 16 and lost nine in the second.
Those small gains are descriptive and uncertain.
Both first examples in the primary group had a 500 ms run, so they illustrate the effect of timing even when the opening can be reconstructed.

- On seed 73000093, starting at 200 ms instead of 300 ms allowed number 7 to control a deflected ball at 4.55 seconds.
- On seed 73000066, starting at 400 ms instead of 200 ms turned a clean reception at 2.55 seconds into a loose ball at the deadline.

## What to test next

Waiting for information can close a passing lane.
On the primary plays, starting immediately yielded 7,386 receptions, starting at 200 ms yielded 5,735 and the existing forecast yielded 7,293.
Early rescued 494 passes and lost 2,167 relative to going immediately.
Only the learned sighting policies had the same delayed decision constraint.
Any follow-up should keep the option to start immediately and test whether a later observation helps revise a still-open plan.
The stationary receiver and one defender controller limit this result to the 2v1 drill.
The test says nothing about unfamiliar team tactics in live 3v3.

## Reproduce the comparison

From the repository root, use Node 24 and Python 3 to generate the offline report at `artifacts/stopping/early-transfer/report.html`.
In Codex Cloud, first source `cloud/env.sh` in Bash.
Omit `--with-plays` for a Python-only summary.

```bash
lab=research/intelligence/stopping
python3 "$lab/early_report.py" --with-plays
```

To verify every physical outcome without fitting, use the existing intelligence environment.
The [saved choices](choices.json) are approach indices from 2 through 10 in increasing seed order.
Multiply an index by 100 for milliseconds.
The [summary](summary.json) includes the claim, choice digest and one digest of all seven policies' outcomes per group.

```bash
./research/setup.sh --intelligence
py=research/intelligence/.venv/bin/python
"$py" "$lab/early_transfer.py" replay
```

For a full reproduction, collect the matched practice rows and calibration first.
The [development check](validation.json) used 800 openings before the [nine model fingerprints](frozen.json) were committed.
Evaluation checks those fingerprints before using the reserved range 73000000 through 73009999.
A different fit must use fresh openings in a new study.

```bash
node simulation-engine/run.ts --matched --workers 2
node "$lab/calibrate.ts"
export OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=1
"$py" "$lab/early_transfer.py" validate
"$py" "$lab/early_transfer.py" evaluate
```

On an Apple M4 Pro with Node 24.13.0, Python 3.12.13 and scikit-learn 1.8.0, the development check took 26.9 seconds.
Refitting and evaluating took 51.9 seconds with about 773 MiB peak resident memory.
Replaying the choices took 20.4 seconds.
These are single local measurements excluding practice collection.
