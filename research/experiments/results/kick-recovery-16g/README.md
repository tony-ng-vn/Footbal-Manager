# Phase 16G. Can the player continue moving after a kick?

Keep 16E as the moving recovery reference. Every candidate produced fewer moving finishes on the 120 repeated placements and on 24 new placements. None showed sustained controlled recovery to three seconds. No gameplay changes or training.

Each count requires the same start to pass at both 4 and 8 kHz. These are variations in ball placement on a single kicking motion, with a frozen checkpoint. The 24 new starts use seed 16703. They check placement sensitivity within that motion. They do not establish transfer to another player, motion or game.

| Controller | Early loss | Reached 1.8 s | Moving at 1.8 s | Verified third by 1.8 s | Control at 2.5 s | Moving on new 24 | Reached 1.8 s on new 24 |
|---|---:|---:|---:|---:|---:|---:|---:|
| 16E | 0 | 49 | 22 | 68 | 0 | 7 | 11 |
| F3-A | 0 | 44 | 11 | 68 | 0 | 5 | 9 |
| F3-B | 0 | 42 | 10 | 68 | 0 | 3 | 8 |
| F3-C readiness | 45 | 57 | 3 | 24 | 2 | 0 | 13 |
| G1 fixed 0.76 s | 52 | 34 | 3 | 15 | 1 | 0 | 8 |
| G2 W wider pose search | 0 | 43 | 11 | 68 | 0 | 5 | 9 |
| G2 V add velocity | 0 | 44 | 11 | 68 | 0 | 5 | 9 |
| G2 S add contact | 0 | 44 | 15 | 68 | 0 | 5 | 9 |
| G3 J steady jog | 0 | 34 | 4 | 68 | 0 | 2 | 4 |
| G3 R accelerating run | 0 | 32 | 4 | 60 | 0 | 0 | 7 |

The first five numeric columns use 120 as denominator. Early loss means loss before 1.36 s from motion onset. Reaching a deadline means avoiding a pelvis below 0.65 m, chest alignment below 0.65, and disqualifying body contact with the floor. Moving requires a clean strike, survival and two alternating supports, pelvis height above 0.80 m at 1.8 s, and a controlled final 200 ms with chest up above 0.8, forward speed above 0.5 m/s, absolute lateral speed below 1.2 m/s, horizontal speed below 3.5 m/s and absolute yaw below 1.05 rad. Third step separately checks right foot lift and advance. The late control check requires two supports by 1.8 s and a clean strike. Over the last 200 ms it uses the same tilt, lateral, horizontal and yaw limits plus minimum COM height above 0.80 m and combined load of at least 100 N for half the window. It drops the forward minimum unless scoring late movement.

## Findings

1. G1 isolates timing. F3-C's readiness rule preserved 23 more paired 1.8 s survivors than fixed 0.76 s and five more on the new panel. Both rules produced the same three moving successes on the old panel and zero new ones. Only one of those three verified the third step. The 97 individual runs across the two panels where readiness triggered at 0.76 s reproduced phase, initial rate, end time, moving and third-step flags. Across 240 old fixed entries the simulated foot was right-supported 239 times, once uncertain. The source appeared left-supported in all 240. The source labels are estimates. This association cannot establish causation.
2. The wide pose window alone cut moving finishes from 22 to 11, losing 14 and gaining three. It picked the last available frame on 230 of 239 old entries. A separate 288-run check changed only the window inside 16E. It produced identical paired outcomes to W on both panels, despite differences in some loss times. V reproduced A's choice and loss times on the old panel. Adding contact scoring to V recovered four placements without losing any, but added none on the new panel. S still lost 11 and gained four compared with E. It matched known support in only 36 of 239 entries. Source contact remained uncertain in 192. Classifying ambiguities and giving them a modest cost left many unverified selections. The 239 entries are 240 rate-specific attempts minus one pre-handoff loss.
3. The source-only screen chose CMU 16_36 for steady forward speed (2.81 m/s average) and 16_55 for the highest mean (3.59 m/s, accelerating). These speeds describe reconstructed motion, not an imposed root velocity. The player approached the switch at a median 1.54 m/s. Jog entry had a median 1.31 m/s absolute forward speed gap. The run selector chose one of its first three frames every time, all with ambiguous source contact. Although it raised later left supports after verified thirds from 24 to 47, it lost 18 of E's 22 moving finishes and gained none. The third-step cohorts also changed. These results test the specific clips and selector together.
4. The jog recording is short. Removing the repeat crossfade in all 35 potentially affected rate-specific trials changed paired moving from four to five on the main panel and left two on confirmation. The accelerating run never started its crossfade before loss on the main panel. The ranking is unchanged.
5. All 18 replays of paired 2.5 s survivors reproduced recorded outcomes. Only prior 42 showed a qualifying advancing landing after 1.8 s at both rates, one right foot landing under each of C and G1. Neither produced a following qualifying left landing. No controller combined paired 1.8 s movement and paired 2.5 s survival on the main panel. No new placement passed paired 2.5 s control.

The six new arms matched E on contact time, release, foot speed, launch speed and clean status in all 2,400 comparisons. The main median foot and ball speeds pooled across both rates were 16.07 and 16.47 m/s. All 56 second-motion starts failed before a switch at both rates. Of these, 40 had a paired clean strike. There is still no post-handoff transfer evidence.

## Next decision

Preserve E's short window. Test a contact requirement within it when the live state is clear, with an explicit fallback to E when no reliable candidate exists. Measure how often that changes the decision and whether it retains E's successful placements. Keep later alternating landings and controlled movement as separate checks. The present results give no reason to increase the PPO budget or change live match physics.

## Saved evidence

[The plan](protocol.md) defines the six variants and the kinematic contact labels. [Summary](summary.csv) gives paired counts. [Contact diagnostics](contacts.csv) counts individual entries, including both rates. W, V and S are the three G2 variants in order. J and R are the two G3 variants. The original lab logger also used up25 for chest alignment on longer survivors. Survival here is derived from the recorded loss time, as checked in the local recount.

[Cases](cases.csv) preserves the matched 16E and G2-S baselines that the next study needs. Each row identifies one placement at one physics rate. The other G arms and sensitivity checks are summarized here. Full replays still require the local motion data, policy and earlier lab scripts. The labels prior, new and fresh make up the 120 main placements. The confirm label means the 24 placements introduced in G. Other and alternate use the second kick. See [16F3](../kick-recovery-16f3/README.md) for the earlier controllers.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
