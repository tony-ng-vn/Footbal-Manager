# A running player can still change the pass

[Protocol](protocol.md) | [Pilot results](pilot.json) | [Motor](motor.ts)

This is a development probe of physical opportunity, with no fitting.
Each of 400 openings faces the same five possible defenders, for 2,000 plays.
The player starts moving immediately.
A cue 100 ms later requests a change that begins 100 ms after that.
Every request goes through the same body motion, boot, impact and control rules.

## How much time remains?

The mean time from cue to the original strike was 347 ms.
In 1,980 plays the new movement target arrived before contact, with 250 ms left on average among these plays.
The first possible swing speed increment was another 50 ms later and reached 1,815 plays.
A sustained brake prevented the first contact by the passer in 1,890 plays.
The smallest observed lead for a successful stop was 26.52 ms between target delivery and the original strike.
The largest lead that still failed was 24.92 ms.
These are sample extremes for a specific simulated approach.
There is no hardcoded lock time.

## What the motor changes

Send a desired adjustment every decision tick.
An empty request means straight, normal strength and no brake.
Each command waits in a queue.
To steer, the passer tries to get behind the new pass line while facing the ball.
The existing movement and turning limits determine the actual path.
A return to straight still requires moving back onto the line.
A brake targets the current position and leaves the prepared kick armed if momentum carries the foot into contact.
The swing changes by up to 0.5 m/s per elapsed 50 ms tick in this test.
The effective boot model has no plant foot or articulated swing.
The delays and rate limits are research assumptions.

A separate sweep used 100 more openings, 17 angles from -0.08 through 0.08 radians and both cue times.
With a 0.04 radian request the mean actual turn was 0.0253 radians at opening and 0.0225 after 100 ms.
All 3,400 trials produced a pass.
One late response was flat and one was slightly nonmonotone.
On seed 3000566 only about 5.5 ms remained after the command arrived.
Increasing the request from 0.04 to 0.08 then reduced the outgoing angle by about 0.000008 radians.

## Where the gains came from

The frozen timing policy from Experiment 002 completed 1,480 passes.
It used the same openings with a different start rule.
Each fixed adjustment below starts moving immediately.
A clean reception has no defender touch.
The [direct reception check](../audit/audit.ts) also requires the receiver to be the second contact and at least 0.32 m estimated horizontal distance from the defender's centre.
This is a sensitivity test for the single boot, with no claim that a real collision was missed.

| Request | Received | Gained | Lost | Clean | Direct | Defender control | Loose |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Stock | 1457 | 0 | 0 | 1301 | 1088 | 386 | 129 |
| 8 m/s | 1448 | 98 | 107 | 1253 | 1040 | 458 | 81 |
| 10 m/s | 1454 | 83 | 86 | 1349 | 1126 | 327 | 176 |
| -0.04 radians | 1553 | 216 | 120 | 1305 | 1085 | 269 | 148 |
| +0.04 radians | 1552 | 232 | 137 | 1315 | 1089 | 258 | 161 |
| Brake for 100 ms | 1387 | 102 | 172 | 1220 | 1018 | 451 | 135 |

Both fixed turns increased reception but most of the net gain disappeared when defender touches were excluded.
The stronger swing increased clean receptions at the cost of more loose balls.

## What another observation could buy

These are offline ceilings for the six actions at a matched delivery time.
For each opening, the common choice maximizes successes across its five defenders.
The observed choice may differ only where exact pass-frame sighting histories differ by the cue.
Hindsight picks independently for each defender.
Each row optimizes its own criterion.
No acting policy sees these outcomes.

| Criterion | Common | Observed | Hindsight |
| --- | ---: | ---: | ---: |
| Received | 1725 | 1794 | 1859 |
| Clean | 1413 | 1418 | 1449 |
| Direct | 1210 | 1210 | 1210 |

The 69 extra possible receptions shrank to five for clean reception and zero under the direct check.
With a 250 ms cue and 100 ms delay the corresponding differences were 95, eight and zero.
On 100 new longer openings crossed with five defenders at the original 100 ms cue and delay the gaps were 12, one and zero.
These bounds support testing small steering adjustments against strong fixed controls.
They offer little evidence for improving direct passes through extra sightings in this drill.

| Delay after 100 ms cue | Commands arriving before original kick | Sustained brakes avoiding first contact | Common | Observed |
| --- | ---: | ---: | ---: | ---: |
| 50 ms | 2000 | 2000 | 1747 | 1831 |
| 100 ms | 1980 | 1890 | 1725 | 1794 |
| 150 ms | 1815 | 1740 | 1712 | 1777 |
| 200 ms | 1705 | 1620 | 1699 | 1758 |
| 250 ms | 1515 | 1410 | 1675 | 1726 |

When the same observed history had to use one command across unknown 100, 150 and 200 ms delays, the observed ceiling fell from 5,329 to 5,306 of 6,000 plays.
The lower ceiling excludes advance knowledge of the delay.
The same 400 openings were reused.
No random movement errors were added.

## Reproduce

From the repository root in Bash with Node 24 or newer, run the following commands.
The full probe used one low-priority Node process for 95,400 physical plays in 29.83 seconds on an Apple M4 Pro with Node 26.15.0.
Resident memory at the end was 147.93 MiB.
Timing varies with other work.
The small probe accepts `--smoke` and skips the angle sweep.

```bash
source cloud/env.sh
dir=research/intelligence/experiment-003/execution
node --test "$dir/motor.test.ts"
node "$dir/probe.ts" | cmp "$dir/pilot.json" -
```
