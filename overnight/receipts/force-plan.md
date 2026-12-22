# How much weight is on a low foot?

A recorded support anchor is a movement instruction.
A low point on a boot is a geometric fact.
Neither measurement alone is a ground reaction.
Test this distinction with data that include both marker positions and measured forces before attaching any new support rule to a kick.

## External check

Use the public [OpenSim Hamner running example](https://github.com/opensim-org/opensim-models/tree/d9b05d470b1a481c222372c85b75772faf8f7792/Pipelines/Hamner) with the four exact [source IDs](force-source.json).
The vertical marker positions and vertical reaction forces are the only inputs to the primary classification.
The load file header advertises 901 rows over 15 s, yet the fetched body has 601 rows over 10 s.
The marker file has 600 rows.
Use the shared clocks only after checking the original labels and timestamps against the external load mappings and the time range in the inverse kinematics setup.
No hidden time shift and no padding the missing rows.
If the reaction cannot be linked to the corresponding foot, do not claim a real comparison.

1. Identify toes and heels by the raw marker names, vertical in Y, in millimetres.
Read the right and left vertical force channels from the mapped prefixes.
Check that the measured centre of pressure is closer to the corresponding foot than the other foot during firm single support on a majority of samples, and that the correct force label associates with lower markers than swapping the leg labels or shifting time by 0.15 s.
Check timestamps and reject non-finite values in the used channels.
2. Before evaluating the second five seconds, set each foot marker's low reference to its fifth percentile in the first five seconds.
At a given sample take the smallest difference of heel, toe tip, lateral toe and medial toe above their own references.
Predict support below or equal to 3 mm on this proxy.
Compare a vertical force of 50 N or more.
Measure conditional error in both directions, the missed share of positive force summed over equal time steps, sample count, and the offset of support onset and departure on complete strides.
Do not use the second half to change this rule.
The markers are not the sole.
3. Challenge using marker bands 1, 5, 10 and 20 mm, force cutoffs 20, 100 and 200 N and the two legs individually.
Compare a heel-only and a toe-only test, swapped labels and a 9-frame lag.
Treat raw counts as dependent samples from a single run.
Use the earlier 3 mm only as a warning to test the claim of weight support, never to calibrate the boot from a marker.
4. Independent test with synthetic movements, fixed height and varying forces, clock mismatch and separate time series.
Preserve the actual measurements that weaken the hypothesis.
If either false positives or false negatives occur, keep height, slip and weight separate on the scorecard.
The movement and the forces must stay independent of the decision.
There is no transfer of this person's body, animation, speed or skill into the game.
No comparison of tread speed or measured slide is planned.
Do not redistribute raw files.
