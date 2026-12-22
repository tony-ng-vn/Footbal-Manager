# Does an accidental instruction change a real player's movement?

**Sometimes.**
[The earlier example](EDGE-CASE.md) was a change in the requested destination.
The game does not teleport the runner there.
We took each naturally occurring false check in the opening minute, replayed the original and compared one alternate instruction over the next 50 ms only.
No ball started at a different position.
[The protocol](motor-edge-plan.md) defined these checks before the runs.
The [motor probe](motor-edge.mjs) measured counterfactual single steps on copies with all 22 players and their actual gaits.
The [independent arithmetic audit](motor-edge-audit.py) used the unrounded identity on binary inputs, including the role and team changes.
The cases counted here are live, unmodified support requests from the two front roles with positive, restricted room.
They exclude restart instructions, offers that took precedence, and real overruns.

## Two ordinary examples

- At 2.10 s in 83167, Away 7 is already going 5.995 m/s.
  The destination changes by 1.4 m.
  He moves 29.993 cm either way.
  Position, boot position and heading are exactly the same at the next decision.
- At 33.90 s in 2205, Home 9 moves at only 0.450 m/s.
  The destination changes by 73.12 cm.
  His body moves 3.56 cm under the false instruction and 0.94 cm under the ordinary one.
  His speed vectors differ by 0.900 m/s at the very next decision.
  His heading is unchanged.
  This is the largest positional difference in the six development openings.

At a 9 m/s squared acceleration limit, opposite acceleration during six 120 Hz substeps permits two free runners to separate by 2 times 9 times (1 + 2 + 3 + 4 + 5 + 6) divided by 120 squared.
The resulting 26.25 mm agrees with the observed maximum.
The [movement function]($REPO/src/small-match/movement.ts:32) explains the difference.
It often requests the same limited speed on long runs, but gives a different braking command near the destination.

## Counts from natural play

| Configuration | Minutes | False instructions | Consecutive groups | Changes over 1 mm | Changes over 5 mm | Heading changes over 0.1 radian | Pre-contact boot changes over 5 mm | Another body changes over 1 mm |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Development | 6 | 1376 | 1004 | 734 | 594 | 164 | 960 | 7 |
| Original | 12 | 2893 | 2083 | 1666 | 1428 | 321 | 2141 | 25 |
| Ends reversed | 12 | 2622 | 1840 | 1528 | 1255 | 332 | 1935 | 19 |
| Plans exchanged | 12 | 2940 | 2132 | 1747 | 1477 | 348 | 2181 | 18 |

In the 36 reserved openings the calculation was wrong on 8,455 player commands over 8,145 decision times.
There were 6,055 uninterrupted groups of these commands, 1,602 of them longer than a single frame.
A fresh replay began from the original state for each player command, so adding the 4,160 displacements over 5 mm would be meaningless.
In 473 of the 6,328 destination differences above a metre the change to the player's body position was below 1e-12 m.
In 62 of the 8,455 single changes **another** player moved by over 1 mm via the ordinary collision calculation.
The boot in this count is the effective match boot after the motor, before ankle and post constraints.
No counterfactual shoe has been credited with a hit.

[Audit results](motor-edge-audit.json) contain input hashes and examples.
Every instrumented stream matched the corresponding uninstrumented control.
All reconstructed ordinary next states matched the actual game for all 22 players.
The six development forks repeated exactly.
This isolates a symptom worth fixing even before considering later tactical outcomes.
It is a one-tick test in 42 short passages, not an estimate of a season effect.

To reproduce, copy motor-edge.mjs and motor-edge-audit.py to an empty directory.
Use Node 24 in the clean reviewed checkout with the single process limiter.
Run the JavaScript file with arguments `control base 83167`, then `fork base 83167` and `repeat base 83167`.
Run the same control and fork for 2201 to 2205.
For each of base, flip and swap, run control and fork for 9877000 to 9877011 in groups of six.
Run `python3 -B motor-edge-audit.py` on the completed files.
Files refuse overwrites.
