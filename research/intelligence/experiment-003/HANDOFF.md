# Experiment 003 handoff

## Decision

Keep the 2v1 checkpoints available as controls.
Use constrained movement, individual sight histories and independent contact accounting in the [small match](../../../src/small-match/index.ts).
The small game has a different controller and motor.
It imports no trained weights from this drill.

## What the experiments established

1. The [published baseline](reference.ts) reproduced 5,707, 5,825 and 5,830 on the original 8,000 starts.
   Those starts are exposed.
   The [audit](audit/README.md) shows why a slight change in defender timing can reverse a result.
2. A [timing policy](competition/README.md) learned against a fixed defender.
   [Cross-play](crossplay/README.md) confirmed 117 extra receptions against the familiar defender and 104 fewer against an immediate one on the same 4,000 starts.
   Alternating practice cycled and ten learned defenders produced only two distinct policies.
   Training for denial alone increased loose balls.
3. [One return per practice play](experience/README.md) was enough to learn timing against a familiar opponent.
   Giving older rivals more practice did not establish a meaningful retention advantage.
   Do not claim deception or general tactical adaptation.
4. The [physical probe](execution/README.md) verified that the passer could change direction, alter the prepared swing and sometimes stop before contact.
   The [learned adjustment](adaptation/README.md) held its first command fixed for the matched comparison.
   Of 2,122 revised plans, 1,800 changed the kick and 276 flipped reception.
   The net gain of 76 missed the threshold and reversed against unfamiliar run lengths.
5. In a [fresh position check](robustness/README.md) only three of 22 gains survived both 10 cm defender shifts.
   On the [deadline check](revision/README.md) the update lost 35 quick deliveries while gaining 76 by the old deadline.
   Remembering all the velocity bins added just one reception over the single update on each new panel.
6. [Two positions](memory/README.md) reduced learned prediction error 900 ms into the trial from 49.60 to 33.16 cm.
   [Reach plus coasting](space/README.md) improved the next-contact probability estimate over coasting alone.
   Neither prediction experiment steered a player.
   [Real tracking](evidence/README.md) supports a limited extrapolation check and cannot reveal a player's intention.

## Reproduction and data boundaries

Each link above contains the relevant commands or the source of a deterministic replay.
The [overall protocol](protocol.md) and study protocols record split ownership.
The frozen [approach weights](adaptation/checkpoint.json), [motion forecasts](memory/frozen.json), [reach estimates](space/frozen.json), [history counts](revision/history.json) and [experience tables](experience/frozen.json) are in Git.
Do not copy the generated simulator or practice arrays from ignored artifacts.
Run the passive callback checks before revising a source pin.
The original possession loop came from 20e38b5.
The later cloud project on [kick strength](../power/README.md) uses separate ranges and choices.

Treat every published primary, transfer, robustness, diagnostic and example opening as exposed from now on.
Check overlapping work before reserving new ranges.
Keep the actual selection contrast and report failed thresholds, including clean control and turnover costs.
Use a single low-priority process on a shared machine.
The approach study lists training and replay time separately.
No GPU is required to replay its checkpoint.

## Next comparisons

For continuous football, inspect the first touch after a strike, time to stable control, field progress and the next conceded chance.
A possession that ends after a rebound can be useful without being a direct delivery.
Measure changes across independent opponents with common starts and both sides swapped.
Do not train on replay annotations or another player's private memory.
Check contact realism before optimizing a return that depends on pinched balls.
