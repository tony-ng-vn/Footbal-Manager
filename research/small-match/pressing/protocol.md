# Does visible cover make pressing after a turnover safer?

This is a local 3v3 experiment on simulator `4cf477e4c002f33519d969471191f8025826baa2`.
The [pressing question](../../../docs/research/pressing.md) motivates a five-second test.
The [team pilot](../team/README.md) changed fixed support distances and depths.
Here the team keeps its default support profile and changes only whether to accept an existing chase.
Keep the game unchanged whatever the result.

## Before looking at results

Measure ordinary play first on 1850-1861.
Count turnovers, eligible situations, proposed chases with and without visible cover, and what happens under the current policy.
Do not select parameters on outcomes.
Use 1900-1931 for independent implementation validation.
Freeze code and verify observation isolation, exact repeats, complete baseline audits and unchanged continuations before starting the two final panels.
Record any failure and stop a defective comparison.
Treat inspected openings as development evidence if the method changes.

| Panel | Inclusive seeds | Original minutes and losing sides |
| --- | --- | --- |
| Diagnostic | 1850-1861 | Default against default, both sides. |
| Validation | 1900-1931 | Default against default, both sides. |
| Primary | 4000-4255 | Default against default, both sides. |
| Transfer | 4400-4655 | Default on each side separately against the same unfamiliar opponent, changing ends. |

Use the pilot's compact opponent (range 5.5 m, depth 0.64) for seed remainders 0 and 1 modulo four and stretched (10 m, 0.24) for 2 and 3.
This balances opening kickoff within each profile.
Only score losses by the default side against that opponent.
For two default sides, share the unchanged minute and branch separately for each losing team.
Do not pool panels or count swapped sides as independent openings.

These ranges avoid the published 3v3 studies, the separate 2v1 holdouts, the physics branch through 3055, the finishing studies and the coordinator's 5000+ pool including 6100-6163.
Use one local low-priority CPU process at a time, single-threaded libraries and no training.
Allow 5 minutes for diagnostic and validation runs combined, 20 minutes for primary and 35 minutes for transfer, including repeats.
If a budget runs out, report incomplete coverage and make no positive decision.
Keep large outputs under ignored `artifacts/`.

## Same start and one change

Use the [audit](../evaluation/events.ts) definition of a turnover.
Settled control changes team in live play without an intervening exit, goal or restart.
A strike or deflection alone is insufficient.
Take every such change at the first 20 Hz decision at or after it with five seconds left, including cases where nobody will switch.
Exclude a loss already superseded by another team control or a stoppage before that decision.
Keep denominators, reasons for exclusions and the losing side.
Several windows can share play.

Replay the minute from kickoff to capture [pre-decision snapshots](../release/trials.ts).
Clone game state, all six player memories and the motor's leg state together for each continuation.
Require an exact repeat of the full original and agreement of the unchanged five-second branch with its original frames and events.
Use the state's event count at the cut so same-time contacts are assigned to the correct side of the decision.
Run the shared audit on whole minutes and retain warning counts.
Check repeated changed continuations and the observations at the first changed instruction.
Do not pass a control event, score, other mind, true velocity, hidden location or future frame to the choice.

Apply each alternative to the losing side for the first 20 decisions only, then let ordinary play continue.
The experiment assigns the team and period externally.
The players have no turnover detector or hint about who controls the ball.
They decide independently on each observation, including when they disagree about who should chase.
Keep the existing brain, sensor, memory updates, opponent, movement, ball, contacts and rules throughout.

1. **Current.** Keep every intent, including the player's own first-arrival estimate.
2. **Visible cover.** Consider only a live, uncommitted ball chase (action `chase` without a kick aim) with a currently seen ball and a currently seen rival within 1.5 m of it.
   Ask the existing [support policy](../../../src/small-match/team.ts) for its alternative and proceed only if it proposes `cover`.
   Keep chasing if a currently seen teammate is between the ball and our goal centre and within half the goal width of that line.
   Use projection strictly inside the segment.
   Otherwise take the offered cover intent.
   Missing sight is absence of evidence, even if a teammate is actually there.
3. **Screen whenever eligible.** Use the same alternative without checking teammate cover.
   This control separates the value of seeing cover from simply chasing less.

Count eligible player decisions and windows, distinguishing visible cover, visible teammates elsewhere and no teammate in sight.
Record changes from current play and also compare visible cover with the screen control.
Do not change reception, kick preparation or the existing choice of pursuer.

## Scoring and decision

Score the five seconds from the decision through the first settled recovery by the losing side, exit, goal or restart, whichever comes first.
Count that terminal event.
Use binary outcomes per window so a burst of contacts cannot create multiple wins.

- The primary outcome is settled recovery by the team that lost the ball.
- Count any opposing powered shot, any opposing goal and any opposing settled control at least 4 m closer to the defended goal centre than the turnover position.
- An easy forward pass is a direct opponent reception under the shared audit, with first touch at least 2 m farther forward along the attacking axis than the pass strike.
  This proxy requires control within two seconds without an intervening player and cannot establish the receiver's effort or intent.
- Report any shot, easy forward pass or dangerous settled progress as a combined exposure as well as the components.
  Also count goals in the combined exposure.
- Describe pressure by the first observed defender within 1.5 m of the ball in live play before the terminal event, including the share within one second.
  This proximity measure does not require a touch.

Report paired gains and losses and the change in percentage points over all eligible turnovers.
Estimate an approximate 95 percent interval from independent seeds.
For seed i with n_i windows and paired net d_i, use delta = sum(d_i) / sum(n_i).
Use 1.96 times sqrt(G / (G - 1) times sum((d_i - delta times n_i)^2)) / sum(n_i) on either side, with G distinct seeds including zero-window seeds.
Keep overlapping windows, both sides and opponent assignments together.
Show side and opponent splits descriptively.
A zero-variance comparison cannot establish safety.

Only advance the hypothesis if recovery improves with a positive lower bound and the upper bounds on shots, easy forward passes and combined exposure are at most zero on both final panels against current play.
Require a recovery advantage over unconditional screening as well before attributing a gain to visible cover.
Otherwise retain the current approach and report uncertainty, including any null or adverse result.
Illustrate the first recovery gained and lost in seed and tick order if present, plus any new shot or easy pass.
These are short, conditional continuations in a keeperless match, not estimates of season results or proof of real coaching intent.
