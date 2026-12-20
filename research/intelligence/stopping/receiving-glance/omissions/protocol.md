# Did an early sighting matter in live play?

The [same-opponent review](../sightings/README.md) found 137 earlier sightings of an initially hidden rival.
Most differences had gone by the last comparable observation.
A brief sighting could still have changed movement, memory or the next decision.
Here we remove specific updates while leaving the receiver free to look and act.
The results describe these recorded situations only.
We already know the two original outcomes and the striking change of target in case 57.

## Fix the questions before replay

Use all 90 development opportunities from the same 32 fixtures.
The eight openings are seeds 78700000 through 78700007, one unfamiliar opposing squad, both sides and both press settings (0.64 and 0.86).
Check the exact published hashes of the previous approaches and sightings.
Keep the 356cf8e match and the single 4d02730 receiver from the [pilot](../protocol.md).
Replay each receiver with early access from kickoff.
Confirm the original active choices, requests, physical events and response before trying any removal.

Use the previous [common observation limit](../sightings/protocol.md) to fix three schedules outside the player.
Each starts one tick after the trigger.
A tick takes 50 ms.
An opponent with a fresh observation on the trigger is never included.

1. The primary comparison concerns the same initially hidden opponent seen by both paths, first with early access.
   Withhold every visible update of that opponent strictly before the first update on the waiting path.
   Accept an actual sighting on that tick or later.
2. Separately withhold updates of initially hidden opponents seen only with early access through the common limit, including its final tick.
   These players might still have become visible later on either path.
3. Withhold both groups together to check whether the remaining group could have substituted for the missing information.

The first group occurs in 54 approaches and the second in 24, with seven overlaps.
Nineteen have neither.
Reuse the identical control for an empty schedule.
When only one group is present, its removal also gives the combined result.
Run each distinct removal once per approach.
Repeated comparisons share the same opening and cannot count as independent matches.

## Change only the evidence

On the chosen receiver alone, skip writing the visible runner to the sensor's own memory on scheduled ticks.
The runner remains present and can block the sight of another player or the ball.
Preserve old readings, native ageing, estimation of speed on reacquisition and expiry.
Leave the glance, ball, teammates, player abilities, opponent instructions and physical constraints alone.
A missing update never inserts an observation from the other path.
The player cannot read the schedule.
The schedule is retrospective because it uses times already measured on both paths.
It cannot serve as a playable policy.

Check actual withheld updates against a separate native visibility calculation on the current inputs and gaze.
Record which ones were dropped and when a genuine update next arrived while the opportunity remained live.
Watch the same inputs with a separate copy of the decision maker and require identical private views and commands.
Verify the full physical and event history from kickoff through the first change to the movement target, facing or swing.
Keep an exact comparison of the receiver and all other decisions until the first withheld update.
After a changed movement instruction, let play develop on its own.
Check actual observations on that path independently of what either reference saw.

Use the [original event ordering](../execution/protocol.md).
The command on the tick delivering a closing event arrives too late.
Reject a withheld update after the branch's last live command, including during follow-up.
If an opportunity closes before a scheduled removal ends, rerun with the schedule capped at its last live command and require the same history through that closing event.
Do not count a closing observation as a reacquisition.

## Report both missed and completed actions

Compare early access with each removal, by opening and press.
Record the first new choice, the first positive pass request, the first pass strike before closure and a direct reception under the [pilot definition](../protocol.md).
Keep opportunities with no pass and count gains and losses separately.
For paired requests show earlier, tied and later.
Separate strikes with the same known intended teammate from changed and unknown targets.
Show response differences in milliseconds without treating a tiny change in physical contact as a different decision tick.
Retain the recorded last command, stop reason, intended recipient, first movement change and any surviving differences.
Compare opponent records for presence, age and estimated motion on the last common physical observation.
Include the view at a movement split and stop at the last live command shared by both paths if that comes first.
The same opponent can be visible again and still have a different estimated velocity.
Show situations with relevant rivals separately so empty schedules cannot dilute changes.

We expect removing earlier sightings alone to have little effect on requests to the same teammate.
In case 57, removing the rival seen only with early access could change the first choice even if removing all four earlier rivals leaves it intact.
Check this explicitly without selecting a subgroup by observed outcome.
A different pass, or an earlier strike that never reaches a teammate, cannot by itself establish better passing.
There is no fresh coverage test, statistical inference or controller selection.

Pilot the first opening.
Use one low-priority worker with a 15-minute limit per run and stop on a verification mismatch.
No new starts, training or gameplay changes.
