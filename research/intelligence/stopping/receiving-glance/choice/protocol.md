# Did a different view of the defenders change the next kick choice?

The [pilot](../README.md) already measured requests, strikes and receptions.
The [four-way comparison](../options/README.md) showed that opponents' locations could change the offside estimate.
Candidates counted before the ball arrived might no longer matter when the receiver can actually choose a kick.
This is an explanatory follow-up on the same data.

## Keep every opportunity

Use development openings 78700000 through 78700007 on the same reference paths.
Check the original trace and every reference digest.
Keep all 90 opportunities, both assignments of sides and the two fixed pressing levels.
Do not run a different match policy or select a controller.
Use one low-priority CPU worker for at most five minutes per recount.

After each trigger, find the first new kick commitment made by the original receiver.
End at the first stoppage, contact or control by another player, powered strike or three seconds, just as in [the pilot](https://github.com/tony-ng-vn/Footbal-Manager/blob/bf0c97a3dd3973a97a81ff9147a65a680b9a9cfb/research/intelligence/stopping/receiving-glance/outcome.ts).
Include the choice at the three-second boundary if it is still open.
An own passive touch does not close the opportunity.
Process the delivered events before the choice at the same tick.
Do not treat reusing an earlier commitment or approaching an old target as a new choice.
Count opportunities without a new choice and separate cases with stale or missing observations of the ball.
Lock the first choice before inspecting either view of the ball.
Do not replace it with a later choice.

## Change one input to a real choice

Feed a separate copy of the original controller the same inputs from kickoff.
Require exact agreement with each private view, decision and intention.
Read the new commitment from that copy after the decision.
Keep each player's own assessment of teammate runs, the original scoring callback, team plan and player settings.
Copy the run estimates at that tick before the player sees anything else.
Replay the ordinary chooser privately on the original observations and require the exact chosen kick.
Only compare when both observers have the same fresh ball position.
Keep the original observer, ball, teammate records and run memory fixed.
Substitute just the opponent records from the inside glance on this same path.
Use the ordinary chooser again and never send its answer to the motor.

Record gains and losses of eligible teammates, changes of action, receiver or requested aim and swing.
Identify each pass target from the scoring callback.
Compare physical requests without using the wording of the intention.
A changed target does not imply a different action.
Require exact agreement of the two original intentions from the trigger through the tick before the choice for the primary comparison.
Keep cases in which earlier intentions already differed separate.
If the earlier intentions differ, the private comparison can describe a common input but cannot explain a later branch decision.

## Interpret the result

Keep pressing levels and opening groups separate.
Report new passing choices alongside lost ones.
For each candidate requiring a defender update at 250 ms, check eligibility again at the choice and record any selection.
Keep the 24 opponent-only gains separate from the seven that required updates about both teams.
Use that label only after the decision and only if the choice was at or after 250 ms.
Report actual strikes separately for all 23 recorded situations with defender-related gains at 250 ms, including those without a fresh choice.
The question concerns the original player's ranking.
The glance observer might decide to support, chase or reuse a commitment at this instant.
Any new data would require its own allocation.
No controller change follows from this small, already inspected sample.
