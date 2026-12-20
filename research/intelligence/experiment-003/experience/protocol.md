# Can the passer learn from just the play it tried?

This plan precedes the pilot and all fitting.
Use the [timing game](../competition/protocol.md) with its stock openings, exact first sighting, eleven legal waits, moving defender, contact rules and six second limit.
D12 means the defender runs for 12 ticks (600 ms) before resuming normal control.
The passer commits once, before seeing that choice.
The only feedback is one if #8 passes first and #7 gains sustained control, zero otherwise.
Keep every opening, including failed kicks.
No opponent identity, run duration, opening seed, other action's outcome or future observation enters the choice.

## Practice and control

Use the existing signed clearance [projection](../competition/policy.ts) from the passer's detached observation.
Sort the 400 pilot projections alone to set 20 equal frequency bins, using the largest value in each lower bin as the inclusive cut.
This halves the original bin count to give each wait more observations under partial feedback.
Start every count at zero.
In each bin, try unvisited waits first, then maximize the observed reception rate plus sqrt(2 log(total visits in bin) / visits to wait).
Break exploration ties uniformly with a seeded draw per play.
Run one physical trial, then update only the chosen wait in that bin.
Freeze by choosing the highest observed rate, breaking ties toward the earliest wait.
An empty bin defaults to immediate play.

Fit a separate one-bin bandit with identical actions, openings, exploration rule and experience budget as the primary control.
Also compare with going immediately.
Each learner sees an opening only once.
The three exploration streams share openings to isolate sensitivity to exploration.
No feedback passes between learners.

## Order and budget

1. Pilot on 3700000-3700399 with immediate attack against D12.
   Proceed only with both successes and failures, finite projections and distinct bin boundaries.
   Discard every pilot reward.
2. Practice against D12 on 3710000-3725999 with exploration seeds 3779991-3779993 for each method.
   Freeze these policies and check them on 3780000-3781999 against D12.
   Proceed to changing opponents only if the contextual policies beat both controls by more than one percentage point on average, both paired 95 percent lower limits exceed zero and every seed gains against both.
   A failure ends practice and leaves the fixed comparison intact.
3. If supported, fork each contextual learner's counts twice.
   On 3726000-3733999 face D4 in the latest branch and sample D12 or D4 uniformly in the history branch.
   On 3734000-3741999 face D0 in the latest branch and sample D12, D4 or D0 uniformly in the history branch.
   Use fresh openings even for old opponents.
   Keep cumulative counts and freeze after each stage.
   Use exploration seeds 3779994-3779996 then 3779997-3779999, matched across branches.
   Separate draws with seeds 3779989 then 3779990 give all history learners the same opponent schedule.
   This is a prescribed curriculum with one learner per game.
4. Lock the code, policies and validation before measuring 3790000-3793999.
   No selection of a seed, bin count, checkpoint or opponent by final outcomes.
   Practice costs 96,000 physical trials before the gate and at most 96,000 more after it.
   Count pilot, validation and confirmation separately.

## Confirmation

The primary contrast is the fixed contextual attacker minus its matched one-bin control on fresh D12 openings.
Apply the same practical threshold and immediate-play check as at validation.
Report D0 and an equal mixture of the eight unseen odd commitments from 1 through 15 ticks separately.
Check whether the direction survives both, and show individual commitments and D4 as diagnostics.
For each curriculum, measure the change from the fixed attacker and the worst drop from an earlier stage against each opponent.
Compare the two final branches on D12 for retention and D0 for adaptation, using the same one point threshold and paired limits descriptively.
Report clean receptions, defender control, loose balls, attacking retention, failed kicks and wait frequencies.

Within an opening, score frozen choices only and reuse identical physical plays.
Average paired differences across matched exploration streams and, for the odd panel, commitments within each opening before computing a mean and 1.96 sample standard errors.
Show per-stream differences separately.
Intervals condition on the frozen policies and do not measure uncertainty across training runs.
All secondary comparisons are diagnostic.
