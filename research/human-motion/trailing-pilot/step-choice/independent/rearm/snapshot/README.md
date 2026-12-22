# Could a fresh decision at the second push have worked?

Sometimes.
Both original reverse failures were recoverable by starting Recovery at the second push.
Both late same-direction failures persisted even with that timing.
Uninterrupted Recovery saved all four cases.
Changing only the release window cannot be assumed to fix both problems.

This is a hindsight diagnostic using previously inspected cases on one body at grip .55.
The branch time comes from the disturbance schedule.
It is unavailable to a real controller.
The [frozen plan](plan.txt) tested two alternatives from the vetoed state, without proposing a new policy.

## Results

Each row represents both signs.
The 16 signed starts contain eight sequences from four first pushes.
Opposite second directions in each pair share the identical pre-push snapshot for each sign.
All arms received both pushes.
Every row is stable under uninterrupted Recovery through 8 s from the first push.
Other outcomes give stability at 8 s or the fall time in ms from the first push.
Slip starts at push two, in mm through the arm's own fall or 8 s.

Case | Delay ms | Direction | Standing | Fresh Recovery | First fresh request after push ms | Slip uninterrupted / standing / fresh
---|---:|---|---:|---:|---:|---:
P | 1800 | Reverse | 3000 | Stable | 0 | 22.023 / 5.324 / 170.372
U | 1800 | Same | Stable | Stable | 24 | 24.670 / 16.553 / 129.189
Q2 | 1800 | Reverse | 3596 | Stable | 0 | 17.561 / 7.409 / 99.749
W | 1800 | Same | Stable | Stable | 0 | 21.774 / 16.853 / 166.093
D3 | 2400 | Same | 3780 | 3932 | 0 | 24.238 / 8.639 / 59.851
D4 | 2400 | Reverse | Stable | 3570 | 0 | 20.977 / 14.839 / 38.148
E3 | 2400 | Same | 3946 | 3798 | 0 | 18.848 / 8.810 / 60.174
E4 | 2400 | Reverse | Stable | Stable | 62 | 16.780 / 15.126 / 84.154

- Standing saved 8/16 and fresh Recovery saved 10/16.
  Four starts favored fresh Recovery alone, two standing alone, six both and four neither.
  Even choosing the better branch with hindsight would save only 12/16.
- On P and Q2, the [rearm test](../README.md) never reopened before the fall.
  An immediate request was physically effective in this diagnostic, with considerable sliding.
  This does not prove that a shorter wait would produce the same command.
- On D3 and E3 the rearmed controller had already kept the new request at the impulse.
  Its fall times matched fresh Recovery exactly.
  On D4 it vetoed a second time and avoided the fall seen here with fresh Recovery.
- Mean post-push slip was 20.859 mm for uninterrupted Recovery, 11.694 mm for standing and 100.966 mm for fresh Recovery.
  Over equal exposure through the earlier branch fall, standing and fresh Recovery averaged 9.853 and 96.036 mm.

The earlier choice changed the physical state entering the second push.
For D3, lateral COM velocity relative to the first push direction was +4 mm/s under uninterrupted Recovery and +37 mm/s after veto.
For E3 it was +5 and +83 mm/s.
The uninterrupted controller also had a different internal history.
These observations cannot isolate posture, velocity or controller memory as the sole cause, or exclude other feasible actions.

## Verification

The [runner](fork.py) checks byte-identical integration state after restore and after the impulse, as well as the whole-body velocity change expected from the impulse.
Standing must reproduce the uninterrupted veto continuation including the full state and control digest and unrounded interval slip.
Clock, finite states, warnings, grip, motor limits and two exact repeats passed in Cloud.
The same session on f56db29 used one CPU for 48.756 wall seconds and 48.731 CPU seconds.
There were 72 executions including partial continuations.
No training, gameplay edits or local simulation occurred.

The Mac verified the entire [output](results.txt) hash and [compared](check.py) all prior R and C stability labels, end times and rounded full slips, plus matched direction pairs.
Use the parent Cloud setup and environment with one math thread.

```bash
d=research/human-motion/trailing-pilot/step-choice/independent/rearm/snapshot
timeout 450 research/.venv/bin/python -B "$d/fork.py" | cmp - "$d/results.txt"
(cd "$d" && sha256sum -c SHA256SUMS && python3 -B check.py)
```

The signed case ID is followed by three 8 s outcomes (S stable, F fell, M moving) in uninterrupted, standing, fresh order, then three end times and fresh request delay in ms.
The next seven columns give slip in micrometres, first the original full R and C totals, then the three post-push totals and the two matched branch totals.
Each subsequent triple gives lateral COM offset from the midpoint of the foot bodies in mm, lateral COM speed and forward COM speed in mm/s, first for uninterrupted Recovery and then for the veto state.
Lateral values are relative to the first push direction.
The last field is a 16-hex prefix of the veto snapshot SHA256.
