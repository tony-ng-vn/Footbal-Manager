# Testing the frozen receiver in 3v3

**Keep independent attention available for experiments and leave the game default alone.**
The learned player looked around often and changed how it moved.
Neither opponent profile showed a clear gain over both controls.
The [decision rule](protocol.md) was committed at 5364711 before the trial.
There was no new training or model selection.

## What moved

The primary outcome is open-play direct receptions by the candidate team per minute.
Each row covers 512 team-minutes across both colours.
A direct reception requires control within two seconds and a first touch at least two metres from the strike without another player interrupting the pass.
We counted games with zero attempts.
Later pass opportunities can change with movement, so attempts are context, not a fixed denominator.

| Opponent | Gaze | Receptions per minute | Receptions / attempts | Turnovers | Shots | Goals | Turns per player-minute | Ball stale or missing |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Ordinary | Torso | 1.260 | 645 / 2728 | 1938 | 1291 | 267 | 0 | 10.44% |
| Ordinary | Track | 1.256 | 643 / 2861 | 1894 | 1208 | 247 | 0.003 | 10.37% |
| Ordinary | Learned | 1.262 | 646 / 2810 | 1975 | 1261 | 235 | 8.70 | 10.52% |
| Unfamiliar | Torso | 1.393 | 713 / 2856 | 2010 | 1352 | 262 | 0 | 10.21% |
| Unfamiliar | Track | 1.307 | 669 / 2884 | 1993 | 1397 | 250 | 0.003 | 10.23% |
| Unfamiliar | Learned | 1.348 | 690 / 2893 | 2008 | 1393 | 253 | 8.98 | 10.31% |

The unfamiliar opponent preferred 9 m of support range and a cover depth of 0.62 instead of 7 m and 0.42.
The candidate used the ordinary profile throughout.
A turn starts when achieved gaze reaches 60 degrees away from the torso and can only count again after returning within 30 degrees.
This measures movement of the available sight line, including large tracking movements.
It does not count whole-body turns or establish what the player learned from each look.
Ball information is stale when the last sighting is older than the current observation.
The referee supplies the public restart spot.
Both measures include all players on the candidate side throughout the minute.

## Paired differences

Positive values mean more events with the learned policy.
We averaged both side differences per opening, then used 256 independent seeds for each normal 95% interval.
The counts in the last column are openings with more, equal or fewer direct receptions.

| Opponent | Compared with | Extra receptions per minute | Extra turnovers per minute | More / equal / fewer |
| --- | --- | ---: | ---: | ---: |
| Ordinary | Torso | +0.002 [-0.111, +0.115] | +0.072 [-0.122, +0.266] | 102 / 46 / 108 |
| Ordinary | Track | +0.006 [-0.104, +0.116] | +0.158 [-0.013, +0.329] | 103 / 55 / 98 |
| Unfamiliar | Torso | -0.045 [-0.160, +0.070] | -0.004 [-0.180, +0.172] | 109 / 52 / 95 |
| Unfamiliar | Track | +0.041 [-0.063, +0.145] | +0.029 [-0.136, +0.194] | 106 / 63 / 87 |

All four reception intervals include zero.
The data still allow useful gains or losses, including a possible turnover cost against ordinary opposition.
The [eight development openings](results/pilot.json) gave +0.438 receptions per minute against the torso.
That early result did not hold up on fresh seeds.

This test isolated gaze with the existing 3v3 actions and vision.
The [2v1 improvement](../anticipation/README.md) also depended on moving to the ball and cushioning the first touch.
Only the frozen gaze choice travelled here.
The adapter approximates a passer and a marker from local estimates and discards the remaining players for the model.
The real player can use all perceived runners.
We did not measure individual post-reception retention here or test an 11v11 side.

## One changed run

In the [seed 42 replay](README.md#inspect-the-trained-player-in-a-match), away #8 makes the first different movement request at tick 111, or 5.55 s.
Both versions see the ball and want to open a passing lane for #9.
The ball, players and boots are still identical.
The destinations differ by 2.73 m.
The player has not moved that distance.

The learned turn kept teammate #7 in view two ticks longer.
The same teammate is still in both memories at the decision, last seen 0.95 s ago for the learner and 1.05 s ago for the tracker.
The [support rule](../../../src/small-match/team.ts) ignores runners unseen for one second.
Swapping only #7's observation age reproduces the other destination in each direction, even with the estimated positions and velocities held fixed.
The learner's fresher position estimate was 1.69 m from the true position, compared with 1.31 m for tracking.
Time since a sighting is an imperfect measure of its reliability.

Changing the assigned team on the same seed gives a different case.
Home #8 first changes a chase target by only 0.0065 m at 10.15 s.
This example establishes a route from looking to moving and says nothing about the value of the new run.

I repeated this diagnostic across the eight development openings in both colours after the main test.
Run `bash research/receiver-scanning/integration/reproduce.sh inspect SEED` for each seed from 56300000 to 56300007.
All 16 assignments produced a different motor request and six first destinations differed by over one metre.
For three first decisions, swapping one runner's age in both directions was enough to reproduce the alternative request.
All three were defensive cover decisions, although the gaze policy was offered only during support or receiving.
On 56300006 the ages crossed the cutoff at 0.95 and 1.30 seconds.
On 56300000 and 56300002 both observations were under 0.2 seconds old.
The hard cutoff cannot explain all the changes.
These are exploratory first differences from 32 replayed development games, without new outcome tests.

Before another training run, test how uncertainty should influence support and defensive cover.
Compare the existing age cutoff with a gradual reduction in influence using identical private observations.
Check whether the resulting runs still respond to genuinely new information and avoid trusting stale tracks.
Keep the motion and contacts identical across policies.

## Reproduce

From the repository root with Bash, Git history for d79c6bc and Node 24.13, run the following commands.

```bash
source cloud/env.sh
bash research/receiver-scanning/integration/reproduce.sh check
```

The script uses a temporary export of the original game, runner and audit at d79c6bc.
It uses the research code from this checkout.
The [ordinary](results/ordinary.json) and [unfamiliar](results/unfamiliar.json) summaries include SHA-256 digests of all paired records.
The raw rows stay in `artifacts/scanning/integration/`.
The script compares the three summaries byte for byte.

- Development used 56300000-56300007 for 40 one-minute games.
- Ordinary opposition used 56310000-56310255 for 1280 games, sharing the identical ordinary control across colours.
- Unfamiliar opposition used 56320000-56320255 for 1536 games because the control must swap sides too.
- One low-priority CPU worker on an M4 Pro took 112.2 and 133.1 seconds for the two final panels.
  The measurement command took 246.3 seconds elapsed and 245.0 CPU seconds including setup.
  No GPU or cloud compute was used.

The [audit](../../small-match/evaluation/README.md) reported no errors.
It flagged rapid contacts in 1275 ordinary and 1533 unfamiliar games, concentrated contacts in 227 and 295, and long restart waits in 26 and 19.
There was also one stall warning and one repeat-strike warning in the unfamiliar panel.
All games stayed in the analysis.
Several contacts within 100 ms can reflect a trapped ball.
Avoid interpreting contact counts as independent receiving attempts.
