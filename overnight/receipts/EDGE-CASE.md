# An invisible change makes the requested run jump by 1.4 metres

[Seed 83167, tick 29](edge-ref-base-83167.json) is a repeatable input, 1.45 seconds into a match.
Away 9 has kicked to start the game.
The ball travels at about 14.95 m/s and the nearest boot is 1.118 m away.
Repeat the same state and move only the ball's position 0.000000041 m sideways, without changing velocity.
That is a stress test in a copy of the match, never a game mechanic.
The same player, Away 7, now receives a target 1.4 m away from the original target.
His body has not moved between the two observations.

## Suspected cause

[Team shape calculation]($REPO/src/eleven/decisions.ts:477) compresses forward players into the space up to one metre short of their perceived line.
[The next comparison]($REPO/src/eleven/decisions.ts:485) treats being beyond this point as a reason to check the run, changing the [requested tolerance]($REPO/src/eleven/decisions.ts:441) from 2 m to 0.6 m before [choosing a destination]($REPO/src/eleven/decisions.ts:533).
The laws and the referee have no part in this comparison.

For this player, depth and front are the same value.
The width of the pitch does not enter the arithmetic.
Let H be the half length, d the depth, s the displacement from the ball and tactical line, and L the observed offside line.
Here the unconstrained request is d H + s, the available room R is L - 1 - s, and 0 < R < d H.
The compressed position is d H + s - d (H - R / d).
That equals L - 1 exactly for both inputs.
The signed residual from the actual code was -3.55e-15 m on the first and +3.55e-15 m on the second.
The two reasons and two destinations differ despite precisely the same mathematical case.
This is separate from the handling of roles with additional offsets and the real possibility of excess when the available space is already negative.

## Measured scope before the new comparison

Over all six original openings and three small changes each (41 nm either way and 10 micrometres one way), the first target change larger than a centimetre came from this same transition.
All 18 had depth equal to front, a change in the check and a residual no greater than 7.11e-15 m in magnitude.
The 1 mm test had other visible differences and is a separate control.
Matching a case of the bug is not evidence of a beneficial match outcome.

The [method](sensitivity-plan.md) was recorded before the perturbation.
The [test](sensitivity.mjs) verifies exact unperturbed repeats, checks a copied frame and tracks point, action, ball and body differences separately.
The [branch trace](edge-read.mjs) compares events and frame hashes with the first run, then reads the arithmetic from the same game.
No match code on disk was edited.
The original six tests use the reference configuration and seeds 83167 and 2201 through 2205.
From the review checkout run a copy of these scripts in an empty folder with Node 24 and the shared limiter.
Use arguments ref base 83167 for the first script, then the same arguments for the second.
Run each first with an unchanged checkout.
Do not write over the stored material.
