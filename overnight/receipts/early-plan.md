# Which way can the player prepare to leave?

The [turn diagnostic](turn-plan.md) uses the later choice as a retrospective reference.
That direction is unknown to a runner receiving the ball.
Giving it to the runner would remove much of the task.

Use the original 128 archived receptions in turn-score.py.
Report the 98 clear episodes and all episodes separately.
These are previous deliveries that the player actually reached.
Do not infer how many missed ones a changed approach could recover.
The first request to line up a carry is the primary label.
Include the first attempt to line up a pass and the first requested strikes separately.
Do not hide missing labels.
No new trajectories or outcomes enter this diagnostic.

At the last private reading 0.60, 0.40, 0.20 and 0.00 s before the last decision preceding the real touch, compare a small set of guesses.
Labels must not be read by these functions.
Score absolute wrapped direction error for the existing facing, its current requested heading, the ray pointing from the known field location to the attacking goal, and the estimated direction of ball motion when that observation exists.
Also report whether a player had a fresh sighting, asked to receive or saw a recent rival.
An aim carried in an existing command at the time is an extra diagnostic if present.
The player's known team and direction fix the attacking end on all these opening segments.
Use the existing turn limit to estimate the closest yaw the player could reach by the final pre-touch decision tick under a constant desired exit.
A turn made on this guess must not assume the later position of the player or ball.
Measure how far it would move the nominal boot from its actual unbent position if only the heading changed, and from the actual ball in that frame.
A large displacement is reason to test a new approach, not to rotate the torso in the displayed replay.
Use only the archived observation, known pitch and tactical direction in any prospective feature.
Do not confuse an opponent in the full field with an observed one.
Mirror the coordinates to verify the sign.
Include severe wrong guesses, pass comparisons, delays when the angle changes sharply, labels later abandoned, overlapping player identities and exact example times.
Do not count earlier orientation as successful contact or causal evidence.
For a live counterfactual, hold the original decision inputs up to a prospective trigger and recompute everything after it.
Use an existing alternative if it already turns the player.
Read the newest references in ../SOURCES.md.
