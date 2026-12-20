# One minute of football, from first sight to full time

Can both teams keep playing without help when a kick goes wrong, possession changes or the ball leaves the pitch?
Can an observer tell what changed from the player's request to the contact and the subsequent outcome?
These are integration tests for an experimental match.
No scoreline, pass quota or preferred winning team enters anyone's decisions.

## Separate openings

Development, profiling and browser checks use seeds 1 through 1999.
Team training and evaluation use disjoint subsets documented in that study.
Use 1 through 12 for the first shared diagnostic panel.
The game clock includes placing the ball at a recorded restart and waiting for a player to take it.
The ball changes location discontinuously only on an explicit placement.
Require an actual contact to resume.

After freezing the integrated controller and motor, evaluate every seed from 5100 through 5163.
Alternate the side with the opening kickoff by seed parity.
Run the same seed twice with fresh player memories and compare the full replay.
Summarize the 64 first plays, counting an opening only once.
Log a failure even if a retry works.
Keep the first panel if anything changes.
Only after fixing a material defect use 6100 through 6163 for a fresh confirmation and name the change.
No tuning against the held-out panel.

## Evidence

Use the independent evaluation protocol for physical and event validity, inactivity, possession and fast uncontested deliveries.
Require all minutes to pass the engineering screens to claim a clean panel.
Report the worst dead ball and live waits as well as typical values.
A tie or zero goals is valid.
Check that both sides make meaningful attempts across the panel.
Report counts of games with passes, shots, player-to-player transfers, turnovers, restarts and goals.
Inspect the first examples of a quick pass, an incomplete pass and a goal if present.
Separate a player's aim, a physical strike, a teammate touching the ball and the teammate retaining control.
Mark any post-hoc measures as exploratory.
Avoid describing an observed interaction as learned intelligence without an independent matched comparison.

## Timing

Estimate the cost of generating an inspectable minute and running the complete audit on this machine.
Use one low-priority worker, record other load, warm up and report the median and range across five runs of the same 12 seeds.
Time browser startup and replay separately where practical.
Use a separate profile to locate expensive work.
Accept a speed comparison only after matching output and alternating implementations under comparable conditions.
No time threshold changes the simulated clock.
