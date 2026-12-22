# What the two return clips show

Suggested caption for the viewer

> In both trials B's camera captures the first position of the redirected ball at 0.60 s.
> With immediate delivery B starts a kick at 0.65 s and touches the ball at 1.21345 s.
> With a 50 ms delivery lag only one position has arrived by the decision deadline.
> Giving B another decision lets the controller see both positions, but it now judges the strike too late.

The two paths are called return-Right-active and return-Right-lag in [the archive](replay/clips.jsonl.gz).
The first camera opening for B is fixed for this pair.
A physically deflects the ball at 0.559649294 s in all eight tests.
No scenario encodes the impact time for B.
The 50 ms is one observation transport interval in this model.
No human latency or learned decision rule was measured.

## External deadline only

| B's last allowed tick | Zero transport lag | 50 ms transport lag |
| --- | --- | --- |
| 12 at 0.60 s | One position, window closes | No positions, window closes |
| 13 at 0.65 s, registered | Starts at 13 and contacts at 1.213448 s | One position, window closes |
| 14 at 0.70 s | Same strike | Declines as too late at 14 |
| 15 at 0.75 s | Same strike | Same decline at 14 |

The lagged trial at tick 13 ends because the external window closes on a wait.
That observation alone cannot tell us what the policy would decide later.
With either extension the same two positions captured at 0.60 and 0.65 s arrive at 0.65 and 0.70 s.
The measured local ball velocity is the same in both choices.
The gait test passes in both cases.
The estimated offset changes from -43.662 to -93.599 ms.
The second estimate fails the existing decision rule before a request can reach the motor.
A forced late command would answer a different question and was not run.
No B contact occurs on the non-launch paths.
The closest B landmark stays 111.980 mm clear on each.
Support at a B hit is inapplicable for those paths.
The zero-lag launch passes both support screens, with 0.099 mm same-material motion through contact and 1.310 mm over the longer span.
Its 169.015 m/s^2 toe braking is a warning about the physical execution.
None of these extra deadlines contribute a validation draw.

The [predeclared supplemental test](deadline-plan.md), [eight outcomes](deadline.json) and [console log](deadline.txt) keep the comparison separate.
The [repeat on the final archive](deadline-verified.json) matches every original row.
The standalone deadline command substitutes only the B counter's stop comparison in its own process.
Both tick-13 results must equal the registered clip frames, trajectories, contacts and observations.
A's complete poses, choices and initial strike must be identical for all eight.
No source is replaced on disk, the policy is unchanged and the recording and score still end at two seconds.
