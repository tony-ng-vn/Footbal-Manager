# Can a small step adjustment help an already prepared player reach the ball?

## Plan before running

At 92.500 s in the published [11v11 excerpt](README.md#limits-beyond-the-small-pitch), the shooter had time to prepare but a defender made the next contact. The excerpt has no private memory to restore. This test therefore uses independent, replayable 3v3 approaches. It cannot tell us what that particular player would have done.

**One change.** Freeze the [match-practice player](open-play.json), seed 425 at step 96. The control requests its usual step, turn and swing at 10 Hz. At each of the same decision opportunities the candidate adjusts only the requested body destination. The simulator alone moves bodies, resolves contact and decides the result. No new fitting, reward, reach, acceleration or release rule.

1. Project the observed ball using the existing rolling estimate for the frozen horizon h = 0.1687759353 s. Extrapolate the player's center from its current velocity for h seconds.
2. Estimate where the ball center would meet the front of the boot by adding the existing 0.40 m boot offset and 0.21 m contact distance along the requested heading.
3. Add the projected miss vector to the requested destination, limiting its length to ½ × 9 m/s² × h² (about 0.128 m). This is a bound on a target change. The motor still limits acceleration, planting and turn rate. There is no change to the physical position or to the kick command.

**Panel.** Use simulator `b029c82a1bc9d2193959f70e5de95588d8360aa8` on one low-priority CPU worker. Develop on 1450–1473, validate on 6045000–6045063 and reserve 6045100–6045163 for confirmation only if validation passes. Reuse every ordinary open-play shot snapshot with a full 4.8 s horizon. Preserve initial observations, other players, memories, the original tactic and random state. Check a repeat on development data. Compare the two requests at a common observation, then let consequences diverge.

**Primary outcome.** Did this player make the first physical contact while their alternative motor still controlled the plan? Stop counting at the next tick after the last controlled observation (exclusive), the first touch by anybody, or a stoppage. Count rescued and lost contacts and form a paired 95% interval clustered by source game. A positive lower limit and no net loss of direct goals are both required to open confirmation. Apply the same rule there. Keep a failed candidate out of gameplay.

**Secondary diagnostics.** Separate requested power, observed support and alignment, prepared boot speed, first powered contact and 4.8 s direct goals. Preparation and alignment come from the sampled 20 Hz frames. The simulator's sub-frame events alone decide contact. No visible shoe or private counterfactual 11v11 vision is available. Check slow vs fast initial body movement at the existing 2 m/s gait transition, and whether the observed gap is closing. No variation is selected on these subsets.

**Swapped approach.** At each opening, make a separate stress test with the shooter's transverse velocity reversed. Speed, position, heading, active boot, the ball and recorded past are unchanged at the start. This changes an initial condition before the branch begins. It is not a mid-play turn or a claim that every such starting state is reachable. Let the ordinary controller reconsider. Report how many plans are no longer shots. Compare the same two policies on the remaining pairs, separately from the original games. Record at least one actual failed approach when possible, including the requested action, measured boot state, closest sampled center distance and first-contact time. A model would also have to avoid losing contacts on the swapped panel before any recommendation.

## Reproduce

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
export FINISHING_REV=b029c82a1bc9d2193959f70e5de95588d8360aa8
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/approach.ts" development
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/approach.ts" validation
```

The optional `confirm` mode repeats the validation gate before reading the reserved seeds.
