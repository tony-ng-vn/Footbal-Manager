# Reading the shooting study

This is an offline comparison on a local export. No Git worktree, game asset, shared source, live configuration, C4.2 output or turf parameter was edited. The only source substitutions at module load are enumerated at the top of the local study.mjs. To check the local source with Git, verify-source.py requires ROOT set to the source repo. The export includes only the files needed here plus relevant instructions and prior decisions. See [source-check.txt](source-check.txt) for the verification snapshot.

## Geometry and profiles

The capacity is hypothetical and applied to the designated number nine alone. Match the same seeds and assign each capacity to every situation. Team 0 attacks right and team 1 attacks left. The 22 players use their squad brains starting with empty observation history. Regulation pitch, offsides on, no restart, 20 Hz decisions, 120 Hz motor and contact. Starting formation is the reference opening apart from the number nine and opposing goalkeeper. The intent is to isolate a finishing lane rather than recreate a normal defensive block. Both teams use their own roster and plan. Peripheral and lead settings are real roster differences. The game has no native per-player strength attribute. Team order, direction and opponent are confounded. Repeated mirrors are not independent observations of real players.

| State | Player to ball (m) | Initial run (m/s) | Ball along shooting direction (m/s) |
|---|---:|---:|---:|
| Set | 1.40 | 0 | 0 |
| Tight | 0.82 | 0 | 0 |
| Jog | 1.50 | 2 | 0 |
| Rushed | 1.03 | 4 | 0 |
| Incoming | 1.35 | 0 | -1.6 |
| Rolling away | 1.62 | 2.5 | 1.5 |

Each state has 64 setups. Start 10, 14, 18 or 24 m from the line, either central or 5 m wide, on either flank against a centered or displaced keeper. Distance is longitudinal at the start. For oblique starts actual range is longer. The shooter starts aligned with the outer target offered by the timed shot policy. At long range the native target is closer to the middle. A research value hook prioritizes this shot among eligible options only. It does not override perception, line of travel, support, timing or real strikes. The ordinary subset still starts from the same designed geometry with that hook disabled.

## Metrics and limitations

- A request means positive shoot intent before the first physical event. Count the first contact only. If it is a compliant touch or a carry, it stays a failed shooting opportunity. Actual boot speed is the achieved motor swing at impact, not body speed or an anatomical foot track. Launch is the solver's outgoing speed in the contact event. Player velocity is never added twice.
- Minimum windup comes from 50 ms of alignment and plant followed by 60 m/s per second from zero. Measured time to full speed is conditional on reaching it. Contact delay starts at the first shooting command. Continuing an earlier carry can start that clock with nonzero swing. The fixed 12 m/s risk forecast in the decision score is a separate assumption and was not lifted.
- The unopposed continuation starts at the end of the same physics substep as the strike. It calls the existing ball step with empty player lists, preserving dry surface, drag, spin, frame and whole-ball boundary. Window includes the first partial step. Once contact occurs, we never use this counterfactual to steer the real keeper.
- Margin is the maximum over future ball samples of flight time from the end of the impact step minus main's acceleration-limited arrival estimate for the keeper at that instant. Include the goal crossing. Use 0.61 m optimistic body-to-ball reach. A negative margin means behind under this estimate. Positive leaves time in principle. The estimate ignores turn, attention, reaction and intermittent support. Main models a ground boot and has no separate diving or hand reach in this contact path. Actual first keeper contacts use the match event stream and need not be retained saves. A direct goal requires an actual crossing before any subsequent contact. Other contacts remain separate. No conclusion about unrelated passes, conversion rates in natural matches or target goalkeeper speed follows.
- Counts describe a deterministic design. Use [summary.csv](summary.csv) for capacity by group and the local all.csv for raw pairs. Times in the latter are seconds. In the summary they are milliseconds. Paired delta medians need not equal differences between marginal medians. A blank means unavailable.
