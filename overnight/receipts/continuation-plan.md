# Is the player already slowing before this recovery decision?

Study 42 observes the original first five minutes on 83167 and 2201 through 2205.
Use the 128 previously selected passes from the space and post-reception studies without new filters.
The player often moves very little after receiving the ball.
A plausible explanation is an explicit hold instruction to recover immediately after contact.
A competing explanation is that players are already stopping to get into position, choose a short target for the pass or carry, or are opposed by another body.
Test these descriptions before deciding which one to change.
Observation cannot prove a counterfactual change in team action.

## First comparison

- Verify the event hash against the prior original tape and match the player and physical time, before counting anything.
  Separate the decision governing first contact from the first decision strictly after it.
- Report speed at the sampled decision 0.6 s before touch, contact, first decision after, then 0.2, 0.5 and 1.2 s after to one tick.
  Keep a known early pass or shot, another player's contact or a break in a separate group.
  Restrict post-touch summaries to fully recorded trajectories and use the event-free subset as a challenge.
  Use time until the next sample or the earlier observed action consistently.
- Report how often the body is already below 2 m/s at receipt.
  Among those starting at 2 m/s or more, count changes over 1 m/s from 0.6 s before.
  Another control requires 4 m or more space at release.
  Compare requested displacement and speed along the prior direction of travel with the actual motor response.
  Include braking to hold, movement on receipt, requested targets under 0.75 m, visibly fresh or stale ball, and actual approach to carry or play the next pass.
- Distinguish genuine hold commands from steering near the stationary ball, preparation, recovery after a powered strike and passive contact.
  Keep counts for the observed reason, leg state, leg release and actual touch times.
  Check for multiplets and an earlier challenge.
  Compare the rate of entering and leaving each branch in 50 ms steps.
  Report movement on cases that never enter hold.
- Measure exactly one counterfactual boundary only if warranted by the data.
  Keep physical input constant up to the fork and verify the baseline.
  A change in output is not a recommendation.
  Leave choices to the independent continuation experiment.
- Keep a short visual explanation of one positive and one negative recording.
  Prefer the unselected hold and run examples from after-score.json on 83167.
  No physical information can be inferred from footage that is not in the record.

Use the existing native simulation and public observer on the reviewed branch.
Additional load is restricted to 55 CPU seconds total in serial runs under 30 seconds.
Do not alter the user's checkout, saved receipts or any gameplay.

## Probe after the observed stock decisions

94 of 128 first instructions after a reception were to hold.
None of the 128 players was recovering an expended strike at that instant.
Players often slowed much earlier, including many with no hold command during the following passage.
A narrow probe can help reject the idea that the post-contact instruction is the entire problem.

Use the first three original eligible passes per seed in time order, retaining any non-hold as a no-change control.
These are development examples.
Do not select any more based on outcomes.
In a copy, on the first decision immediately after physical receipt, bypass that single early return of a hold instruction if reached.
Retain the ordinary next decision path, the sensed touch, all other actions, each existing physical law and any later decisions to hold.
This is a diagnostic ablation at one boundary, never a proposed player who can act on an exact timestamp.
Use the original match until that decision.
Require identical frame digests before that instant and the same incoming event and player states including the private sight at the fork.
The unmodified trial has to agree with the saved request and positions.
Track any difference at the following 50 ms and in the movement, ball proximity, own follow-up and opposition over the previously defined 1.2 seconds.
Also keep the next physical outcome over 3 s, preserving unresolved and self retouches.
Repeat the first actual change in 83167.
Do not treat a different outcome as an improvement without a mechanism and fresh situations.
