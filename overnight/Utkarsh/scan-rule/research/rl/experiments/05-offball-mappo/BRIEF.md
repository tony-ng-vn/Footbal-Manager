# 05 · Can three players learn where to stand?

Branch `utkarsh/offball-mappo`. Game: 3v3. Workers: 2.

## Question

Players without the ball follow a hand-written support policy.
Can multi-agent learning with shared weights improve their positions so the team wins more?

## What we know

- [team.ts](../../../../src/small-match/team.ts) maps a private belief to a support or cover target from two numbers: preferred passing range 7 m and screen depth 0.42.
- [The off-ball pilot](../../../small-match/team/README.md) changed only those two numbers. A deeper screen finished five goals ahead on eight held-out openings with large uncertainty. All 120 games triggered the rapid-contact warning.
- Every matched ball path changed when the profile changed, so positions do drive outcomes.
- The 3v3 minute has about 1.2 goals, and 146 of 688 passes were direct receptions.
- Each player has its own view and memory. The policy must keep that.

## Method to start from

1. Residual action: the hand-written target plus a bounded learned offset of a few metres. Zero offset at the start, so the first policy is the baseline.
2. Observation in the player's own attacking frame: own position and velocity, the ball with its sighting age, the nearest teammates and opponents with ages, whether the team is attacking, and the hand-written target.
3. Shared weights across the three teammates. Hold each action for several observations to avoid jitter.
4. Multi-agent PPO with a centralized critic used only in training. Say plainly in the report that the critic saw the true state and the actor did not.
5. Control: an evolution strategy on the same small network, and a search over the two profile numbers alone. The learned positions must beat the best two-number profile, not just the default.
6. Reward: goals for and against. If shaping is needed, pre-register it and report the unshaped result.

## Evaluation

- Primary: goal difference per minute against the baseline on final seeds, sides swapped.
- Against the held-out support profiles and against the best two-number profile.
- Direct receptions, turnovers, shots, distance covered per player.
- Exploit audit. A policy that wins by pinning the ball between boots does not count.

## Ladder and media

Ladder over updates, with the two-number profiles as fixed opponents on it.
Clips: same seed, off-ball runner highlighted, baseline run beside learned run with the pass that follows.
A heat map of where each role stands before and after makes a good card.

## If the first result is null

Check whether the offset bound is too tight or the action too frequent.
Split attack and defence into two heads.
Train against a mix of opponents so the policy cannot overfit one shape.
