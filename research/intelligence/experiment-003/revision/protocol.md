# Why did more updates lose receptions?

The original controller repeats its choice every 50 ms after 250 ms using the opening velocity and only the latest velocity.
It reuses values learned for a single change at 250 ms.
Compared with looking once at 250 ms, this cost 57 receptions on the now exposed 8,000 primary openings.
The goal is to separate information loss from a lack of remaining control.
Do not retune the original checkpoint.

## Diagnosis

Use the exposed primary openings only to describe when the effect appeared.
Record requested movement switches separately from changes of plan and actual contact changes.
Count elapsed time from the real kick to sustained reception.
Compare cumulative receptions within 2, 3 and 4 seconds of the kick, and by the original six-second trial deadline, on every start.
This changes scoring only.
It cannot identify the right match reward.

Use fresh pilot openings 3800000-3800199 and all five original run durations.
Fix the learned first two commands, including its real 250 ms update.
Compare keeping that plan with all five alternative third commands at 300 ms and separately at 450 ms.
The first allows time to move.
The second is the first tick at which ending a 400 ms run can be seen.
Only the offline analysis knows this schedule.
On identical opening and 250 ms histories, count the best common third command.
Then let it split on visible histories up to the later cue.
Also give the unconstrained hindsight bound and count altered contacts.
Keep trials where the ball was already gone.
Optimize total and clean receptions separately, with no selection of a new deadline.

## Isolate memory

The matched update, repeated latest-only update and repeated update remembering all earlier velocity bins share the original opening forecast, actions, command times and lag.
At each tick after 250 ms estimate response weights by counts of matching sequences in the same 4,000 practice openings plus one observation per response.
Preserve earlier evidence on an unseen continuation by retaining the last matching prefix.
For a first observation outside the training support use the uniform prior.
The first update must be exactly the same for all three versions.
Use no future cues or fitted labels beyond the frozen model.
Check implementation on the original validation set.
If history changes physical contacts, freeze the counts and compare it with both controls on 3810000-3813999 under the original mix and 3820000-3821999 under the odd durations.
Require a paired gain above one percentage point over repeated latest-only decisions, lower 95 percent limit above zero, no regression against the single update and consistent transfer before recommending extra history.
Otherwise report the limitation.
This is a memory ablation and cannot validate the approximation of reusing an opening value model after further actions.
