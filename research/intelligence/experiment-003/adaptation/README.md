# What changed after the passer began moving?

A small change of approach helped much more than another observation.
The learned update completed 76 more passes than its identical opening plan across 8,000 fresh starts.
It completed 46 fewer clean passes and lost six receptions on 4,000 unfamiliar defender timings.
Keep the controller in research.

## Where the gains came from

These are independent starts on the original hidden mixture.
Only the Experiment 002 comparator can wait before beginning the approach.
Every other controller starts immediately.
All 8,000 attempts in each arm produced a physical pass.

| Controller | Received | Clean | Direct | Defender control | Loose |
| --- | ---: | ---: | ---: | ---: | ---: |
| Straight, standard swing | 5,741 | 5,009 | 4,088 | 1,550 | 583 |
| Frozen Experiment 002 timing | 5,820 | 5,072 | 4,243 | 1,617 | 459 |
| Best constant in the initial pass frame | 6,385 | 5,250 | 4,159 | 758 | 735 |
| Learn one command | 6,655 | 5,363 | 4,340 | 598 | 671 |
| Plan two commands at the opening | 6,647 | 5,337 | 4,330 | 611 | 663 |
| Update once at 250 ms | 6,723 | 5,291 | 4,382 | 576 | 630 |
| Update every 50 ms from 250 ms | 6,666 | 5,298 | 4,386 | 623 | 641 |
| Plan for clean reception | 6,447 | 5,509 | 4,507 | 926 | 535 |
| Update once for clean reception | 6,473 | 5,516 | 4,509 | 899 | 543 |

Reception requires a first pass by #8 followed by sustained control by #7 within the six-second trial.
Clean excludes defender touches.
[Direct](../audit/audit.ts) also requires #7 as the second contact and estimated clearance of at least 32 cm from the defender's centre.
That proxy cannot determine if an anatomical leg would have made contact.
Passer recovery accounts for the remaining outcomes.

On this drill the best constant was to shift the approach by 0.04 radians away from the defender's initial side.
It still uses the sign of the opening position.
That alone added 644 receptions over straight play.
Choosing one command from the scene added 270 over that constant (3.38 points, paired 95 percent interval 2.71 to 4.04).
Preplanning a second command lost eight compared with that learned single command.
This makes the fixed adjustment and learned single command strong controls.

The matched update rescued 176 and lost 100 relative to the two-command plan.
Its 0.95 percentage point gain (0.54 to 1.36) missed the prespecified improvement over one point.
Of the 176 rescues, 154 involved a defender touch.
Of the 100 losses, 69 had involved one on the original plan.
The 52 extra direct receptions include switches between ways to complete the same pass.
Only four rescues were direct.
Optimizing clean reception increased clean passes by 225 but gave the defender 323 more controls compared with optimizing any reception, both with one update.

## How the player revised the pass

A 20 Hz reader observes the scene while the [motor](../execution/motor.ts) queues commands.
The 100 ms lag and swing rate are provisional.
A small network estimates outcomes for pairs of legal commands under five *possible* responses using the opening sighting.
The passer can remember the initial defender velocity and measure the size of its change.
At 250 ms a frequency table reweights the same forecasts using that measured change.
The first command, clock and available movements stay identical to those of the opening plan.
The [policy](policy.ts) receives no actual response index, future, seed, replay or label.

Of 8,000 starts, 7,292 provided a sighting at 250 ms before first contact.
The observation changed the planned second command 2,122 times.
A change of plan can mean continuing the current movement.
Only 1,800 revisions changed first contact, with 258 ms on average from sighting to kick among those changes.
Only 276 switched reception.
Updating at every subsequent sighting rescued another 41 but lost 98 against the single update.
It reused a value model trained for one revision and ignored the effects of subsequent commands on the available movement.
This does not establish that players should stop watching.

## What transferred?

Each row is a paired update versus the original two-command plan.
Intervals are approximate and condition on fixed weights.
The lag and opponent comparisons below are diagnostic, as are the longer passes and matched panel.

| Panel | Plays | Plan | Update | Difference in points | 95 percent interval |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original mix | 8,000 | 6,647 | 6,723 | +0.95 | +0.54 to +1.36 |
| Five responses per opening | 5,000 | 4,156 | 4,194 | +0.76 | +0.24 to +1.28 |
| Unfamiliar durations | 4,000 | 3,332 | 3,326 | -0.15 | -0.79 to +0.49 |
| Longer passes | 2,000 | 1,682 | 1,705 | +1.15 | +0.33 to +1.97 |
| 100 ms motor delay | 2,000 | 1,664 | 1,670 | +0.30 | -0.47 to +1.07 |
| 150 ms motor delay | 2,000 | 1,645 | 1,639 | -0.30 | -1.01 to +0.41 |
| 250 ms motor delay | 2,000 | 1,591 | 1,585 | -0.30 | -0.78 to +0.18 |
| Fixed-training defender | 2,000 | 1,384 | 1,387 | +0.15 | -0.48 to +0.78 |
| History defender | 2,000 | 1,429 | 1,432 | +0.15 | -0.43 to +0.73 |
| Defender rewarded for control | 2,000 | 1,394 | 1,395 | +0.05 | -0.55 to +0.65 |

The matched panel contains 1,000 independent openings.
The net changes across 0, 200, 400, 600 and 800 ms runs were -1, +11, +9, +15 and +4.
Nineteen openings included both a rescue and a loss.
The three lag rows share one set of openings.
The three trained opponents share another and implement only immediate or 800 ms continuation, with the history defender always reacting immediately.
These are narrow probes, with no evidence of deception or broad opponent adaptation.

## Reproduce

See the [protocol](protocol.md), [opportunity counts](opportunity.json), [validation](validation.json), [weights](checkpoint.json) and [confirmation](confirmation.json).
Use Bash at the repository root with Node 24 or later.
Only fitting requires Python.
The original run used Node 26.15.0 and Python 3.12.13 on Apple M4 Pro.
Run the saved policy without training with the last two commands.
An exact retrain can depend on numeric libraries and architecture.

```bash
source cloud/env.sh
dir=research/intelligence/experiment-003/adaptation
out=artifacts/experiment-003
mkdir -p "$out"
node --test "$dir"/*.test.ts
node "$dir/opportunity.ts" | cmp - "$dir/opportunity.json"
node "$dir/collect.ts" train
node "$dir/collect.ts" valid
uv venv --allow-existing --python 3.12 "$out/venv"
uv pip install --python "$out/venv/bin/python" -r "$dir/requirements.txt"
OPENBLAS_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1 OMP_NUM_THREADS=1 "$out/venv/bin/python" -B "$dir/fit.py"
node "$dir/select.ts"
cmp "$out/checkpoint.json" "$dir/checkpoint.json"
node "$dir/confirm.ts"
cmp "$out/confirmation.json" "$dir/confirmation.json"
```

One low-priority core took 8.34 s for the 50,000-trial pilot and 98.87 s for 650,000 training and validation trials including stock parity.
Six small fits took 4.72 s inside Python, 13.08 s including imports.
Selection and 10,000 online validation checks took 1.93 s.
The 279,000 final replays took 82.42 s and peaked at 225 MiB.
The training arrays are ignored and the saved controller runs in Node.
