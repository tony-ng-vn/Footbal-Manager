# Did the receiver see the same opponent earlier?

A different set of freshly visible players can reflect a loss, a new opponent or the return of someone seen before.
The [delay replay](../delay/README.md) measured when the set first differed from the usual gaze.
Here we compare the same player by identity with immediate access to an inside glance and after waiting 250 ms.
We expect at least one earlier sighting of a rival who was out of view at the start.
The timing outcomes are already known, including the one large change of target.
We cannot use them as new evidence of a general timing advantage.

## Keep the paths comparable

Use the [original pilot](../protocol.md) and [delayed approaches](../delay/protocol.md) with their exact recorded hashes.
Keep all 90 opportunities on the 32 existing one-minute fixtures, seeds 78700000 through 78700007, both assignments of sides and press 0.64 and 0.86.
The fixtures use 356cf8e and one unfamiliar opposing squad with fixed instructions.
Repeat the delay replay with one passive reader on each of the two 4d02730 receiver paths.
Check every usual frame against the original digest and verify the full delay evidence, including all 180 branch outcomes and command histories.
Read private views from the existing observer after it verifies them against the live path.
Only the two original policies control those paths.
The readers and any further comparisons cannot affect play.

For each receiver compare through the earliest of the following limits.

- Include the first new kick choice with either access rule.
- Include the first different movement command relative to the usual receiver on either path.
  The destination, facing and swing affect the next observation.
- Include only the final live decision on each path.
  Use the earliest of the three, preserving the event ordering and three-second deadline.

Thus the view informing a choice or changed command counts.
A sighting arriving with a closing event does not count.
Keep an empty interval if no new sighting can arrive.
Check the copied commands against the usual movement through the common interval except at a recorded split.
Check shoulder requests and any first choices inside it against the verified delay replay.
Do not interpret later histories as sharing a physical path.

## Separate earlier sightings from gains and losses

Record the initial private status of every other player as fresh, remembered or missing.
Use the roster only to enumerate identities for reporting.
A remembered position has positive age.
A missing track need not mean the player was never seen.
Record when each player is freshly seen after the start at 50 ms resolution.
Use the first such observation for timing and keep later observations to check how motion was estimated.
Treat a fresh observation at the start separately from a first update.

The primary count is among opponents who were out of view at the start, including remembered opponents.
Count the same opponent as earlier only if both versions see them by the common limit and immediate access sees them first.
Report later and tied times alongside this count.
Count observations exclusive to either version and observations on neither separately, with no assigned time for missing sightings.
Keep a separate count for players already fresh at the start and repeat for teammates as a check on changes outside the opposition.
Show the eight openings and two pressures separately.
Count both player records and affected opportunities, since a receiver can see one player earlier and another later in the same approach.
Repeated players and approaches in the same opening are dependent.

For earlier opponents, check whether a different track survives at the limit.
Separate changed presence or age from equal age with different estimated motion, using the [existing sensor comparison](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/windows/history.ts).
An earlier sighting can become irrelevant after both players look again.
Compare the recorded pass requests, strikes and intended teammates from both paths, including missed passes.
Retain cases with no new choice or no earlier sighting.
Show the largest timing change and an unchanged pass without selecting cases for estimation.

## Check the first decision separately

When both versions make their first new kick choice at the same live tick on common inputs with a fresh ball, reproduce each native choice.
Hold the waiting receiver's ball, teammates, run estimates and scoring rules fixed.
Replace only the rival tracks for initially out-of-view opponents seen by both but seen earlier with immediate access.
Use the entire track held by the immediate receiver at choice time, including any later updates.
Also compare swapping every other rival and swapping all rivals.
Keep missing tracks missing in their source view.
Preserve native ordering, and verify the empty and complete replacements.
Count changes of action, teammate and kick separately.
These replacements test the information still held at choice time.
They do not isolate the first observation from later updates.
A synthetic private view is a diagnostic of the recorded decision.
It cannot show that a particular opponent caused a different pass in play.

## Limits

Use one low-priority worker and pilot the first opening before running all eight.
Stop on a mismatch or if the command exceeds 15 minutes.
Use no new starts, controller selection, training or changes to gameplay.
The [original coverage limit](../delay/protocol.md#coverage-known-before-the-restricted-replay) still applies.
This is an explanation of existing development outcomes.
