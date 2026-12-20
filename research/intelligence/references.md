# Experiment 001 · What to borrow from earlier work

**Decision.** Replay each available timing from the same starting world. The simulated outcome supplies a supervised target for each choice. At decision time the model sees only the current observation. Its scores estimate teammate reception under this particular set of movement rules and time limit.

## Evidence for paired replay

[Ali Shobeiri’s Inkling Football](https://github.com/alishobeiri/inkling-football/tree/0b8b9009aa49054d430f9682730e39ef40bcc025) uses a fine-tuned language model for one controlled footballer at a time. The [counterfactual teacher](https://github.com/alishobeiri/inkling-football/blob/0b8b9009aa49054d430f9682730e39ef40bcc025/training/counterfactual_teacher.py#L59-L100) restores the same simulator snapshot for each legal input, checks that the original branch reproduces the recorded outcome and saves examples with a unique winner. Its [evaluation guide](https://github.com/alishobeiri/inkling-football/blob/0b8b9009aa49054d430f9682730e39ef40bcc025/docs/HARD_EVALS.md) separates development from fresh confirmation fixtures.

If every choice succeeds or every choice fails, timing made no difference to reception. Keep those starts in the overall score and the probability training data. Separately examine the starts where timing changed the outcome. How often did waiting rescue a reception, and how often did it sacrifice one? Compare against each fixed choice. A score on handpicked decisive cases alone cannot estimate the gain in normal play.

[Nick Baumann’s 3v3 post](https://x.com/nickbaumann_/status/2131796222448894131) returned HTTP 403. The project brief reports a shared small network, evolutionary tournaments, curriculum and reward shaping, plus a separate model to evaluate candidate kicks. **These details remain unverified.** Scoring alternatives is relevant here. Tournament selection would discard useful per-action labels when we can cheaply observe every branch.

## Other mechanisms checked in public code or documentation

- [Google Research Football’s drill](https://github.com/google-research/football/blob/master/gfootball/scenarios/academy_pass_and_shoot_with_keeper.py) includes two attacking outfield players, a defender and keepers. Its scoring, possession-change and out-of-play terminations differ from our sustained-control test.
- [University of Seoul’s MESSI](https://github.com/UoS-CIDA-Lab/MESSI) distinguishes a command from its result. Inspect the requested approach time, actual impact and eventual control separately. [VMAS football](https://github.com/proroklab/VectorizedMultiAgentSimulator/blob/main/vmas/scenarios/football.py) enables dense rewards by default. A reward for waiting or passing could manufacture the behavior we want to measure.
- [MAPPO](https://github.com/marlbenchmark/on-policy) defaults to a shared policy. [TiZero](https://github.com/OpenRL-Lab/TiZero) uses curriculum and self-play. Revisit multi-agent reinforcement learning when multiple players adapt over sequences of decisions and exhaustive replay becomes expensive.
- [KU Leuven’s un-xPass](https://github.com/ML-KULeuven/un-xPass) separates selection, success and long-term value. [Laurie Shaw’s expected possession value example](https://github.com/Friends-of-Tracking-Data-FoTD/LaurieOnTracking/blob/master/Metrica_EPV.py) combines pitch control with a scoring-value surface. A safe reception can leave a team in a worse attacking position. This drill cannot measure that tradeoff, creativity or intent.

These are design comparisons. We did not run external training systems or reproduce their reported scores.
