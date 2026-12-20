# Can a player use an extra start every 50 ms?

**Keep the existing timing grid.**
Allowing more starts raised the [hindsight limit](../cadence/README.md), but the learned player did not gain reliably against unfamiliar reactions.
On 20,000 new openings, the extra starts cost ten receptions in the primary group and gained 31 in the second.

## The same predictions, different choices

Fine and Masked share one view, one fitted model and the same 21 estimated reception gains.
Fine can start every 50 ms.
Masked chooses among the same predictions at 100 ms intervals.
Both can start immediately and must decide at the opening.

The extra options changed 1,434 choices.
The player started earlier on 415 openings and later on 1,019.
Of those later starts, 833 replaced an immediate approach.
All three groups reuse the same openings and choices, so count them once.

| Group | Fine | Masked | Rescued | Lost | Change in percentage points and paired 95% interval | Exact p |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Primary unfamiliar | 14,762 | 14,772 | 119 | 129 | -0.050 [-0.204, +0.104] | 0.5677 |
| Second unfamiliar | 14,790 | 14,759 | 138 | 107 | +0.155 [+0.002, +0.308] | 0.0551 |
| Familiar reference | 14,492 | 14,463 | 115 | 86 | +0.145 [+0.006, +0.284] | 0.0480 |

The approximate interval and the exact two-sided sign test use different calculations.
In the second group the lower bound barely exceeded zero and the exact p exceeded 0.05.
The [protocol](protocol.md) required both tests to pass in the primary group and then in the second.
The familiar result is descriptive.

## How the pass ended

Clean reception requires no defender touch.
Quick reception requires control within two seconds of the kick.
Fine changed clean receptions by +3, -7 and +20 against Masked, and quick receptions by +4, -10 and +27.
The first primary rescue on seed 75040012 came after a deflection and took 5.10 seconds from the opening.
On 75040827 the extra delay turned an immediate clean pass into a loose ball.

| Group | Immediate | Wait 100 ms | Coarse | Live forecast | Fine rescues vs immediate | Fine losses vs immediate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Primary unfamiliar | 14,718 | 13,234 | 14,774 | 14,533 | 279 | 235 |
| Second unfamiliar | 14,700 | 13,174 | 14,752 | 14,719 | 303 | 213 |
| Familiar reference | 14,360 | 12,915 | 14,459 | 14,569 | 291 | 159 |

Coarse fits only the eleven original targets, so comparing Fine with Coarse also changes training.
The live forecast can revise its plan.
Neither isolates the extra start times as directly as Masked.

In the [primary breakdown](results/summary.json), Fine lost 38 net receptions against runs ending at 100 or 300 ms and gained 28 against runs ending at 500 or 700 ms.
The [earlier position comparison](../lead-in/README.md) showed a similar split.
These observations suggest testing a memory of past reactions on separate plays.
The passer cannot see the current opponent's hidden instruction.

## Reproduce

Run from the repository root with Node 24 and the existing research environment.
In Codex Cloud, source `cloud/env.sh` in Bash first.
The report reads the saved results.
Omit `--with-plays` to use only Python.

```bash
lab=research/intelligence/stopping/finer-starts
py=research/intelligence/.venv/bin/python
"$py" "$lab/study.py" replay
python3 "$lab/visual.py" --with-plays
```

Open `artifacts/stopping/finer-starts/report.html`.
Replay uses the [saved choices](results/choices.json) without training and checks every outcome against the recorded hashes.
To repeat fitting with the pinned packages, run these steps with a 30-minute limit per phase.

```bash
mkdir -p artifacts/stopping
node research/intelligence/stopping/calibrate.ts
"$py" "$lab/study.py" freeze
cmp "$lab/results/frozen.json" artifacts/stopping/finer-starts/frozen.json
"$py" "$lab/study.py" validate
"$py" "$lab/study.py" evaluate
```

The [six forest fingerprints](results/frozen.json) were locked at `265d5f6` before [validation](results/validation.json) at `6a003a7`.
The primary validation group had 20 rescues and nine losses, passing the change-only entry rule.
The final 75040000-75059999 range was reserved once across all groups, with results committed at `c9edced`.
Do not use those starts for a new confirmation.
If refitting on another CPU changes the fingerprints, use replay.

One low-priority CPU worker on an Apple M4 Pro with Node 24.13.0 generated all 420,000 practice starts in 42.58 seconds.
The compatible cache reused 4,000 openings in 0.11 seconds.
The evaluation took 45.86 seconds and a separate source archive replay took 37.41 seconds.
These are single local measurements with other sessions active.
