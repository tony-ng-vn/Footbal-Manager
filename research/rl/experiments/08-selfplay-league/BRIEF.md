# 08 · A self-play league, then adapting when the opponent changes

Branch `utkarsh/selfplay-league`. Game: 3v3. Workers: 2.

## Question

Earlier gains kept vanishing against unfamiliar opponents.
Does training against a growing league of past selves and exploiters produce a team that climbs a ladder and stays ahead of styles it never met?
Can a team then adapt when the opponent switches style mid-game?

## What we know

- Habits learned against one opponent cost receptions after a switch: [saved experience](../../../experience/README.md) gained 28 over pooled practice and lost 101 against immediate play.
- [Opponent history](../../../intelligence/stopping/opponent-history/README.md) helped against stable tendencies and hurt against independent reactions.
- The research plan reserved self-play for when both sides have meaningful alternatives ([next steps](../../../intelligence/next.md)). The team now has several: support range and depth, option values, release timing, press or cover, gaze.
- The 11v11 coach adapts from a one-second touchline sample of possession, territory and pressure ([coaching.ts](../../../../src/eleven/coaching.ts)). That is the model for adaptation that respects private information.
- A 3v3 minute costs about a quarter of a second, so a league can play hundreds of thousands of games.

## Method to start from

1. Team DNA: one vector of a dozen or so numbers that sets the existing levers through the foundation's TeamSpec. Support range and depth, weights on shoot, carry and pass, patience at release, press-or-cover threshold. Keep it small and interpretable.
2. League training with prioritized fictitious self-play. Each generation the main team takes an evolution step against opponents sampled from the league, weighted toward those it loses to. Freeze the main team into the league at intervals.
3. Exploiters: now and then train a fresh team only to beat the current main team, and add it to the league.
4. Ladder: fit ratings over every league member on fixed ladder seeds as training proceeds, with the hand-written team anchored at 1000. This is the centrepiece.
5. Adaptation: games of two minutes where the opponent changes style at sixty seconds. An adaptive team picks among a few frozen league styles each second from a touchline sample only. Train the picker with an evolution strategy. Compare with the best single style.

## Evaluation

- Primary: rating and goal difference of the final main team against the hand-written team on final seeds, sides swapped.
- Generalization: against the held-out support profiles and against styles held out of the league.
- Robustness: train a new best-response exploiter against the final team with a fixed budget and report how far it gets. Do the same against the hand-written team for comparison.
- Non-transitivity: show the cross-table, not just the ratings.
- Adaptation: goal difference of adaptive against fixed on switch games with held-out opponent pairs.
- Exploit audit on every league member. A style that wins through contact artifacts is removed and reported.

## Ladder and media

The ladder over generations with every league member is the hero chart.
Clips: generation 0, a middle generation and the final team against the same opponent on the same seed.
A clip of the adaptive team changing shape after the opponent switches.
A chart of how the DNA drifted over generations.

## If the first result is null

Check that the levers in the DNA actually change outcomes one at a time.
Widen the DNA with the lever that moves results most.
If the league cycles, report the cycle. That is what the cross-table is for.

## Later

When experiments 02 to 06 have frozen policies, their TeamSpecs can enter this league as guests.
The orchestrator will send the paths.
