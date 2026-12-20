# Can a small step adjustment help an already prepared player reach the ball?

**Keep the original motor.** The adjustment won six net contacts on 459 held-out approaches, with uncertainty that includes zero. The player lost seven net direct goals. Reversing the approach also lost goals. The separate confirmation set stayed closed.

## What happened

The 24 development games gave 84 first contacts during the active plan in both arms (two rescued and two lost). The 64 new validation games used the same method frozen at `94b7c07`. Every ordinary continuation matched the original replay before substitution. The first pair reproduced exactly and no requested displacement changed by more than 0.128184 m. One low-priority Node worker took 19.4 seconds for development and 47.8 seconds for validation, with about 23.7 and 53.6 CPU seconds respectively.

| Evidence on 459 natural approaches | Frozen | Step adjustment |
| --- | ---: | ---: |
| Requested a swing | 459 | 459 |
| Requested with sampled alignment and support | 346 | 348 |
| Sampled nonzero preparation | 316 | 317 |
| First physical contact while the plan was active | 193 | 199 |
| That first contact was a powered strike | 137 | 136 |
| First contact at any time in the 4.8 s window | 233 | 238 |
| Direct goal in the window | 62 | 55 |

These counts are observations at separate stages. A 20 Hz sample can miss a contact that the physics solver resolves between ticks. A prepared boot can also retain an earlier command. The table cannot determine what a rendered foot looked like.

| Initial condition | Opportunities | First contacts gained / lost | Direct goals gained / lost |
| --- | ---: | ---: | ---: |
| All natural approaches | 459 | 12 / 6 | 3 / 10 |
| At most 2 m/s | 241 | 7 / 5 | 2 / 9 |
| Faster than 2 m/s | 218 | 5 / 1 | 1 / 1 |
| Gap closing | 310 | 7 / 4 | 1 / 4 |
| Gap steady or opening | 149 | 5 / 2 | 2 / 6 |
| Separate reversed approaches | 430 | 4 / 1 | 6 / 15 |

The contact gain was +1.31 percentage points (paired 95% interval −0.39 to +3.01). The direct-goal difference was −1.53 points (−2.89 to −0.16). The velocity reversal had no effect on the starting velocity in 10 cases and changed 19 plans away from shooting. Among the remaining 430 pairs, contacts rose from 163 to 166 and goals fell from 48 to 39. These are related stress cases. Do not add them to the natural sample.

**Why did more contacts produce fewer goals?** A follow-up count on the same 459 opportunities found that all six contacts lost by the adjustment had been powered strikes. Of the twelve gained contacts, only six were powered and only two led to direct goals. Five of the ten lost goals still had a powered first strike in both versions. Three lost goals involved losing the first contact outright. Getting there first is a poor substitute for measuring the direction and result of contact. These are descriptive counts after validation. They did not select a new candidate.

## Inspect a miss, a rescue and a loss

Each player had a fresh sighting at the first decision. The controls and the adjusted player requested the same initial heading and power. Their subsequent movements changed what they could see and do.

| Game and tick | Evidence |
| --- | --- |
| 6045001, tick 882 | At 44.100 s away 7 saw the ball 0.602 m away and requested a shot. The boot showed preparation by 44.350 s. Both approaches lost the race to home 9, who struck at 44.611 s in the control and 44.609 s in the adjusted run. |
| 6045014, tick 391 | At 19.550 s home 9 requested 12 m/s. In the control, away 7 struck first at 19.841 s. The adjustment got home 9 a passive touch at 19.790 s. No direct goal followed. |
| 6045021, tick 56 | At 2.800 s home 9 requested 10.866 m/s. The original player struck at 3.759 s and scored at 4.782 s. After the adjustment, the plan changed to approaching for a pass at 3.500 s. Away 7 struck first at 4.285 s. |

For the last case, the initial target changed from (2.108, −4.724) to (2.126, −4.597) metres. That is enough to change later decisions. This experiment cannot tell whether a second correction or another fit would help.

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
