# What did the overnight work change?

**Run a match on this branch and you will see the original game.**
The engine is the one reviewed at [fa0d8af](https://github.com/tony-ng-vn/Footbal-Manager/tree/fa0d8af952a83b95c6d4e3617247448be6d6aa90).
This folder puts the other versions side by side for review.
One proposed change fixes three mechanical problems.
The rest of the work explores how to make a footballer receive, turn and play a ball under pressure.

## Watch one pass

Download the [91-second film](Playback/FirstTouch.mp4) or download [Start here.html](<Start here.html>) and open that file locally in a browser.
The page contains six films, nine interactive views and nine WebGL labs with alternatives.
GitHub's source viewer cannot run the page.
The clips are silent.

| Start | What you see | What it establishes |
| --- | --- | --- |
| 0:00 | Red 9 tries to keep the ball with Blue 10 closing | An 11v11 replay with all three proposed corrections. The foot is still estimated. |
| 0:12 | Two players race for a pass | In a controlled drill, swinging changes who gets there first. Both runs follow fixed lines. |
| 0:26 | One runner strikes or misses a wider ball | Either foot can make contact in the drill. The runner cannot yet be knocked off balance by the ball. |
| 0:40 | Two ways of drawing the same kick | The visible shoe can miss the ball while the recorded impact stays the same. |
| 0:56 | A receiver tries to pass immediately | The early pass trial created 11 new immediate losses and avoided two. It was rejected. |
| 1:19 | The original match | Compare this with the opening. A single possession cannot tell us which simulation is better. |

## What can we trust?

- The [baseline audit](baseline-audit.md) describes the original game.
  See the [match records](audit/matches.csv) and seven independent critiques covering [physics](audit/A.md), [decisions](audit/B.md), [biomechanics](audit/C.md), [team play](audit/D.md), [graphics](audit/E.md), [architecture](audit/F.md) and [the manager's experience](audit/G.md).
- [Joint.patch](Joint.patch) shares one ground calculation, corrects rounding in support runs and stops a projected ball exactly at rest.
  In [108 comparisons drawn from 12 fresh seeds](receipts/combined-notes.md), a tiny sideways change to the ball moved at least one player over a metre away from the unperturbed run in 102 comparisons before the change and four after it.
  These are repeated comparisons within versions, not 108 independent matches.
- [Independent validation](validation/acceptance/HANDOFF.md) passed the mechanical checks and failed both movement tests.
  The [full-match results](receipts/full-joint.md) show that changing the mechanics also changes outcomes.
  They do not establish that players move more like people.
- [Meeting a real pass](step/HANDOFF.md) remains the central problem.
  A deliberate step closed much of the gap, but none of five scenes achieved an on-time touch with the other foot supporting the player.
  Read [running onto the pass](runline/HANDOFF.md), [turning](heading/MEASUREMENTS.md), [the visible boot](gap/HANDOFF.md), [boot contact](live/surface/HANDOFF.md) and [balance](body/HANDOFF.md) together.
  They test different parts of the same movement.
- [One instruction](manager/HANDOFF.md) and [one player in 3D](choice/HANDOFF.md) show what changes when a manager acts.
  [Two real tracking comparisons](paired/HANDOFF.md) and [a 100-match shot map](receipts/shot-map-notes.md) help distinguish a striking example from a broad pattern.

## Where the code lives

The [match](../src/eleven/), [shared simulation](../src/small-match/), [body and rendering](../src/body/) and [earlier motion studies](../research/human-motion/) are in the original tree.
The [52-session index](SESSIONS.md) leads to each line of overnight work.
Repeated titles indicate iterations.
Read each report before its code, especially the rejected approaches.
The [patch index](PATCHES.md) covers 153 patch files and 24 additional diffs, including earlier attempts and incremental changes.
Do not apply the whole directory together.
The [research notes](SOURCES.md) distinguish outside ideas from measured results.

The contributor's [learning showcase](Utkarsh/rl-showcase/research/rl/SHOWCASE.md) and [scanning trial](Utkarsh/scan-rule/research/rl/experiments/10-scan-rule/REPORT.md) are separate snapshots.
Their research trees and corresponding changes to the match are kept together under [Utkarsh](Utkarsh/README.md).
Their reported training gains were not independently reproduced here.

## Check the evidence

Run from the repository root with Node 24 or later, Python 3, Git and installed dependencies.
The comparison script uses a temporary copy of the pinned commit.
It leaves the live checkout alone.
A shallow clone must contain the original commit.

```sh
python3 -B overnight/cloud/verify.py --tests overnight/Joint.patch
python3 -B overnight/receipts/combine-score.py
(cd overnight && shasum -a 256 -c PATCHES.sha256)
```

The publishing check reran the original [220 tests](receipts/baseline-tests.txt) and [build](receipts/baseline-build.txt), the candidate [224 tests](receipts/candidate-tests.txt), and [two short comparisons with repeats](receipts/replays.jsonl).
The [overnight candidate build](receipts/package-joint-build01/proof.json) and full matches are earlier evidence.
Both builds reported bundle size warnings.

This is a review archive.
It omits private session data, machine logs, repeated working directories, bulk raw traces and third-party input datasets.
Some historical reports refer to those local files and use machine-specific commands.
Local paths were normalized in supporting files.
The original patch bytes are preserved in [the checksum list](PATCHES.sha256).
