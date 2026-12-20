# Experiment 003 C. Can a second look predict the defender's movement?

This is an offline forecast study, specified before fitting.
Every method sees the same 2v1 from [passStart](../../../../src/pass-scenarios.ts) and predicts the same physical run.
The passer holds until 500 ms, then starts the normal approach, with no change to contact, control or the six second limit.
No forecast changes the play.

## Measurements and endpoints

Use only #8's observations at 0, 200 and 400 ms, as allowed by each method.
The latest available sighting is always 400 ms.
Missing intervening looks and a 100 ms reaction delay model limited attention.
These are experimental choices, not estimates of human vision.
Use signed defender positions along and across the line from the stationary ball to #7.
The main condition withholds velocity.
An additional condition supplies the simulator's exact velocity at the same sighting times.
No intent, approach outcome, run duration, seed, future frame or simulator call is available to a forecast.
Score against #3's recorded centre in the fixed sighting frame at 500, 700 and 900 ms.
These are 0, 200 and 400 ms after the decision and 100, 300 and 500 ms after the latest sighting.
Fail on missing targets or movement of the reference frame before the last look.
Report actual kick times and receptions for context only.

## Comparisons

- Hold the latest position, or extrapolate at constant velocity measured from the last two positions or supplied exactly.
- Fit the same quadratic ridge regression to one position, two positions, three positions, one exact position and velocity pair, and two such pairs.
- Encode earlier positions as consecutive 200 ms differences divided by 0.2 seconds.
- Reflect every lateral measurement and displacement together by the latest position's side, keeping crossings intact.
- Scale distances and velocities by 5 in SI units and include all first and second degree terms and a constant.
- Minimize summed squared displacement residuals plus 0.1 times the sum of squared nonconstant coefficients.
- Use validation solely to set each forecast's 90 percent error radius at each horizon, ranked at ceil(0.9 * (n + 1)).
- Treat this radius as marginal uncertainty and report observed coverage under transfer.

The primary endpoint is mean Euclidean position error in metres at 900 ms.
The primary comparison subtracts the learned two-position error from the learned one-position error, paired by seed.
Require a reduction of at least 0.05 m and a paired 95 percent interval above zero on both confirmation and unfamiliar durations.
Five centimetres is roughly one quarter of the simulated boot plus ball contact radius.
This is a practical research threshold, not a pass success claim.
Use the same rule descriptively for a third position, two full sightings versus one, and learning versus constant velocity.
Show how much two positions miss or beat a single exact velocity reading.
Use mean paired differences plus or minus 1.96 sample standard errors over independent openings.
Secondary contrasts, horizons and subgroups are descriptive.

## Locked stages

1. Pilot seeds 3200000 through 3200199 test observability, timing, baseline errors and cost.
   For each opening also replay 400 and 800 ms defender commitments.
   Verify identical sightings and measure future separation.
   Half the separation bounds mean error from below for this equally weighted pair by the triangle inequality.
   Under the five equally likely durations the corresponding lower bound is separation divided by five.
   Proceed only with complete targets and at least 0.05 m of stationary forecast error at 900 ms.
2. Train on 3210000 through 3213999 and calibrate on 3220000 through 3220999.
   Use the simulator's standard independent draw of 0, 200, 400, 600 or 800 ms in pilot, training, validation and confirmation.
   Freeze source, protocol, coefficients and radii before opening either final set.
3. Confirm once on 3230000 through 3231999.
   Test transfer on 3240000 through 3240999, cycling through unseen commitments of 50, 150, 250, 350, 450, 550, 650 and 750 ms in order.
   Separately rescore those same transfer plays with observed coordinates rounded to 0.1 m and unchanged truth.
   Do not pool the two copies.
   Use duration only after prediction to distinguish commitments ending before the last look from those still indistinguishable then.
   Keep all openings and report negative results.
