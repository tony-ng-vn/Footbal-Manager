# Why the front runner changed his mind

[See the first example](EDGE-CASE.md) and [the prospective test](sensitivity-plan.md).
The independent audit reproduced all six original event prefixes and all six archived shared-turf prefixes through the whole test window.
The zero change and recording-only controls produced identical output hashes.
The instrumented reads of the branch inputs also reproduced every recorded stream.
No opening was missing.
The 12 fresh starts reused each seed under three fixture settings.
These are paired experiments, not 108 independent matches or estimates of how common a fault is during natural play.

## First requested target more than 1 cm apart

The first three interventions moved only the ball sideways by 41 nm in either direction or 10 micrometres to one side.
They left all velocities and spins alone.
The later measurements refer to the following 12 seconds.

| Setup | Equality switch | Median delay to target change | Some player over 1 m apart | Ball over 1 m apart | Different touch identity | Different count only | End censored | Same ordered touches |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Original | 36/36 | 0.900 s | 34 | 23 | 20 | 0 | 2 | 14 |
| Ends reversed | 36/36 | 0.900 s | 35 | 23 | 20 | 0 | 2 | 14 |
| Plans exchanged | 36/36 | 0.825 s | 35 | 19 | 17 | 6 | 0 | 13 |

The original and reversed fixtures share many of the same situations.
Touch identity means kind, player and action in the ordered list of touches and strikes.
The last unmatched touch within 50 ms of the end is censored.
The same player can touch at different times or places despite matching identity.
The first change in target is distinct from an actual body moving, a change of action or an offside decision.
A later difference in the rows above is not proof that this comparison alone caused it.

[Exact arithmetic on the recorded inputs](sensitivity-score.py) put each affected compressed front anchor exactly on its limit.
The floating error at the branch never exceeded 7.11e-15 m.
The three small changes together switched the test from off to on in 60 cases and from on to off in 48.
All 108 actions were still called support.
The target difference lay within 0.01 mm of 1.4 m in 107 cases.
The other case was [Away 9 at 4.40 s, plans exchanged, 9877009](edge-ref-swap-9877009.json).
He was close enough to stand still under the wider instruction.
The other target was 11.79 cm from his position.
This is explained by the [near-edge calculation]($REPO/src/eleven/decisions.ts:535).

At 1 mm only one of the 36 first changes matched this defect.
Larger inputs can make another real request move first.
Both the original and shared turf versions also showed the branch fault in all 18 development comparisons under small changes.
The issue is in a tactical calculation, independent of that particular turf update.

## Decision

Require a fix to preserve actual checks for a genuinely changed line or additional forward displacement.
It must remove the spurious switch at equality in both orientations and with exchanged plans.
Do not require a controller to erase all sensitivity to a real change in the ball position.
Use the stored [raw scores and exceptions](sensitivity-score.json) to compare changes in event order and the time to separation, keeping the same denominators.
The [recorder](sensitivity.mjs) and [branch observer](edge-read.mjs) use Node 24 and refuse to overwrite their evidence.
The Python check can be run without a new simulation using `python3 -B sensitivity-score.py` here with the original sibling audit archive.
