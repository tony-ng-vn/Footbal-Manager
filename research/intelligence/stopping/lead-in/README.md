# Reading the run before the first pass decision

**A second position improved the estimate of coasting motion, but did not reliably improve pass timing.**
Keep immediate play available.
The earlier position changed 2,514 decisions in each unfamiliar group.
It gained 15 receptions in one and lost eight in the other.
Both groups lost clean receptions and receptions within two seconds of the kick.

## What the player knew

The [previous test](../results/early-transfer/README.md) supplied exact velocity and removed the first two start times.
This [comparison](protocol.md) gives both passers an immediate start and a current position rounded to 10 cm.
Early also remembers the position 200 ms before release.
Both choose once from the same eleven start times.
The current position and remembered position come from the same simulated play.
Neither player sees the defender's intended reaction.

In this study, release means the first opportunity to start the approach.
The kick comes later.
The neutral lead-in gives every policy the same release state and a fresh six-second clock.
The reset can shift borderline control decisions compared with continuing the earlier clock.
On pilot 74000088, with both run and start at 300 ms, that difference changed who recovered the ball after a failed pass.
Compare policies only within this study and within each group.

## Results

Each row uses the same 20,000 openings from 74040000 through 74059999.
The defender's run ends at a different time in each group.
Rescues, losses and changes in clean or quick reception compare Early with Position.
The interval is the paired 95% interval for the difference in percentage points.

| Group | Early | Position | Rescued | Lost | Difference and interval | Exact p | Clean change | Quick change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Primary unfamiliar | 14,968 | 14,953 | 265 | 250 | +0.075 [-0.147, +0.297] | 0.537 | -23 | -29 |
| Second unfamiliar | 14,911 | 14,919 | 255 | 263 | -0.040 [-0.263, +0.183] | 0.758 | -13 | -25 |
| Familiar | 14,282 | 14,251 | 245 | 214 | +0.155 [-0.055, +0.365] | 0.161 | +13 | +7 |
| Earlier screening | 4,642 | 4,649 | 95 | 102 | -0.035 [-0.173, +0.103] | 0.669 | -4 | -7 |

Position and immediate play both scored 14,953 in the primary group, but on different plays.
Against immediate play, Early rescued 264 receptions and lost 249 there.
In the second group it rescued 258 and lost 269.
No consistent gain cleared the [decision rule](protocol.md#decision).
The groups share openings, so do not pool their counts.

| Group | Immediate | Wait 100 ms | Recent | Exact velocity | Live forecast |
| --- | ---: | ---: | ---: | ---: | ---: |
| Primary unfamiliar | 14,953 | 13,922 | 14,934 | 15,004 | 14,711 |
| Second unfamiliar | 14,922 | 13,912 | 14,911 | 15,029 | 14,888 |
| Familiar | 14,247 | 13,408 | 14,272 | 14,389 | 14,399 |
| Earlier screening | 4,756 | 3,661 | 4,588 | 4,500 | 4,283 |

Recent uses the position 100 ms before release.
The exact velocity policy sees the current velocity and the same rounded current position.
Only the live forecast can change its mind.
In the stress group the defender started screening before release, which can increase speed and changes the opening geometry.
The saved key for this group is `braking`.

## Where to look next

On [800 development openings](results/sensors.json), mean velocity error for Early was 0.253 m/s while coasting, compared with 0.512 for Recent.
With earlier screening the errors were 0.652 and 0.597 m/s.
The grid tests an assumption about sensor precision.
It does not measure human visual acuity.

The [reaction breakdown](results/summary.json) suggests a reason the advantage was inconsistent.
Against runs ending at 100 or 300 ms, Early lost 33 net receptions and 73 net clean receptions compared with Position.
Against runs ending at 500 or 700 ms, it gained 48 and 50.
This is an exploratory observation.
Test whether visible reactions on earlier plays help estimate an opponent's tendencies before committing.
Do not give the player the hidden run duration.

## Replay and inspect

Run from the repository root with Node 24 and the existing research environment.
In Codex Cloud, source `cloud/env.sh` in Bash first.
Replay scores the [saved choices](results/choices.json) on the original physics without fitting or loading practice data.
The report can also be built directly from the saved results.
Omit `--with-plays` for a Python-only report.

```bash
lab=research/intelligence/stopping/lead-in
py=research/intelligence/.venv/bin/python
"$py" "$lab/study.py" replay
python3 "$lab/visual.py" --with-plays
node "$lab/opportunity.ts"
```

Open `artifacts/stopping/lead-in/report.html`.
The diagrams replay the first primary rescue on 74040169, loss on 74040159 and clean loss on 74040075.
The opportunity check uses exposed development starts 110000-110799.
In the primary group at 100 ms, all 152 still-open decisions had unchanged defender velocity.
At 200 ms, 19 of the 72 open decisions showed a velocity change.
Only two of those could still change reception by choosing a different start.

### Reproduce the fit

Use the pinned research packages and a 30-minute cap for each phase.
Different numerical environments can change a fitted tree.
If the hashes differ, retain the published fit and use replay.

```bash
mkdir -p artifacts/stopping
node research/intelligence/stopping/calibrate.ts
"$py" "$lab/practice.py"
"$py" "$lab/study.py" freeze
cmp "$lab/results/frozen.json" artifacts/stopping/lead-in/frozen.json
"$py" "$lab/study.py" validate
"$py" "$lab/study.py" evaluate
```

The [protocol](protocol.md) was committed at `0f5551f`.
The [twelve fitted forest fingerprints](results/frozen.json) were committed at `7cde46b` before [validation](results/validation.json) at `3d43d3c`.
The primary validation group had 23 rescues and 23 losses, satisfying the predeclared requirement that a reception change in either direction.
The study reproduced validation before reserving confirmation in the shared ledger.
The final results were committed at `2ceb77e`.
Treat these starts as exposed.

One low-priority CPU worker on an Apple M4 Pro with Node 24.13.0 generated 220,000 practice starts in 23.69 seconds.
Reusing the same 4,000 openings took 0.12 seconds.
The full evaluation command took 73.88 seconds and the separate source archive replay took 53.36 seconds.
The timings describe single local runs while other work was active.
