# What you can try on December 22

**Start with the [12 second match clip](<candidate/Player Lab.mp4>) or the [offline film guide](<Start here.html>).**
Open the HTML files in a browser and keep the folder together.
The 3D views need hardware WebGL 2.
The six films are silent.
None of these pages changes the live match.

## Try these in order

1. [One manager decision in 3D](<choice/See the decision.html>).
   Choose A and click First contact.
   Press B without changing the clock.
   Sol has already kicked in A and is still preparing in B.
   Click First contact in B to see Dale arrive.
   Neither outcome proves which plan is better.
   The [tactical view](<manager/One instruction.html>) also shows what the player actually saw.
2. [Two matched receptions](<paired/Watch a reception.html>).
   Follow the ringed player at 1x.
   The first real receiver moves 3.77 m in the measured second versus 1.56 m in the original match.
   Pressure differs and the real pass end is approximate.
   These are two [tracking examples](paired/HANDOFF.md) from [Metrica Sports](https://github.com/metrica-sports/sample-data), not footage or a general average.
3. [Where was the boot?](<gap/Where is the boot.html>).
   Remove just the touch cue.
   The original match uses one contact point per player.
   Its replay moves the visible foot into place.
   The [two-player test](<live/surface/Inspect the pass.html>) lets actual boot surfaces compete, but ends at first contact.

## What I would keep

The [three corrections](Joint.patch) share one ground calculation, remove a rounding discontinuity in the support run and make the forecast of a stopped ball exactly stationary.
[All 224 checks and the build passed](receipts/full-joint.md).
The bundler reported large chunks and replay outcomes changed.
In [108 comparisons on new starts](receipts/combined-notes.md), 102 previously diverged by over a metre for at least one player after very small input changes.
The candidate still diverged in four.
These comparisons came from 36 conditions on 12 seeds.
[Independent acceptance](validation/acceptance/HANDOFF.md) passed the mechanical checks and failed both movement screens.
The original local verification kit (omitted here) is a portable subset for the candidate and player viewer.
It excludes the newer research and the incoming branches.

## What still fails

The [deliberate step](step/HANDOFF.md) reduced one gap from 396 mm to 88 mm.
No supported touch arrived on time in five scenes.
[Opening the turn earlier](heading/MEASUREMENTS.md) gained 0.37 s going forward but lost 0.51 s on reversal.
The [pressure solver](persistent/stop/HANDOFF.md) still exerted force as boots separated in one test.
In [the keeper example](<keeper/Second touch.html>), removing the second touch delayed the goal by 313 ms.
The ball still crossed.
Keep these experiments separate from live play.

The [shot and pass map](<Shot map.html>) covers 100 match records on 14 seeds.
[Swapping all five numerical instructions](receipts/formation-notes.md) switched the shot leader in 24 of 24 paired comparisons on six seeds.
Changing one setting on one side is a different experiment.
In one [1063-pass game](quiet/HANDOFF.md), only one live shooting choice won and the player never started a shot swing.
The [long pass check](receipts/entry-notes.md) shows why a four-second cutoff missed six long entries.
The new [loft and launch comparison](flight/HANDOFF.md) missed its deadline and ran no trials.

## Utkarsh's work

The [download record](receipts/friends-downloaded.json) matches all 78 remote branch heads, including 13 new branches under origin/utkarsh.
The supplied account link returned 404.
The verified source is [the existing project](https://github.com/tony-ng-vn/Footbal-Manager).
I extracted two exact source snapshots in the Utkarsh folder.
These are source files with no installation or service running.
Your current checkout remains on review/opus-5.6 at fa0d8af.

- [Showcase at d014bdc](Utkarsh/rl-showcase/research/rl/SHOWCASE.md) includes eight learning experiments, a shot placement study and optional scanning.
  It contains the history of twelve of the thirteen branch tips.
- [Scanning enabled at d5f7213](Utkarsh/scan-rule/research/rl/experiments/10-scan-rule/REPORT.md) turns the additional look on by default in 11v11.
  The contributor reports more direct receptions and no clear goal effect.
  I verified the downloaded files against Git.
  I did not run their training, reproduce their reported gains or merge these experiments into the match.

## Record of work

[Reviewed sessions](receipts/closed-sessions.json) covers 9 initial delegated sessions and 43 project conversations.
All 52 ended and were settled.
The 8 am Central deadline applied to new experiments.
Interrupted owners recovered files and completed handoffs afterwards.
The [four late patch receipts](receipts/closing-archive-verified.json) check clean application and reversal against the frozen base.
The turn experiment has its [audit](heading/audit-final.log) and [measurements](heading/MEASUREMENTS.md), without a separate owner handoff or full-folder manifest.
This note predates publication of the review archive. The experiments remain separate from gameplay.
