# Where did the new passing options come from?

This is a diagnostic follow-up to [the receiving pilot](../README.md).
Its aggregate results and examples are already known.
The pilot changed attention to everyone at once.
An update about defenders could change which teammates qualify even with the same teammate locations.
Alternatively, looking away from teammates could drop recent records.

Use the same 32 physical paths, first eligible receivers and private observations at 50 and 250 ms.
Recreate the reference path only, with the receiving glance as an observer.
Require the exact trace, every fixture digest and identical receivers, times and fresh ball positions.
Check both original candidate lists against the pilot.
Do not change an intention or run another policy in the match.

## Isolate the observations

For each snapshot, call the original kick chooser in isolation with four sets of records.
Hold the actor and ball fixed.
Combine teammate records from either view with opponent records from either view.
Keep the positions, ages and velocities of each group together.
Use the ordinary scoring callback to record which teammates qualify before pass ranking.
Check that replacing both groups recovers the glance list.
Check that switching opponents alone never changes eligibility when the offside test is disabled.
Skip interpretation if a source, frame, endpoint or control fails.

For each outlet gained or lost, record which update reproduces the change.

* Only the teammate update works alone.
* Only the defender update works alone.
* Both updates are required.
* Either update works on its own.

Also count when the original lists agree on a player's eligibility but an isolated update changes it.
Separate newly fresh teammates from those fresh in both views or available through memory.
For changes involving defenders, check whether the chooser could estimate a line in both views.
Use the original reader, which needs two recent opponents to estimate one.

## Check each gain and loss

After the decisions, repeat the eligibility tests using the current physical positions.
Check distance separately so an option under two metres from the ball does not count as beyond the line.
Report the two pressing instructions separately and keep counts by opening.
Count a player once per snapshot, even if that player appears again at another time.

The positions only describe that instant.
A real pass would be judged at the strike.
These checks cannot establish which sighting caused a kick or whether a pass would succeed.
Do not train or select a controller.

Use development seeds 78700000 through 78700007 again on one low-priority worker.
Allow five minutes for one recount.
Use no new starts or validation data.
