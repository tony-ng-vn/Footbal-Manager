# Experiment 003 D. Can a runner get to the moving ball?

Written before fitting.
Use the existing 2v1, ground pass, immediate approach, unchanged contacts and six-second deadline.
Nobody acts on a prediction.
The question is whether plausible changes of motion add predictive information beyond simply carrying today's velocity forward.

## Information and outcomes

Use the first sighting from the passer with a moving ball above 1 m/s.
Check every replay for a first pass already made and no subsequent contact yet.
Fail on a violation and report it, without filtering out a hard start.
Use only visible planar ball position and velocity and the two other players' positions, velocities and facing.
Order them by depth along the moving ball's line, independent of identity, team and instructions.
Score who touches the ball next and who has sustained control at the end, separately for the nearer and farther runner.
A miss, loose ball or passer recovery can give both runners zero for an outcome.
Measure timing only on actual next contacts and report the denominator.

## Models

Project an unimpeded ground ball for 2.5 seconds with the public dry-pitch motion law and zero assumed spin.
Compare fixed boots, coasting boots and a deliberately optimistic reachable region.
The last intersects a speed limit with an acceleration limit around coasting motion and a limit on how far the boot can turn.
Sample the three geometric tests at 120 Hz, measuring the near gap only up to the first projected far runner contact under each test.
The reachable region measures possibility, ignoring collisions and what a player will choose.
The first predicted contact is also a deliberately naive proxy for final control.
Use a training frequency baseline and learn empirical probabilities of each outcome from signed minimum clearances in metres.
Compare coasting alone, reach alone and the pair.
Coast edges are -0.15, -0.075, 0, 0.1, 0.2, 0.4, 0.8 and 1.6.
Reach edges are -0.75, -0.4, -0.2, -0.1, 0, 0.1, 0.2, 0.4 and 0.8.
Use the near runner's gaps and shrink each single table towards the overall training rates with two observations of prior weight.
Shrink each joint cell to its coasting estimate with eight observations of prior weight.
Use all data in each training cell, including misses.
No hyperparameter search or fit on validation.

## Decision and splits

Primary outcome is near runner next-contact Brier score, the mean squared error of the probability.
Require at least 0.010 lower loss for the joint table against the training rate and each raw geometric rule on fresh confirmation, with each paired 95% interval above zero.
Credit added information from reach only if it also beats calibrated coasting by at least 0.005 with its paired interval above zero.
Use mean per-seed loss differences plus or minus 1.96 sample standard errors for fixed models.
Control, far runner, timing, calibration and transfer are diagnostics.
A forecast win cannot establish improved decisions, coordination or pitch control.

1. Pilot 3300000-3300199, with each opening crossed with all five original hidden run durations.
   Group identical first sightings within opening to measure ambiguity even for an oracle that knows the possible consequences.
   Stop if either near outcome is constant or if next-contact error has less than 0.010 room to improve over the marginal rate.
2. Train on 3310000-3313999 and check on 3320000-3320999 with the original hidden mixture from Experiment 002.
   Freeze probabilities, code and validation results before any holdout.
3. Confirm once on 3330000-3331999, same mixture.
4. Use 3340000-3340999 for separate matched diagnostics.
   Change only the run mixture to unseen 2, 6, 10 or 14 ticks, or use the generator's long oblique passes with the original mixture.
   Also restart standard passes at the sighting with original or exchanged runner identities, keeping motion and remaining commitment attached to the same physical runner.
   Both restarts reset touch memory and the deadline.
   This artificial role check tests the same spatial query on a receiver cutting across the lane and a deeper opponent.
   Never pool repeated starts or select models on them.
