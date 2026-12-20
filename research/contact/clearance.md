# Can a runner avoid driving someone else over the line?

**Question.** At a restart, can the runner who still sees a collision coming make room using only the same private observations as the player? Would this work on ordinary crossed runs as well?

Use the existing motor and physical contact solver at [c1d9abc](https://github.com/tony-ng-vn/Footbal-Manager/tree/c1d9abc) unchanged. The separate [stroke](stroke.md) is excluded. One low-priority CPU. No training. Reuse the AI owner's frozen match actor from [8eb702b](https://github.com/tony-ng-vn/Footbal-Manager/tree/8eb702b) as data only for the previously failed 6043781 example. Keep the failure on record.

1. Reproduce the original minute. Follow the players, public restart and private observations through the collision. Compare ground motion at 120 Hz with the same commands after removing the nearby body. This counterfactual diagnoses the source of the force. It cannot tell us what the remaining player would decide alone.
2. Hold all recorded goals, bearings and swing requests fixed for 1.1 s from the whistle. Only change the immediate movement target. Compare the original path, braking and a step to the side on the same predicted collision. Update the actor's private sensor as the path changes. Keep fresh rival positions and measured velocities separate from physical truth. Check both teams, exchanged roles, one-sided sight and no sight.
3. Start with a head-on runner, a crossing, an overtake and a safe near miss in open ground. Pair different approaches after freezing the response. Compare the same active runners alone and in a 22-person period. Check both sides of the pitch. Use ordinary controllers in separate live checks. No runs on the integration or other teams' validation seeds.

Measure time spent pressing bodies together within 1 µm of the 0.64 m contact distance, peak outward displacement, actual overlap, speed and progress toward the original request. Check stationary waits and unnecessary route changes. A reduction in contact that just prevents the runner from arriving is not a success. Require no added overlap or speed violations, no change with no observation or clear paths and credible progress past an obstruction. Keep a failed or disruptive response offline. Revise the hypothesis before testing unseen situations. Do not relax the existing runner-bounds audit.

## First diagnostic

On the archived 50.0–51.1 s interval the current motor constrained the displaced runner on 51 steps, but only 14 endpoints were within 1 µm of the other body. With a sidestep it constrained 38 steps while zero endpoints met that threshold. Tangential motion can open a gap by the end of a constrained step. Count actual velocity changes against an isolated copy of that same runner, gait and command at the start of each step. The sum of their magnitudes is in m/s. It measures accumulated changes in velocity, not force.

The simple sidestep cleared a head-on approach but stalled a perfectly symmetric crossing. A position difference over the last decision interval measures average velocity. At constant acceleration it can trail the current value by up to half a decision interval times the acceleration. Test one change before the unfamiliar routes. When the predicted lateral miss is inside that uncertainty, keep a consistent local passing side. Keep the same braking distance, route target, response strength and sensor. Reject a side preference that fails to resolve the mirrored crossing or interferes with a clear path.

## Frozen controls

Apply the [avoidance rule](avoid.mjs) in a separate decision wrapper. It sees fresh tracks, self and the current intent. The actual motor still owns acceleration, contact and support. When another runner is on a collision course, compare time to contact with one reaction interval plus half the relative braking time. A stop requests the current location. A sidestep requests one body width tangentially. The uncertainty version uses the drift of a half-interval velocity error to avoid changing sides on near ties.

Reproduce the failure in a separate export containing the exactly pinned research actor. The clock and participant indices select a recorded diagnostic only. The movement rule has no seed, role, pitch or team inputs.

```sh
source cloud/env.sh
mkdir -p artifacts/contact
d=$(mktemp -d artifacts/contact/pressure-XXXXXX)
git archive c1d9abc75b66d03e2fdc80f148cb40433a16661e src package.json research/small-match/evaluation | tar x -C "$d"
git archive 8eb702b3578c8ed22afab74152a394fbc700b6eb research/intelligence/finishing-004/{individual.ts,policy.ts,open-play.json} | tar x -C "$d"
mkdir -p "$d/research/contact"
cp research/contact/{pressure,avoid}.mjs "$d/research/contact/"
(cd "$d" && nice -n 16 node research/contact/pressure.mjs)
```

On the original run the learned actor last intervened at tick 886. At 1000 the referee placed the kick-in. The taker saw the other runner immediately. That runner only saw the taker at tick 1008. The command was already to return infield.

| Response on the same 1.10 s | Constrained steps | Accumulated velocity change m/s | Largest change m/s | Furthest outside m | Final taker distance from spot m |
|---|---:|---:|---:|---:|---:|
| Original | 51 | 3.522 | 0.759 | 1.510 | 0.841 |
| Remove the taker | 0 | 0 | 0 | 0.239 | — |
| Brake | 43 | 3.359 | 0.903 | 1.422 | 0.830 |
| Step, with or without uncertainty | 38 | 2.570 | 0.497 | 1.035 | 0.824 |

Only the taker changed requests, three times. Withholding that runner's observations from the safety calculation removed the gain. The original runner-bounds failure stands. Neither controller saw hidden player positions. The counterfactual commands after divergence cannot represent how a live player would replan.

## Unfamiliar checks

Freeze the uncertainty version before inspecting the next panel. Cross the same 6 m horizontal path at 28°, 63°, 83°, 117°, 146° and 176°. Mirror the approach. Start the horizontal runner at 1.8 or 4.8 m/s. The other starts at 3.4 m/s from 2.48, 3, 3.52 or 4.80 m before the crossing and aims 3 m beyond. These 96 cases include off-time arrivals. Compare the original and the same avoidance with two and 22 runners. Keep original clear routes in the analysis. Count new collisions, changed clear routes, initial arrivals within 25 cm and stable arrival within 25 cm after four seconds. Check a reversed roster and a change of teams. Fail on overlap beyond 1 µm, speed violations, changed unseen targets, lost stable arrivals or new avoidable collisions. The next uninspected short regression is 1004. Do not use it for choosing the side response. Reserve the integration starts. No claim about autonomous match benefit from scripted movement.

## Results on the frozen paths

Run `nice -n 16 node research/contact/routes.mjs`. The response froze at `5645a10`. Compare the horizontal runner to a copy of itself without the other bodies each 1/120 s. An adjustment is a change above 1e−8 m/s. Time to arrival is the later of the two first entries within 25 cm. Both must also be within 25 cm at four seconds.

| Measure on 96 pairs | Original | Sidestep with uncertainty |
|---|---:|---:|
| Pairs with an adjustment | 70 | 58 |
| Adjusted steps, total / worst route | 2,360 / 122 | 90 / 2 |
| Largest single change in velocity | 5.620 m/s | 0.768 m/s |
| Median / latest arrival | 1.713 / 2.525 s | 1.508 / 1.883 s |
| Pairs together at their destinations at four seconds | 96 | 96 |

The head-on and symmetric crossings are separate controls. Both originally stalled for four seconds. The uncertainty rule cleared them at 1.50 and 1.57 s. Swapping teams, reversing the list and adding 20 other moving players away from the interaction left all 96 pairs' results identical. Peak speed stayed at 6 m/s and the smallest centre distances were 0.6400002 and 0.640388 m. The same table on `integration/eleven` at `f9cb78b` reproduced `artifacts/contact/routes.json` byte for byte. A first local check had allowed the extra runners' starting points to move. It failed the roster comparison and was discarded. The probe now uses the same cloned starts as the contact drills.

**Reject this as a general replacement.** None of the 26 initially clear pairs collided. Two still took an unnecessary detour. At ±83°, 1.8 m/s and 4.8 m of approach, separation dropped from 0.889 to 0.658 m and arrival was 0.258 s later. The best improvement elsewhere was 0.833 s. An open-ground crossing does not establish that yielding near a ball is useful.

Next check the frozen rule on ordinary decisions in the 42 and 1004 development minutes and the supplied full-size opening. Count changes to intended strikes, closing down and support, whether the runner reached the ball, and audit actual collisions on live runs. Reject a response that steers a runner off a reachable ball or fails a movement check. A replay can show which commands would be changed. It cannot show the later actions that a live opponent would take.

## Does a sidestep cost a touch?

With the response still frozen, restore each player, the ball, the players' memories and gait just before the first of each consecutive group of proposed changes for one runner. Change that single target for **50 ms** and allow everyone to replan. Only include starts with a complete half-second horizon. The original branch must reproduce the unmodified frames and ordered events. Count whether the runner is in the first group to touch the ball before a boundary. A change in timing alone can change that count. Inspect the following second in those cases.

```sh
source cloud/env.sh
mkdir -p artifacts/contact
git fetch --no-tags origin evidence/eleven-minute
git show 95fe0836eb9194ff941a1879139892b937703212:minute.json.gz >artifacts/contact/opening.json.gz
nice -n 16 node research/contact/traffic.mjs artifacts/contact/opening.json.gz 42 1004
```

**Archived 11v11 only.** Reconstruct each runner's facing-based private tracks from kickoff and the recorded peripheral settings. The historical `7000c8c` sensor and the current sensor without gaze gave byte-identical proposals. Of 26,400 actionable observations, 455 would change, including 31 presses, 70 support runs, 30 pass requests and 19 carries. These include the previously reported Home 5 miss. Five pursuit steps and the pass at 27.10 s would change. The reconstruction does not say whether the pass would be struck. The later rebound clip lacks the prior observations. No integration seed was run.

**Short autonomous regressions.** Of 41 starts on 42, first touches inside half a second fell from nine to eight. On the unfamiliar 1004, six became eight in 45 starts. The three differences were as follows.

| Seed, decision tick | Original first contact | After one sidestep |
|---|---|---|
| 42, 1163. Away 7 receiving | Away 7 touch at 58.632 s | Home 9 touch at 58.660 s |
| 1004, 265. Away 9 carrying | Home 7 touch at 14.033 s | Away 9 strike at 13.619 s |
| 1004, 406. Home 7 chasing | Home 7 strike at 21.386 s | Home 7 touch at 20.466 s |

The last row is an earlier, different kind of contact by the same player. The first two rows change who gets there. Repeated situations in the same minute are correlated. These checks cannot establish a season-long gain.

**Whole minutes with every proposal enabled.** Count each 120 Hz step once if any player was constrained by another. Compare with a free copy of each runner, retaining posts. After the first altered action the two matches can follow different paths.

| Seed | Adjusted steps | Largest change in velocity | Passive contacts | Peak contacts in the audit |
|---|---:|---:|---:|---:|
| 42 | 681 → 408 | 1.811 → 1.157 m/s | 62 → 50 | 10 → 9 |
| 1004 | 343 → 355 | 2.848 → 1.136 m/s | 87 → 119 | 11 → 13 |

Both originals reproduced the ordinary game. Both alternatives replayed exactly. All four minutes passed the existing audit with contact-burst warnings. At 4.7763 and 49.4524 s in the alternate 1004, Home 8 struck while chasing. The previous 2.7 m/s preparation was winding down to 0.7 and 2.2 m/s. The actual boot travelled at 3.324 and 2.682 m/s respectively. These are further examples of the [motion discrepancy](trace.md). No new strike was requested.

**Keep it offline.** Less severe body impacts came at the cost of one reachable ball, extra contacts in 1004 and unnecessary delays on two clear routes. A future test should distinguish getting past another runner from reaching a nearby destination, using the intended destination and private tracks. The original bounds failure and the actual match motor stay unchanged.
