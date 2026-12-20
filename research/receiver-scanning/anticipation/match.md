# Is the early cue available in 3v3?

The alignment of the passer and ball strongly predicts direction in the 2v1.
Concealing it removed most of the gain.
Before recommending that cue, measure its availability and accuracy with the match's existing vision, occlusion and moving ball.
This is a diagnostic on unchanged replays, with no new steering or training.

## Plan before collecting data

Use the inspector at 4cf477e, 200 one-minute matches from 56200000 through 56200199, and one low-priority CPU worker.
Use seed 42 for tests, outside this sample.
For each observer, generate candidate directions from their recorded belief for every teammate with a current sighting when the ball also has age zero.
A restart spot is public and counts as known.
Compare the direction from the teammate to the ball with the teammate's measured body facing.
Exclude stale tracks and degenerate pairs at the same point.
Produce forecasts without any action, intended receiver, event, future frame or hidden coordinates.

Only the scorer identifies a pass strike, its author and the observation ticks.
Use the last tick at least 200 ms before contact, and separately 500 ms.
Treat both other teammates as observers.
This gives two opportunities per strike even if neither sees the passer.
Do not assume that either teammate was the intended target.
Use the actual motion from contact to the second frame strictly afterwards, 50 to 100 ms later, as the direction to predict.
Exclude a strike if an intervening contact, exit or restart makes the outgoing direction ambiguous, the ball travels under 10 cm or the sample crosses a restart or recording boundary.
Separate restarts from live play.
Report exclusions.

The primary diagnostic is the share of eligible live observer opportunities with a joint sighting and line error within 10 degrees at 200 ms.
That tolerance corresponds to about 1.4 m sideways at eight metres.
Also report coverage, accuracy conditional on coverage, a tighter two-degree check and a paired comparison against body facing.
Use approximate 95% intervals clustered by match, counting both observers and all repeated passes together within each independent seed.
Treat the other conditions as exploratory.
An aligned view alone cannot identify when the kick will happen or establish a retention improvement.

## What was available

There were 3006 strikes with the action pass.
The [recorded counts](results/match-cues.json) exclude 503 interrupted trajectories and 24 shorter than 10 cm.
None crossed a sample boundary.
The same 1722 live and 757 restart passes qualified at both lookbacks.
The two time points reuse the same matches.

| Phase and lead | Both currently known | Line within 10 degrees per opportunity | Line within 10 degrees given both | Facing within 10 degrees given both | Line within 2 degrees given both |
| --- | ---: | ---: | ---: | ---: | ---: |
| Live, 200 ms | 3149 / 3444 | 64.37% | 70.40% | 49.03% | 20.55% |
| Live, 500 ms | 3050 / 3444 | 36.09% | 40.75% | 32.56% | 7.90% |
| Restart, 200 ms | 1475 / 1514 | 97.42% | 100.00% | 92.88% | 92.95% |
| Restart, 500 ms | 1469 / 1514 | 75.43% | 77.74% | 89.79% | 3.20% |

On the primary live check the line was both available and within ten degrees 2217 times out of 3444 opportunities, or 64.37% [62.18, 66.56].
There were 295 missing joint sightings and 932 visible but inaccurate cues.
Among joint sightings the line beat facing by 21.37 percentage points [18.69, 24.05].
Half a second before restarts, facing beat the line by 12.05 points [9.45, 14.65].
The same visual cue can be useful in one phase and misleading in another.

Ratios pool observer opportunities.
For uncertainty, each match contributes its numerator minus the pooled rate times its denominator.
Divide those residuals by the mean denominator across matches and use the standard error of their mean.
The [scorer](match-cues.ts) pairs the two directions on the same sightings.
Perfect agreement in one cell gives no information here about the rate of rare misses outside this sample.

## What this changes

In live play, the measured direction was far less reliable than in the aligned drill, even with frequent joint visibility.
Keep several plausible meeting points open and refresh the estimate as the passer moves and the ball departs.
A usable picture half a second ago can be misleading at contact.
A player cannot schedule a glance by the scorer's knowledge of time to impact.
Use only observable motion to decide whether another look at the ball could change the intended touch.

The inspector uses the match's existing body-directed vision, obstacles and public restart spot.
It supplies precise positions and facing when seen.
It does not use the trained 2v1 gaze policy.
The result describes two off-ball teammates per eligible strike, including teammates far from the path.
It cannot measure success for intended recipients, the value of changing gaze, or the direction of a ball after an intervening touch.
Do not apply the 34.6-fold result to matches.

## Reproduction

Use the [study setup](README.md#reproduce), including the simulator history at 4cf477e.
Run `run_receiver_study bash "$sub/match.sh" check` to regenerate the observations and compare the report byte for byte.
The first run with the final exclusions took 24.6 seconds on one low-priority CPU worker on the M4 Pro under Node 24.13.
Seed 42 produced identical physical frames and events through both the ordinary and observed match paths.
The scorer left its input unchanged.
A test on the initial scorer caught omitted goal-frame impacts and contacts simultaneous with a strike.
Accounting for both excluded eleven additional live strikes before reporting these figures.
