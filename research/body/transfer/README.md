# Does a recovery step still help on lower grip?

Changing support helped a [standing player](../../README.md) recover from a lateral push.
A player shielding the ball and one planting to turn both need the supporting foot to hold.
We expect lower friction to increase sliding and reduce the advantage of a step.

## Protocol before running

Keep the [stance](../body.py) and [one-step](../recovery.py) controllers frozen.
Use one body, one set of torque limits and the original 500 Hz solver.
Change only sliding friction at ground contacts from 0.85 to 0.30.
These are stress settings without a measured turf equivalent.
Set ground priority in both conditions because equal priority lets the sole's 0.85 override the lower setting.
Check the actual friction in the contacts and replay an old case against the original model.

Apply each of the six [new impulses and onset times](footing.py) to the right shoulder in both lateral directions.
Pair each push across controls and surfaces.
Check quiet standing separately.
No controller sees the push schedule or the surface setting.
Count stability gains and losses against stance across all 12 pushes using the [existing five-second evaluator](../evaluate.py).
Stability requires pelvis height never below 0.65 m, with tilt at most 8 degrees, pelvis at least 0.85 m high and speed at most 0.20 m/s throughout the final half second.
Check whether gains exceed losses on each surface and both controllers stay stable at rest.

Report RMS motor torque across all five seconds, including after falls.
During the first 500 ms, integrate mean tangential contact speed separately on each sole and report the larger total.
This estimates sliding at geometric contacts without measuring how much weight each patch bears.
Also count time with neither sole touching the floor.
Inspect these costs even when stability improves.

Run from the repository root with the [body environment](../../README.md#reproduce-locally).

```bash
research/.venv/bin/python -m unittest discover -s research/body/transfer
research/.venv/bin/python research/body/transfer/footing.py
research/.venv/bin/python research/body/transfer/footing.py --bench
```

Time one simulated second for 22 independent players in series, with alternating 30 N s pushes from either side at 0.4 s.
Use the median of three runs after one warm-up.
Include the controller and solver, excluding model setup, measurements, other players' contacts, the ball, tactics and graphics.
