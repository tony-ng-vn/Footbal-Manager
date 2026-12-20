# Did the original choice survive to contact?

The [observation comparison](../windows/README.md) held the decision time fixed.
Five carries became passes and one pass became a carry when only the opponent records changed.
We want to know whether those choices also appear when the complete receiving policy operates in play.
We expect at least one of those five passes to fail to reach a strike as the original choice.
All outcomes and the six switches are already known.

## Keep every opportunity

Use only the [pilot](../protocol.md) and [first choice](../choice/protocol.md) development paths.
Keep all 90 situations from openings 78700000 through 78700007, two presses and both sides.
Use one low-priority CPU worker and at most ten minutes per replay.
Keep the 40 without a new usual choice and the one earlier split separate from the 49 matched situations.
Do not use the later defending, sensing or recording changes on the integration branch.

Read the actual match input to each receiver at every decision from kickoff.
Use the matching archived player and team to observe each path in a separate controller.
Require exact agreement of private observations and returned intentions.
Check the original fixture hashes, delivered event batches, pass requests and outcomes against the saved trace.
For each matched situation, check all physical inputs and events through the original first choice.
Require every movement command before that choice to agree, then check the updated player's choice against its shadow.
No observer output may influence the players, match or physics.

## Keep the clocks separate

Use the same three-second window as the pilot.
Process delivered events before any new intention.
Track the first new commitment on each path independently.
Report a missing, earlier or later choice even if the player later returns to the original plan.
Compare action and intended teammate first.
Check aim, requested swing and eligible teammates separately.
The full policy can also change teammate memory and the estimate of the ball.

Identify a kick by the native controller's original choice, even if the player makes a fresh choice for the same teammate.
Keep every positive swing request and record any gap.
A strike in a batch delivered on tick k belongs to the command on tick k minus one, including at the boundary.
Check contact against the command in force and flag any residual swing or earlier powered request.
Report when the first choice is still in force, when a later choice takes over and when there is no qualifying strike.
Keep simultaneous contacts, interventions, other strikes, stoppages and timeouts visible.
A positive request alone does not establish contact.

Report cases by opening and pressing level.
Check both gains and losses, including the command leading to a different kick.
Do not count decisions as independent matches.
Identity at contact describes the command in force.
It cannot establish which movement created the entire impulse, who eventually received the ball or whether one defender sighting caused a better outcome.
This audit does not change a policy, choose a new controller or re-evaluate the timing rule.
