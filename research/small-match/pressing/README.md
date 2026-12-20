# Visible cover after losing the ball

The [registered plan](protocol.md) at `cdb0978` fixes the panels, controls and outcome definitions.
The 3v3 simulator is `4cf477e4c002f33519d969471191f8025826baa2`.
The policy and continuation runner were frozen at `667ea97942c3bb65ef106948c7238d28f335c8f8`.
Only this directory belongs to the study.

## Scoring correction before completing transfer

A review of that runner found a pass can leave after the change of control but before the next 20 Hz decision.
The plan scores the direct reception inside the window.
A synthetic 2.5 m forward reception counted under the [shared audit](../evaluation/events.ts) but initially failed the [window test](pressing.test.ts).
The original branch event list omitted the earlier strike.
We stopped transfer after 225 of 512 fixtures without inspecting their outcomes.
We had already inspected the diagnostic, validation and primary summaries.

Carry only a pending opponent pass and its touches across the exact event-count boundary into [scoring](window.ts).
Never send these events to a controller or count an earlier shot.
Keep the policy, seeds, windows, measurements and decision rule frozen.
Rerun all four panels, compare every previously written row, disclose changes and do not use any inspected opening for another selection.
