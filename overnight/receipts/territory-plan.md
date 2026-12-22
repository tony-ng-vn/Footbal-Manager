# Where is the ball getting stuck?

The historical 48-match comparison exposed a reversal in shots and box visits.
The scorer already counts first teammate arrivals in the last third, but it cannot distinguish a pass into that zone from the eighth lateral pass there.
We have seen those aggregate outcomes.
Use an exploratory analysis to separate access to midfield from progression after the ball is there.
Do not open any more seeds.
The game is fixed at Joint on the reviewed base.

## Measurement

Use all open-play passes launched in the middle third.
Exclude the first physical contact after a restart and any self contact as a successful reception.
Follow every release until the first physical arrival, a stoppage, the half or four seconds, whichever comes first.
For each pass, record the distance to the target goal line before and after the first contact.
Call an arrival clean only if the unique first next physical actor is a different teammate and no opponent makes simultaneous contact at release.
The footballer need not keep the ball.
Include all failed or contested releases in the attempt count.
Count first teammate arrivals in the final third, first teammate arrivals at least five metres forward, and first teammate arrivals at least five metres back.
Compare both absolute counts and the share of all midfield attempts.
Use signed pitch length in the direction of attack with no change of orientation mid-pass.
Check the event method against the totals in the shot map and validate two halves in every file.

## Comparisons

Show the 000 and 001 counts in the historical six seeds.
Repeat using all four paired starting formations and roles.
Count pairs where the group with more shots also completed more midfield passes into the final third, and where it had a larger fraction making that crossing per attempt.
Use 48 game records as 24 pairs on six seeds, never 24 independent starts.
Separate signed pass direction from attacking third entry.
Check whether differences persist in three matched launch bands, each one ninth of the pitch in length.
Compare at equal starting position weights using only populated bands.
Report counts so small samples remain obvious.
Replay the same calculation on the fresh comparison using identical pairs of changed starting instructions within each panel.
Keep the last four seeds labelled separately.
Do not adjust selection or add thresholds in response to the results.

## Reference, with different event conventions

Use the two Metrica event files already checked in the arrival study.
Game 1 home attacks towards increasing X in period 1 and Game 2 the opposite.
Verify direction from the average shot positions in all eight team halves.
Count only named passes to a different teammate with a measured end, excluding set pieces, clearances, headers, goal kicks and passes beyond four seconds.
For the reference comparison use the proportion among these passes that enter the last third.
Never divide by simulated attempts when comparing with named real passes.
Report the same fraction among in-game first arrivals.
Look for robustness to rounding both endpoints to the precision of the tagged event file before reclassifying both samples.
These are descriptive rates in two particular games.
They cannot identify a direct tactical cause or true real-world completion.
Retain a failed check with the correction if any accounting rule breaks.
