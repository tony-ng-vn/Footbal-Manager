# Development check

The [forecast comparison](forecast.md) uses the full-pitch source at `8667a19e28fb907eed5966f78d9a73d415ee8819`.
It predates later changes to the estimated release time and restart rules.
Each estimate uses exactly the same original players and proposed pass.
No forecast is applied to the match.

On 78501000 through 78501031, both sides against each pressing instruction produced 128 minutes of adaptive play.
Every observed match matched the corresponding unobserved match.
Repeating with nine openings per batch instead of sixteen produced an identical [trace and method record](results/frozen.json).
The two runs together took 174.26 seconds, including 171.36 child CPU seconds on a single low-priority worker.
The peak child process used 351 MiB.
An earlier development attempt was stopped before any output when a test exposed a rounding issue with constant differences.
The corrected variance check was reviewed before starting this run.

| Press | Requests | Scored | Short error | Long error | Combined error | Combined changed start |
|---|---:|---:|---:|---:|---:|---:|
| 0.64 | 662 | 661 | 11.82 cm | 16.18 cm | 9.77 cm | 4 |
| 0.86 | 616 | 615 | 12.94 cm | 17.21 cm | 10.43 cm | 3 |

These are development observations only.
The examples in the report use the first smaller and first larger error with Combined versus Short on a lane with a paired rival currently within 4 m for each press setting.
Search by ascending development seed, team, tick and player order.
Retain only positions for the paired rivals, the observed ball and the original aim.
Verify all predicted and measured gaps against the scoring code.
The choices are illustrative.
They do not contribute to validation or confirmation.
