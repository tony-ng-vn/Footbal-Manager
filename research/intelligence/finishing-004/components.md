# What did match practice change in the player?

## Plan before testing

The same kick can work because the runner reaches the right spot, turns to line up the boot, or requests a useful amount of power. Measure these separately before spending another round of training. Use the [open-play study](open-play.md) winner selected on 6041200–6041263. The player continues to see only a belief and the intended aim.

- Freeze the new player. On the same openings, put back only the inherited movement outputs, only the inherited facing output, or only the inherited swing output. The hidden layer and short forecast must match exactly in both players. Compare with a second pair of checks that remove the forecast or replace the power request with a constant maximum. This last request still needs an aligned, planted boot, finite preparation and a real collision.
- Keep the ordinary game, the inherited player with no further training and the equal-budget extra drill winner as baselines. Evaluate every eligible 4.8 s window from simulated 3v3 games. Use the same shot targets and apply the same early-stop parity check as the training study.
- Reserve 6044000–6044127 for a fresh check on the then-current recorded physics build. Use one low-priority worker, no new fits. Check both teams, opening plans and later plans together. Report the first plans separately. These seeds cannot select a new checkpoint.
- The first question is whether the advantage survives the newer build. Require a positive lower paired 95% limit on direct goals against both ordinary play and the inherited player. Keep the match-level [individual test](individual.md) separate. The component comparisons are diagnostic. Count rescues and losses against each alternative with errors clustered by game. A component with a positive lower limit is worth investigating independently. Do not add the differences together, since turning and movement may rely on one another. No difference alone establishes equivalence.
- If the historical validation fails, keep this new panel closed and diagnose only on the 24 development openings, 1450–1473. Do not tune on any evaluation here.

## Run

Use a full Git commit ID from the recorded engine. The loader reads that version of the game and the checkpoint helper in memory.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
py=research/intelligence/.venv/bin/python
"$py" -B "$lab/components.py" --revision "$(git rev-parse origin/main)"
```
