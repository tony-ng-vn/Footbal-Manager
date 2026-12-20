# One timing disagreement in 329 pass requests

The [pilot](protocol.md) covered eight openings, each with both side assignments and two pressing instructions.
It ran for 21.24 seconds on one low-priority CPU worker with Node 24.13.0 on macOS arm64.
All 32 observed minutes matched the unobserved replays, including decisions, official calls and coach adjustments.
All 32 match digests were distinct.
The kickoff side and the seeded variation by side and role slot stayed fixed across the squad swap.
The variation does not follow a particular player between sides.

| Measure | Press 0.64 | Press 0.86 |
|---|---:|---:|
| Eligible requests | 164 | 165 |
| At least one paired rival | 164 | 164 |
| Rival observations paired across three times | 899 | 917 |
| Changed release inputs with Long | 144 | 150 |
| Delays with Long / Short / Still | 13 / 13 / 9 | 7 / 8 / 6 |
| Different starts with Long vs Short | 0 | 1 |
| Openings with different starts | 0 | 1 |
| Different starts with Still vs Short | 4 | 2 |
| More than three rival tracks | 163 | 164 |
| Aim farther than 13 m | 73 | 72 |

Only one timing choice changed, below the requirement of two different openings for each pressing instruction.
Even if that change helped, the largest possible gain here would be zero of 164 and one of 165 eligible decisions respectively.
The scorer was fitted on 3v3 and almost every observation here exceeded its rival count range.
Defer physical interventions.
No evidence about completed passes follows from the disagreement alone.

## Projected lane clearance

Each number is the mean absolute error in metres at 250 ms, based on 164 paired requests per instruction.
No paired forecast was interrupted.
One request without a paired rival remains in the timing counts.

| Estimate | Press 0.64 | Press 0.86 | Capped at 4 m, 0.64 | Capped at 4 m, 0.86 |
|---|---:|---:|---:|---:|
| Short, 50 ms | 0.1235 | 0.1220 | 0.1046 | 0.0984 |
| Long, 200 ms | 0.1699 | 0.1596 | 0.1427 | 0.1290 |
| Still | 0.2604 | 0.2869 | 0.1929 | 0.2030 |

At 33.75 s in opening 78500007, away-8 tracked five rivals and could pair three.
Long predicted a 0.964 m gap and would start.
Short predicted 0.881 m and would wait.
The actual gap at 34 s was 0.879 m.
The positions concern the same three rivals relative to the original proposed lane.

The eight openings are development evidence.
The next test should keep the recent estimate and ask whether an earlier location can reveal acceleration.
Use new openings and freeze the analysis before validation.

## Reproduce

Use [the recorded command](protocol.md#run-the-pilot) at revision `0486d1e449535fefc6924b20330f8bbcfc3932c6`.
The observer and the data collection code are identical to the initial run.
Review added a guard for eight records and specified the exact Node version.
An independent run of the updated script in 21.00 seconds matched every byte.
The SHA-256 digest of `observations.jsonl` was `1706a43dad0b893b75e249ac96ba3f36ad1ed458876472d1ff30caabecb3eb98`.
