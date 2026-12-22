# The first action, its contact and its next step

All clocks below start at the end of the unobserved running warm-up.
Times are seconds and positions are metres in pitch coordinates.
The runner is home-8, moving straight along +X at Y = 0.
Anatomical right points toward +Y.
A forecast below means the predicted meeting if the player starts at that observation.
The later ball path is unavailable at the time.

## One decision before the ball arrives

The right-foot reference starts with a rolling ball approaching at 3.2 m/s on Y = 0.230.
This true initial speed is part of the experiment setup.
The runner instead has one position at tick 0.
At tick 1 it can measure a change for the first time.

| Tick | Time | Root X | Visible ball X | Choice | Reason |
| ---: | ---: | ---: | ---: | --- | --- |
| 0 | 0.000 | -0.576 | 4.240 | Wait | One sight gives no velocity. |
| 1 | 0.050 | -0.436 | 4.081 | Wait | A launch now predicts a meeting near 0.675 at (2.392, 0.230), too late in the drive. |
| 2 | 0.100 | -0.296 | 3.926 | Wait | The moving toe would still arrive too early. |
| 3 | 0.150 | -0.156 | 3.773 | Wait | The next slot looks closer and still allows support. |
| 4 | 0.200 | -0.016 | 3.622 | Go right | The forecast is 0.765 at (2.164, 0.230). |

There is no further swing decision.
The same rule commits on the mirrored left side at 0.200 with the transverse sign reversed.
The running blend first gives the right kick nonzero weight at physics sample 61 (0.50833 s), with the root at X = 0.84255.
The actual right toe meets the ball at 0.762744871, tick 15, substep 1, fraction 0.5293845.
The root is at X = 1.55348.
The ball centre is at (2.12158, 0.23000, 0.11000).
The toe segment runs from (1.92061, 0.24930, 0.05910) to (1.99976, 0.24580, 0.07930).
The achieved velocity is (9.498, -0.420, 2.424) m/s.
The incoming velocity is (-2.359, 0, 0) and the outgoing velocity is (13.887, -1.476, 4.797) m/s.
Surface gap is -0.0091 mm and closing speed is 12.066 m/s.
The strike occurs 12.745 ms after the nominal drive peak.

The opposite left anchor is at (1.377, -0.063) and lasts 258.3 ms.
The same-point support test measures 0.531 mm across the impact but 6.180 mm across 58.3 ms, failing the longer screen.
The largest 50 ms heel or toe excursion is 2.012 mm.
Across the whole plant the toe travels up to 25.128 mm and the heel up to 114.038 mm from their first positions.
The right boot replants at 1.025 with the root at X = 2.289 and the anchor at (2.493, 0.063).
The root advances 1.404 m in the half second after the hit.
The result says nothing about ground reaction forces.

## The same decision can miss

The lateBoth control delivers the same sights through the decision and the same body at all 241 times.
At tick 8 (0.400 s) the harness stops delivering sightings and changes the ball's lateral velocity and rolling spin without moving its centre.
Both boots miss by at least 1.053 m.
The right boot replants at 1.025 at the same location.
The lateChange control retains visibility and misses too.
Hiding alone after commitment leaves the reference hit unchanged.
Losing sight before commitment changes the decision.
The loseSight and unseenChange cases have identical decisions after tick 3 becomes unavailable, even though only the first has a stride deflection.
With the change visible, the first changed position at tick 4 is enough to decline for lateral error.

In a crossing delivery, the right-foot player first sees Y = -0.350.
At 0.200 the ball is still to the left at Y = -0.188.
The runner predicts a meeting on the right at (2.225, 0.197) near 0.771.
The right toe actually hits at (2.181, 0.209) near 0.769.
By contrast an unchanged left lane produces a decline at 0.150 followed by an unsupported ordinary left-toe deflection at 0.931.
Changing only the intended leg while preserving the current position, true lane and starting gait also changes the choice in the focused test.

## First paired gain and loss in draw order

These are the first members of the saved gain and loss lists, without sorting by quality.
The full ordered lists are in [the final results](frozen/final.json) and [the broader results](frozen/broad.json).
This table uses Right for readability.
The recordings include both anatomical sides.

| Draw | First evidence time and XY | Go time and root X | Forecast time and XY | Measured toe time and XY | Fixed / chosen support at impact | Next right plant time |
| --- | --- | --- | --- | --- | --- | --- |
| Final 9867501 | 0.000 (4.284, 0.235) | 0.150 at -0.153 | 0.737 (2.229, 0.325) | 0.742 (2.166, 0.327) | 7.122 / 2.364 mm | 0.983 |
| Final 9867543 | 0.100 (4.234, 0.172) | 0.250 at 0.109 | 0.835 (2.387, 0.214) | 0.833 (2.313, 0.216) | 2.618 / 5.033 mm | 1.050 |
| Broad 9867801 | 0.150 (4.032, 0.354) | 0.250 at 0.142 | 0.801 (2.365, 0.330) | 0.798 (2.288, 0.328) | Fixed refused and missed by 62 mm / 0.116 mm | 1.083 |

The first gain is an earlier request.
The only mirrored final loss is a later request that still reaches the ball but fails the material threshold by 0.033 mm on the right.
The broader gain is a delay past a refused slot, with three visible positions available.
There is no broader loss against fixed under the immediate criterion.
Two broader mirrored losses against the raw stride diagnostic remain in the results.

## Failure recordings

[The first archive](frozen/segments.jsonl.gz) covers the reference, matched miss, crossing, wrong lane, high ball and paired gains and losses.
[The exception archive](frozen/edge-segments.jsonl.gz) preserves the following cases, each mirrored.
The [event stream](frozen/events.jsonl.gz) keeps all first and later contacts, decisions, support side and return events.
The [complete CSV](all-exits.csv) indexes all three arms including declines and no-contact exits.
Never use these records to time a swing in the same play.

| Opening | Arm | Observable failure |
| --- | --- | --- |
| near | Fixed | Two impacts within 100 ms. A chosen request at 0.150 instead of 0.200 avoids the repeat. |
| 9867500 | Chosen | The nominal support check allowed the launch but the opposite anchor did not persist across impact. |
| 9867800 | Chosen | The heel makes first contact at about 0.806. |
| 9867857 | Chosen | A declined swing leaves 14 right-trial or 16 left-trial impulses, including a later overlap of 72.86 mm. |
| 9867859 | Chosen | The opposite toe arrives first, without support, then the ball is struck again. |
| 9867866 | Chosen | A launch at 0.200 misses by 16.004 mm on the right and 16.013 mm on the left. |

The high ball also exposes a limit of the planar sensor.
It appears close enough to trigger a swing but misses by 202.824 mm.
The clear wide control is declined and misses by 966.730 mm on the right.
