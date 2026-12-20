# Can a single player learn to execute a shot from a real approach?

Run from the repository root using the [existing environment](README.md). This study loads match build `bc7beb2` internally. On an interruption add `--resume` to the same training command. Completed fits are cached under `artifacts/finishing-004/`. In-progress fits restart from their original seed. Match states live in memory. Training stops after independent validation. Only a passing model may run `confirm`.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
py=research/intelligence/.venv/bin/python
"$py" -B "$lab/open_play.py" train --file "$lab/repeat-open-play.json"
"$py" -B "$lab/open_play.py" verify --file "$lab/repeat-open-play.json"
```

The [first decision test](transfer.md) showed a mismatch between a stationary finishing drill and shots that the regular 3v3 controller chooses at speed. This study changes the practice situation. It makes no change to the running game.

The [component check](components.md) restores individual movement, turning and power outputs to see which changes matter. The [full-minute check](individual.md) tests whether changing a single player helps their team.

## Plan before training

**Player.** Start every run with the same pressure-trained actor from [movement.json](movement.json), seed 422. Keep the observation limits, learned forecast, hidden layers and 10 Hz command rate. Center the player's lateral coordinates on the match controller's intended shot target, including corners. This translation is identical for every learned controller. The original controller still decides whether to shoot, change the plan or pass. Only a single player's requested direction, destination and swing can change.

**Openings.** Use the first eligible open-play shot intention, then the next eligible one after a 4.8 s window until less than 4.8 s remains. A shot intention aims at the opposing goal, even if the player is still lining up. Include every qualifying opening, even if no contact ever occurs. Generate snapshots from the ordinary match. Copy every player's memory, the world and both sides' motor state. First confirm that the original continuation reproduces every frame. All other players keep reacting. The actor receives only its own current belief and the current tactical aim. Stop the substitution on the first new touch signal, loss of sight and memory, change of plan or restart. The player's own physical follow-through still applies.

**Single intervention.** One group practices with these 3v3 snapshots. The control group practices in additional one-on-one situations from the prior balanced drill. Both update the same output parameters by augmented random search with the same noise, budget and selection set. The objective is a direct goal after the selected player's contact before anyone else's touch or an exit. No positional or arrival reward. In practice an irreversible failure may stop early. Check that the shortcut matches complete continuations.

**Budget.** One low-priority simulation worker. Three seeds (423–425) per group, 192 iterations, eight mirrored pairs and 72 openings per iteration. The direction scale decreases linearly from 0.027 towards 0.005. Check every 16 iterations including the unmodified actor. Highest total direct goals on selection wins. Break ties by earlier iteration within each run then lower training seed within each group. Keep both groups frozen before independent validation.

**Splits.** Use match build `bc7beb2`. The pilot's 24 matches (1450–1473) are development only. Practice on games 6041000–6041191. Select using 6041200–6041263. Independently validate using 6041300–6041427. Reserve games 6041500–6042011 for confirmation after a positive validation. No neighboring windows are split between sets. These are 3v3 seed numbers, independent of the 2v1 experiment runner.

**Decisions.** Report direct goals, rescues and losses, counts of first contacts and powered strikes, all goals for the attacking side before an exit, and the first window separately. Estimate a paired 95% interval over the original game clusters. Require the player trained in match moments to improve direct goal rate over both ordinary play and the inherited motor with lower limits above zero to confirm. To attribute an advantage specifically to the kind of practice, also require a positive lower limit over equal additional drill practice and a gain in at least two training pairs. Report first-window losses separately. One changed shot cannot establish that a full team will play better.
