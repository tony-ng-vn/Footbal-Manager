# After a completed pass, do receiver and ball move together?

The first comparison concerned the run toward the incoming ball.
Here the question starts after the ball arrives.
[Link and Hoernig](https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0179953) distinguish momentary action, longer possession and control.
We can compare a short passage of common movement using both the tracking data and the game.
It will not prove possession, control, intentional touches, named anatomy or a successful dribble.

## Protocol fixed before opening the next second

Use every record selected in the [space study](space-notes.md), including both anonymized Metrica matches and the original, reversed ends and exchanged plans in the first five minutes of the same six simulations.
Match each record to its original player and clock.
Require the same verified files and stored simulation event digests.
Use Metrica game 1 and 83167 as pilots and keep any failure in the notes.
Require tests on a stationary pair, a departing ball, a player and ball going in opposite directions, human and simulation clocks, dropout and a mirrored, translated positive control.

Use a common clock 0.2, 0.4, 0.6, 0.8, 1.0 and 1.2 seconds after receipt.
Use linear interpolation of observed samples, retaining native samples as a sensitivity test.
Use the annotated end frame or physical time of first teammate contact.
Report missing positions, a half crossing, a change of period and inaccessible recording tails separately.
A missing player should not become a convenient negative or be replaced with the closest.
Require reliable positions, time, plausible path increments and no restart.
The primary denominator is the original selected receptions, including missing results in the uncertainty interval.
Do not exclude subsequent losses or early passes merely for being different outcomes.
Log a separate unrestricted clip classification and a subset without an intervening shot, pass, stoppage or known turnover through 1.2 seconds.
On the match side use the next other player's touch or a pass or shot strike by the receiver.
Report where event attribution is incomplete.
Keep these definitions separate from the geometry.

For the common second between +0.2 s and +1.2 s require that at all six instants the same receiver and the ball are at most 1.5 m apart in horizontal projection.
Require net movement at least 2 m for both, with positive dot product of those displacements.
A nearby player standing after a trap should fail this movement test while remaining an example of closeness.
Keep single conditions as separate counts.
Check tight and loose limits (1 and 2 m, and 1 and 3 m of movement), clocks shifted by 80 ms and every available native sample in between.
Flag an opponent or another teammate closer to the ball during the segment.
Report clean failures with and without a close rival, pressure at release, pace before arrival, recorded early discharge, and a negative control that breaks the receiver identity.
Check for tracking that appears interpolated and for ball path jumps.
The thresholds are engineering choices, not measured standards.
A claim of a direction must survive paired thresholds, game 2, both tactical changes and a case mix check by approach speed.
Report disagreements as uncertainty and preserve the first clean example of each outcome regardless of its sign.
No population inference or model tuning.

Do not store individual real player paths for distribution.
Use the existing local data and project tools only, without any new packages.
Keep the total below 90 CPU seconds in admitted jobs below 35 seconds each.
The result should distinguish an arrival, a common run, and a team keeping the next action.

## Operational definitions before the pilots

Use adjacent native increments of up to 14 m/s for the player and 45 m/s for the horizontal ball on the post-contact path.
Report rejected motion separately.
Flag a ball chord if the maximum residual from joining its timed endpoints is under 0.01 m over a full second.
Report the same calculation after excluding those chords.
Use an alternative recipient who at receipt is the next closest of the original receiver's teammates other than the receiver.
Keep that person fixed even if another becomes closer or the ball is passed to that player.
This control is a density check, not a claim that the real ball should be at any random player's foot.
Flag when ANY observed third party is closer during the run and separately if one of the opponents is.
A known turnover here means any logged loss or recovery or a different player touching the match ball.
The real labels cannot resolve unrecorded deflections.
Report each real game, the six simulations by fixture, and the combined rates with release space over or under 4 m and pre-arrival running pace under 1, 1 to under 3 or 3 and above.
Use stratum counts and compare both systems only on shared cells.
Check a tighter matching by 8 to under 12 m and 12 through 16 m as well.
Without at least five in both estimates call a cell sparse.

## Pilot feedback before the remaining openings

Both readers matched the old selections in game 1 and seed 83167.
In game 1, 55 of the 107 complete passages without an intervening recorded event never exceeded a 12 cm horizontal gap at the six instants.
This is a player centre track, not a marker for either boot.
We have no independent guarantee that ball and player coordinates were measured separately at all these instants.
The 75 of 229 common movement observations against 1 of 17 in one simulated start therefore require another control.

Preserve the tests above and add a comparison that ignores ball location entirely after contact.
In the cases without an intervening recorded event ask how often the original receiver moved at least 2 m over the same second.
Show this also at 1 m and 3 m and for all receptions regardless of the next event.
In the same records check ball and player displacements ending within 5 cm of each other as vectors.
This last test is diagnostic only.

Separately, use the tempo study's six ninety-minute starts per variant and 60 tagged StatsBomb games.
Keep the original receipt and next-action definitions.
Use the same 8 to 16 m and 6 to 14 m/s filter and screen timestamp inconsistencies over 0.01 s.
For a same-recipient pass or shot after 1.2 to 2.4 seconds, compare net movement of the ball from receipt to release per elapsed second, cut at 2 m/s and also report the median.
Report who qualifies and the full distribution of release timing, including losses, absence of a follow-up and earlier releases.
Split at 1.8 seconds and check a broader 0.8 to 3.0 s window for uneven tactical mix.
The event method does not tell whether the ball was actually a foot away.
Use it to challenge or support the direction of the player-only result, without inferring a physical defect.
