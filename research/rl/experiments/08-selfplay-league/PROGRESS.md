# Progress: experiment 08, self-play league

Written 2026-12-22 14:50 IST, last updated 15:58 IST. **The experiment is finished and committed.** Nothing is running. Check every claim here against the files before relying on it.

- Branch `utkarsh/selfplay-league`, worktree `/Users/utkarsh/Desktop/github/Footbal-Manager/.claude/worktrees/agent-a2f26891ce9c6b06f`. Head: run `git log --oneline | head -1`.
- Never push, never commit on `main`, never write to `coordination`. Stay in this folder.
- Python: `/Users/utkarsh/Desktop/github/Footbal-Manager/research/intelligence/.venv/bin/python` (the venv is in the main checkout). Run from the worktree root with `RL_WORKERS=2 OMP_NUM_THREADS=1 VECLIB_MAXIMUM_THREADS=1`.
- Every stage needs `RL08_TOKEN=$(cat artifacts/rl/08-selfplay-league/chain.token)` or it refuses to start.

## Done

| What | Result | Where |
| --- | --- | --- |
| Lever test, 9,200 games | 11 of 12 genes live, `gaze` dropped | `levers.json` |
| League rounds 1 to 3, generations 1 to 64 | 22,272 league games, 10,516 exploiter games, 8 exploiters | `league.json`, `logs/league.jsonl`, `logs/exploiters.jsonl`, `specs/` |
| Ladder, 32 selection openings, 29 members, 25,984 games | Plateau from generation 44 (1501 to 1512). No three-way cycle. | `ladder.json`, `crosstable.json` |
| Final team frozen by the registered rule | Generation 56, 1512 [1490, 1534] | `specs/final.json` (label "League champion"), `ladder.json` field `final` |
| **Final score, once, 128 final openings** | **+1.47 goals per game [1.38, 1.56], bootstrap [1.38, 1.56], gained 128, equal 0, lost 0, W/D/L 223/32/1. Verdict: win.** | `evidence/final.head.json`, `results.json` |
| Held-out profiles and held-out styles, 32 final openings each | +1.47 [1.34, 1.60] and +1.55 [1.42, 1.68], both gained 32, lost 0 | `evidence/final.panel.json`, `evidence/final.styles.json` |
| Exploitability, 4,432 training games per target, 64 final openings | Exploiter of the champion: -0.52 [-0.65, -0.38]. Exploiter of the hand-written team: +1.47 [1.33, 1.61]. | `exploitability.json` |
| Adaptation, six held-out switch pairs, 32 final openings | Coach minus best fixed style: -0.04 [-0.20, +0.12], gained 14, lost 14. Null, as registered. The coach settles on one style in the first five seconds of every game. | `adapt.json`, `adapt.picker.json` |
| Audit, 28 members, 48 games each | 85 to 100% of every member's goals are clean shots, no replay audit error. One suspect by the flag rule (generation 20). Nobody removed. | `audit.json` |
| Knock-out of the champion | With `shoot` reset it is level with the hand-written team (-0.11 [-0.37, +0.15]) and has fewer contact bursts than it. | `evidence/knockout-final.json` |
| 11v11 transfer, 12 final openings, 600 s | Loss: -0.29 [-0.48, -0.10] head to head, -0.46 [-0.76, -0.15] against the low block | `transfer.json` |
| Media | Five clips, eight recordings in `/Users/utkarsh/Desktop/github/Footbal-Manager/artifacts/rl-showcase/08-selfplay-league/replays` | `media.json` |
| Report, card, compiled results | Complete | `REPORT.md`, `card.md`, `results.json`, `dna.generations.json` |

Totals: 93,068 games, 100,980 simulated minutes, about 4.2 CPU hours (estimate, see `results.json` field `simulations`).

## Left to do

Nothing is required. Optional:

1. **Guests from other experiments**, if the coordinator sends spec paths:
   `ladder.py --seeds 32 --final main-g056 --guest name=<spec path> --label name="Shown name"`, then `compile.py`.
   **Always pass `--final main-g056`. Never `--final auto` again**: the top six checkpoints are within eleven points of each other and a refit could move the label.
   This path has not been run end to end. A guest's module files must exist at the same repo-relative path in this worktree. Adding a guest refits every rating, so the ladder numbers quoted in `REPORT.md` and `card.md` (1512 [1490, 1534] and the generation table) need updating afterwards.
2. **Watch the clips.** Nobody has watched video of any opening. The recordings were checked by their data only: labels, scores, goals inside each window.
3. A second training seed, and a league on a pitch with a goalkeeper, are the obvious next experiments. Neither is part of this one.

## Decisions taken

- **Final team.** The main checkpoint with the highest rating on the 32-opening ladder, registered in `REPORT.md` before round 3. It picked generation 56. It is one of a plateau (generations 44 to 64 are inside each other's intervals), and the report says so.
- **What the league learned.** The champion shoots on sight: 10.0 shots and 0.5 passes per game against 2.4 and 7.3 for the hand-written team, `shoot` on its 20 m limit. The 3v3 pitch has no goalkeeper. The knock-out shows the whole margin over the hand-written team is the shot gene, and the 11v11 transfer check is a loss. **Nothing is proposed for promotion to the game.**
- **Exploit flags.** The champion has 10.4 contact bursts per game against 8.1 for the hand-written team in the same final games and 0.49 concentrated-contact flags against 0.07. The report states this as a caveat. The rule, written before the 48-game audit ran, was to remove a member only if its goals follow contact bursts. The audit marks generation 20 as suspect on bursts (13.2 a game against 8.2 and 8.5 in the mirror), but 94% of its goals are clean shots and 2% follow a burst. No member is removed.
- **First audit run.** `evidence/audit-r2-12games.json` used 12 games per member and compared only with the same-game opponent. It flagged 8 of 19. `audit.py` now uses 48 games and the comparison its own header states. The report discloses both runs.
- **Adaptation clip.** The coach never changes style after the opponent's change, so the `adaptive-switch` clip shows that and its caption says so. No change was staged.
- **CPU hours.** The per-game timer ran through laptop sleeps. `compile.py` estimates CPU time from the lower-quartile generation cost. Do not report the raw timer sum.
- **Do not edit `dna.ts` or `check.ts`, and add no `.ts` file under this folder.** The match cache key hashes every `.ts` file here. A change discards 26,000 cached ladder games.

## Must be disclosed in any handover

- Shared change, commit `db1cfda`: `ModuleContext.touchline` in `research/rl/core/spec.ts` and `arena.ts`. Default replays byte-identical (sha256 in `REPORT.md`, Shared changes).
- Incident: at 03:53 this session overwrote experiment 02's `chain1.sh` in the shared scratch folder. The coordinator was told and experiment 02 has dealt with it. Details in `REPORT.md`, Incident.
- The 12-game audit and the rule correction above.
