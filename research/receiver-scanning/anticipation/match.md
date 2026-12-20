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
