# Research goal · Read the defender and time a pass

The first playable proof is one possession. A spectator can follow a player noticing movement, choosing to act, and succeeding or failing through physical contact. A new coach or opponent should not require a new set of scripted reactions.

| Stage | Football question | Evidence to move forward |
|---|---|---|
| 001 · Complete | Can experience improve a single timing decision? | Better reception on new starts, worse against defenders who react immediately. See the [journal](README.md). |
| 002 · Next | Can #8 decide *how long* to wait? | Reconsider every 100 ms until the player begins the approach or loses the opportunity. Compare with immediate play and the two-choice model on the same fresh starts. |
| 003 · Anticipation | Does seeing a defender brake help? | Compare current sight alone with two sightings at the same decision deadline. Keep defender intent hidden. Check if costly delays drop against unfamiliar reaction patterns. |
| 004 · Pass into space | What if timing alone cannot open a lane? | Give #7 a moving target and allow physically achievable changes in swing direction or speed. Check first-touch control and interceptions on plays where timing had little room to help. |
| 005 · Adaptation | Does the skill survive a changing opponent? | Hold out opponents and movement patterns. Compare against fixed controllers. Try self-play only when both sides have meaningful alternatives. |

## Experiment 002 · First measurement

1. **Measure the room to improve.** Vary when #3 can change course. From identical initial worlds, simulate every legal approach start on a 100 ms grid within a bounded window. Keep a common possession deadline. Record lost opportunities, loose balls, defender control, clean receptions and time to release. Never award points for waiting. If even perfect timing adds little, prioritize passing options.
2. **Learn a stopping decision.** Compare starting now with continuing to observe. Work backward through the simulated waits to assign training targets. Only current observations enter the deployed policy. Once movement starts, use the existing approach and contact physics. This isolates the decision to start, not the ability to cancel a kick.
3. **Freeze and test.** Keep both actions, all timestamps, and mirrors from one start in the same split. Separate development, validation and untouched evaluation groups. Compare identical starts across immediate, fixed-delay, experiment 001, and repeated decisions. Include a baseline trained on the same mixture with a single sighting. Report paired differences and uncertainty by independent seed, including costs to time and interceptions. An advantage only versus a weaker opponent is a limited result.
4. **Watch the evidence.** On one pitch, step through observation time, estimated outcomes, action and physical result. Include a rescue, a costly wait and a case where neither tactic works. Keep the training viewer separate from the player's knowledge.

Keep the CPU budget small. Use paired simulations before reinforcement learning while the alternatives can still be evaluated cheaply. Decide whether to proceed from evidence, not a target epoch count.
