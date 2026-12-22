# Does predicted crossing distance select a useful launch?

Use the first legal drive with a predicted toe centre within the combined radii between 0.55 s minus and plus eight original physics steps.
Estimate travel by the existing roll from two delayed XY images and own motion by the last decision's achieved displacement.
The fitted kick is a local reference, never a look at the runner's future pose.
Do not observe a later time if the decision has committed.
Require the same canStart check.
Add a clock requesting on the first legal tick with a fresh pair, regardless of their values.
The clock at 200 ms or next legal tick remains the primary comparison.
Compare the fixed 36 controls (including the reference) and 24 fresh development draws each of crossing, following, and 135 degrees.
Use all 72 random draws for policy selection and report the named controls separately.
Use latency or missing data as subsequent challenges.
