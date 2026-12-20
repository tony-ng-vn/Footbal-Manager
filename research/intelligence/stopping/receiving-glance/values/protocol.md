# Why did the player prefer a pass or a carry?

The [first kick comparison](../choice/README.md) found five switches to passing and one to carrying.
All six involved a target already available in both lists.
Did the pass look safer, or did the carry become less attractive?
We expect at least one switch to favour a pass because a carry loses value, even if that pass itself looks no better.

## Compare scores on the same paths

This is a diagnostic on known development results.
Use all 90 opportunities on the same 32 paths, 78700000 through 78700007, with one low-priority CPU worker and a five-minute limit per run.
Do not try a new policy or generate a new opponent.
Keep the same [window, eligibility and earlier intention checks](../choice/protocol.md).
Score the 49 matched choices, keep the 40 without a choice and the earlier split visible.
Report both pressing levels and keep the per-opening breakdown.

After the reference fixture ends, repeat each private ranking with a recorder in a disposable copy of the archived chooser.
Capture the terms immediately after it computes utility.
Never recompute another policy or reveal the physical outcome to the chooser.
Record the exact order of all candidates, including shots, short and long carries and passes that lose.
Replay the unchanged chooser first and verify identical actions, targets, aim, swing and candidate order in the recorded comparison.
Require the same first maximum as the native chooser, the published choice and observation files and the original path digests.

## Measure the difference

Use the native utility units.
For every matched choice keep the best pass and best carry on each side, including cases where the chosen kick stays the same.
Keep missing alternatives separate.
Report any changes in the best recipient and the best carry direction or length.
Do not compare scores for different targets as if they described the same pass.

For the six known action switches, follow the actual pass target in both rankings.
Compare that same pass with the best available carry under each view.
Keep a change in the identity or stride of the best carry visible.
Report both the pass score change and the carry score change.
The pass advantage is the pass score minus the best carry score.
Check that its change equals the change in benefit difference, minus the changes in preparation cost difference and route penalty difference.
Use full precision for selection and round only in presentation.

The squad callback supplies the actual benefit of a pass.
A generic pass score that the callback ignores contributes nothing.
Preparation time is the player's estimate before the approach.
The route penalty uses defenders projected to that estimated time.
The terms can move together, especially if the best carry changes.
They describe how the existing ranking changed, without proving which defender, motion or term caused a later strike.
Do not select a controller or claim improved timing or generalization.
