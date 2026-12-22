# Does the route around a rolling ball cost the next touch?

Recorded before new data on 22 December 2026.
The reviewed base is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Only the assigned checkout and this folder may change.
Use one admitted command at a time, under 38 seconds per batch and 175 CPU seconds including checks.
The launcher caps each admitted job at 36 wall seconds and 35 soft CPU seconds and charges an extra 0.16 CPU seconds per job.
Stop before 12:14:47 UTC, 95 minutes from assignment.
Use the headless match, a 20 Hz decision and the existing six 120 Hz steps.
No rendering, uploads or new dependencies.

## Question and isolation

First verify the six receipt sets from 83167 and 2201 through 2205, their 128 contacts and the original measurement on 127 complete trajectories.
Check the hold return using the existing 18 pairs only.
Distinguish a mixed velocity estimate after impact, a short moving target, a change of aim, loss of sight, pressure, an expended swing and failure of the body to execute.
For each get-behind carry count the circular step separately from the sideways step.
The latter already leads the moving ball.
Test whether the circular step uses the current point when the player could instead start to move with the ball.
Do not change hold, incoming play, sensing, roster, chooser, swing, law, time, contact, speed or ball physics.
Change only the body target while approaching an already chosen carry after felt contact.
Do not trigger anything on a predicted receipt.
Only the test harness can nominate a player and arm the option at the first decision after a real reception.
Require private cues inside the mechanism, including felt contact and a current ball.
Test an unchanged stationary ball, covered ball, challenge, loss of sight, absent touch and a defended turn.
Never give the player a label or the answer.
Preserve identical requests up to receipt, initial impulse, opponents and private state through the fork.
Re-run disagreements from the same match, including the same hidden state and private history.
Keep short command records and exact physical events, including any next block or later loss.

## Unit and rules before opening a panel

Use every commanded pass strike before the release cutoff.
Report failed or disputed first contacts, restarts, other receivers, missing responses and out-of-range deliveries separately in the ledger.
The primary pair is a live pass followed within three seconds by a single physical touch or strike by a different teammate, with no intervening player or break.
Include passive first contacts.
Use actual recipient, irrespective of name in the passer's aim.
The primary short group has 8 to 16 m of displacement and mean speed 6 to 14 m/s inclusive.
Keep first kicks after a restart separate.
Report both arms' eligibility, intersection and all unmatched, including plays where the mechanism declines.
Run matched forks on the short group and preserve every release in both columns even when ineligible and unchanged.
Do not pool related repetitions as independent games or infer a target from Metrica.

After the exact reception watch four seconds up to the whistle, including substeps in order.
Record first retouch, first opposing touch, strike with an active positive request, control and time to the next contact after a strike.
Keep an unresolved category.
An opponent can get a foot in before a recovery or block a good-looking strike.
Score team retention at four seconds only with a teammate control or commanded strike after receipt backed by a later own-team control, commanded strike, or proximity still held at the end (last physical actor on that team, within 0.85 m and relative speed under 1.6 m/s), or a goal for us.
Do not give credit for a last outgoing kick still in flight or for an opponent last on the ball.
A same-player valid continuation also requires team retention and a commanded strike by that recipient before a rival acts, with a pass to a different teammate at least 2 m away who controls or strikes it, a carry followed by a separate touch by that same player and a control or further commanded strike, or a scored goal.
Require a real separation in time (at least 0.10 s) for a further carry touch and no other player in between.
Record contested recoveries and direct results separately.
Measure loss when the opposing side takes the next commanded strike or receives the break before ours, and count any opposing commanded strike, opposition control, out against us or goal against us through four seconds as danger, even after our earlier strike.
Keep every new danger and later loss irrespective of averages.
Repeat the danger observation to seven seconds from release, including any blocks, and report rapid opponent touches within 0.25 s of our strike.
Do not award possession for going first.

Score player travel, ball travel, direction and maximum separation over six checks at +0.2 through +1.2 s and at native frames on ALL matched pairs.
Record missing or interrupted windows without dropping them.
Reproduce the earlier joint two-metre and 1.5 m test, and require an intact follow-on for a useful moving result.
Also count a controlled escape as a valid follow-on with positive displacement of ball and body together at least 1 m, remaining within 1.5 m through this window, no intervening other player or release and better nearest-rival clearance at the end than at the start.
A lone moving player fails.
Track stationary retained turns (under 1 m, at least 45 degrees net facing change, still near at all checks) and delivered passes separately.
Describe pressure at receipt and at actual changes, including unseen threats.
Use a changed plan and reversed ends as separate checks.
Adoption requires extra valid continuations and useful movement or escapes in fresh reference and changed settings, no fall in team retention, no lost stationary turns, no extra immediate losses or new danger cases in selection or withheld, and clean isolation and negative checks.
A new giveaway vetoes adoption even if the totals improve.
Low exposure cannot establish safety.
Default stays off pending review regardless.

## Stages

Use 83167 Away 2 at 251.14825044318403 s, Away 6 at 59.62887780339854 s and the earlier Away 6 blocked pass as controls.
Keep actual failed cases.
Start with one moving reference correction and use measured failure to decide on a revision or a harder challenge.
Complete at least three such rounds after the first trial.
Reserve 9892000-9892099 for development and 9892200-9892299 for selection.
Use successive starts in predeclared blocks, tracking launch counts and CPU.
For selection prefer fewer new dangers, then fewer losses of valid actions, then more gained valid actions and finally the simplest rule on a tie.
If all rules fail, freeze one for diagnosis only.
Lock the exact scoring code, controller, sample and reviewed engine before opening any 9892500-9892599 withheld starts.
Reserve the remainder of 9892000-9892999 unused unless a later diagnostic is documented in advance.
Do not retune after validation.

## Implementation detail before the first live intervention

Use actual live source and arrival groups (equal times within 1e-9 seconds).
A time group with a break or another foot is ambiguous.
A wind-down without a positive commanded aim is tabulated and cannot score a pass or a deliberate follow-on.
The outgoing touch must be after the shared reception, even when that reception was a powered strike.
Record touches in the same decision interval after receipt on both sides.
A passing first contact by the nominated recipient counts as incoming, never as a new action caused by the test.
Use the first commanded act of that player before a rival takes an action, requiring no intervening teammate or opponent touch for a direct result.
A fresh control by the receiver after 0.2 s does not count as a new deliberate action.
To confirm a carry require a separate physical retouch at least 0.10 s later with control at or after it or a new strike by the same player.
For strict retention require a control or commanded act on our last spell after any rival touch.
Also require a later confirming own action or end proximity, and after the last powered strike require subsequent control or end proximity.
This conservatively leaves passes still in flight unresolved.
Use the last complete 120 Hz sample at or before +4 s for end proximity, declining it for a more recent touch.
An intervening whistle ends the sequence.
A goal for us counts as retained.
An out or infringement by us (the event records the last or offending team) or opposing goal is adverse.
An earned restart is tracked but cannot by itself establish retained live play.
Track loss to an earlier opponent control separately from the commanded-strike comparison.
Exclude release or another player through +1.2 s from useful movement, retain those outcomes in all other measures.
Use 20 Hz interpolation for the six checks and all native decision frames in that interval for the proximity guard.
Measure the stationary turn between those same endpoints.
The intervention can apply to multiple unpowered carry approach requests within the first continuous felt-touch interval only.
Shut it off at the first loss of that cue, a spent swing or a restart.
The first attempt is the same quarter-second moving reference already applied on a straight step, now used only while circling.
Use the three original controls and the first six new 45 s openings 9892000 through 9892005, with the seven-second tail.

## Second comparison after the first developmental panel

The circular reference changed 10 of 20 pairs.
Both extra retained plays had less than a centimetre of paired difference in receiver travel or a slight decrease (see raw pairs for exact values).
One new danger came after a faster completed pass.
The two clinical archetypes start with a direct carry and a line step.
For the next comparison leave the circular step untouched.
When an unpowered straight step behind a moving ball aims farther back than nominal ball contact, keep the existing roll prediction and use that contact distance (0.40 m boot offset plus 0.21 m centre gap).
Do not alter the 0.40 m target after alignment or any swing.
This is a diagnostic of the 0.84 m preparation offset, not a fitted distance.
Compare against stock on the same 20 plus the next six 45 s starts, 9892006-9892011.
Inspect the original three plays alongside this panel.
