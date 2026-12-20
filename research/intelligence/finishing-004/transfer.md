# Does a finishing drill help one player in a match?

**The duel winner failed independent validation. Keep the match controller.** On the 96 first opportunities, pressure practice produced 21 first contacts and 15 powered strikes versus 9 and 5 for the game. Yet the player trained under pressure lost the game's only direct goal and rescued none. One fewer goal in 96 cases cannot prove that the motor is worse. It fails the rule for taking this candidate to confirmation. The reserved confirmation matches stayed closed.

| Motor | First to touch | First to strike before another touch | Direct goals | All goals for the attacking team |
| --- | ---: | ---: | ---: | ---: |
| Game | 9 | 5 | 1 | 3 |
| Inherited forecast | 16 | 13 | 2 | 3 |
| Solo practice | 18 | 12 | 2 | 3 |
| Pressure practice (primary) | 21 | 15 | 0 | 2 |

The other two candidates each gained two goals and lost the original one. Their results were not used to switch the selected model. In the original 24 development openings, the first shooter's median speed was 5.28 m/s and median target distance was 13.10 m. The drill started at rest 4–8 m from the line. Reviewing 181 non-overlapping intentions across the full 24 minutes showed slower approaches later on, with 1.58 m/s median speed after the first plan. Future studies must include early and later opportunities.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/transfer.ts" --first 1450 --count 24 --details
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/transfer.ts" --first 6040001 --count 96
```

The controlled drill starts the player at rest with a ball ahead. In live play a player may be moving in a different direction, turning, recovering or facing several opponents. The important comparison is whether a new execution policy helps the same player at the same moment in a simulated match.

1. Generate the existing 60 s 3v3 match. Take the first open-play decision aimed at the opposing goal with at least 4.8 s remaining. Include the approach before a swing if the original player has already selected the goal. Use one opportunity per seed. No subsequent touch or goal enters eligibility. Keep seeds with no opportunity in the count.
2. Copy the pre-decision state, all six memories and leg states using the existing checkpoint routine. Check that resuming ordinary play reproduces the original frames and events. When testing a candidate, change only that player's desired movement, facing and swing. Preserve the original decision system, all other controllers, world state, ball and timing. End the substitution when that player changes intention, takes a new touch, loses the ball observation, or play stops. The baseline controller keeps observing. Both teams use the same weights by reflecting the pitch into attacking coordinates.
3. Count a direct goal if the selected player contacts the ball and scores into the opposing goal before any other player touches it or the ball goes out within 4.8 seconds. Also count new touches, powered strikes, and goals following a deflection. Count one outcome per opening. The current player can aim at either corner. The initial learned motor only knows the goal center. Keep that limitation visible.
4. Use 1450–1473 for development only. Compare the existing controller, inherited forecast, equal solo practice and pressure practice. Use independent 3v3 openings 6040001–6040096 for validation of a frozen candidate. Only if it improves direct goals over game rules with more rescues than losses, continue with 6040101–6040612 for confirmation. Require the paired 95% lower limit to exceed zero to claim a benefit on confirmation. Use a distinct test if player code or physics changes. A single decision test cannot justify replacing decision-making throughout the game.

This is an isolated research replay. No trained controller is installed in the match, and the test uses no network or rendering.
