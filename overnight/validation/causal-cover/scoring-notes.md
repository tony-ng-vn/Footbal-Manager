# Development scoring notes

The same criteria in round 7 apply without changing thresholds.
Evaluate the first two ticks after each cue as well as the cue itself.
Never pool early, confirmed and pass windows.
For a release, require an actual pass strike, a fresh roll and a new request with the earlier moving-ball cue suppressed in its paired control.
The pass calculation stops before a new touch.
A gain in closeness to a passing ball is not automatically a positive interception.
Early and pass windows of less than 0.50 s are censored too.
Mark a partial observation as evidence of a request only, when it contains one.
No right-censored metric receives credit.

Use two independent comparisons.
Changing support can improve distance without requiring that one update improves distance.
Only call the latter a direct advantage when withholding it worsens the chosen distance.
For conservative attribution require measurable change at the same decision relative to the preceding request and the paired control, an active request, matched body separation and a gain over continuing, a stationary request and a fixed spot.
Use the actual previous target and facing, never prior vocabulary.
If a distance cannot be defined at an interior lane projection in either arm, leave it missing.
An already occupied lane cannot earn new entry credit.
Save the raw distances even for failures.
Report the signed influence on a potential lane separately from the ball.
Tests may use constructed states to isolate failures.
They are not extra football opportunities.
