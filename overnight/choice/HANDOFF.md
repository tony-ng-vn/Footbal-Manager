# See the decision

**Sol gets the kick away in A. Dale touches first in B.**
Open [See the decision.html](<See the decision.html>) by itself in a browser with JavaScript and hardware WebGL 2.
It works offline with no server, asset folder or installation.
The file opens paused at 10.75 seconds.
These two recorded outcomes cannot rank the manager settings.

## Watch the difference

1. Leave A selected and click **First contact**.
   Home 10 Dani Sol stretches to strike the ball.
   Press **B** without moving the clock and look at his boot.
   At that same instant Sol is still preparing his pass in B.
2. In B, click **First contact** again.
   Away 8 Owen Dale gets there first.
   Press **A** to see where the ball has gone by that time after Sol's kick.
3. Use **Next touch** in either plan to see who touches back.
   **Rewind** followed by **Play** shows the approach and pauses on the decision.
   **Choice** returns directly to it.

Use the A and B keys or the top buttons to pause and switch in place.
A contact row jumps to that plan and time.
Use Space or the pitch to play, left and right to step by decision, and the slider for physical steps and exact event times.
The reading under Sol's request opens his private estimates of the other 21 players.
The contact cards keep his original choice while the current request changes with play.
**All events** preserves the ordered log, including ties, control and swings without contact.
Turn Names off or switch to High if a shirt blocks the view.
All 22 uses a hollow locator around the same ball.

| Match time | A, Home directness 0.32 | B, Home directness 0.65 |
| --- | --- | --- |
| 10.75000 s | [Sol requests a pass to Reed.](stills/01-choice.jpg) | [Sol moves to set up a pass to Beck.](stills/08-choice-b.jpg) |
| 10.90385 s | [Sol strikes.](stills/02-sol-strike.jpg) | [Sol is still setting up.](stills/03-sol-waits.jpg) |
| 11.07242 s | [The ball has moved on.](stills/05-a-same-time.jpg) | [Dale makes the first new touch.](stills/04-dale-first.jpg) |
| 11.33086 s | Dale has yet to touch back. | [Sol touches back.](stills/06-sol-returns.jpg) |
| 11.52500 s | [Dale touches next.](stills/07-dale-next.jpg) | Sol has already touched back. |

Also see [Dale's empty swing](stills/09-miss.jpg), [the full pitch](stills/10-field.jpg) and [the narrow layout](stills/11-phone.jpg).
All eleven stills came from the single hardware check.
No film was made.

## What actually changed

I changed only Home plan.direct before kickoff in the corrected 83167 fixture.
The same 22 players, seed, ends, kickoff, opponent, pitch, rules, abilities and coaches ran from the start.
The 9.55 to 12.45 s window comes from two 24 s recordings.
There is a later automatic Home support adjustment in B at 15 s, outside this window.
The full stream comparison includes it.

At decision 215 Sol has the same private input in both runs, with Dale 0.715 m away and the ball in sight.
Reed is in sight and the reading of Beck is 0.60 s old.
Only Sol's request changes at this decision.
In A his requested boot swing is 11 m/s.
The ball leaves at 3.237 m/s, and Reed does not receive that pass.
In B he requests no swing at the choice.
His intended target later changes to Holt, so that name appears when he touches back.
Dale's 11.03333 s control entry in B follows earlier contact and adds no new impulse.

The camera, time and shirts are shared.
At A's strike, Sol's illustrated boot is within 0.03 mm of the ball in A and 350 mm clear in B.
At B's first touch the two ball positions differ by 0.212 m, or about 24 pixels on the captured desktop pitch.
By 11.525 s the separation is 0.478 m.
One second after the choice, Sol's positions differ by 0.770 m and the ball positions by 0.533 m.
See [same-time measurements](checks/paired.json) and [the original manager evidence](../manager/HANDOFF.md).

## Where the picture can mislead

**The match uses one effective contact point per player.**
The shoes and the choice of foot come from the existing animation.
They do not adjudicate physical contact.

- The rig can anticipate a later touch.
  The featured joints first differ by over 1 mm at 10.60833 s and by as much as 37.3 mm at the choice, even though both roots and ball still agree.
  In plain matches stopped at the choice, all 216 records per plan matched their longer runs exactly.
  Both plans share the 215 earlier records.
  The first differing measured root is at step 1293, 10.775 s, and the first differing measured ball position is at step 1309, 10.90833 s.
  The earlier 10.90385 s strike is between physical steps.
  At that instant the recorded ground point and B's interpolated ball differ by only 0.0093 mm.
- At 11.90000 through 11.95833 s in A, Dale's displayed shoe overlaps the ball by over 5 mm on eight samples without a new touch.
  At 11.925 s the overlap is 29.71 mm in Pitchside and 28.74 mm on the original candidate timeline.
  The simulated marker is 94.37 mm outside nominal contact spacing.
  The surrounding actual impulses are at 11.55 and 12.13538 s.
  I kept the discrepancy visible.
  See [the comparison with the original](checks/discrepancy.json).
- On both tested layouts, four common early touches per plan at 9.68333, 9.69167 twice and 9.70000 s have 5 to 6 mm shoe gaps in All 22.
  This lower-detail mesh changes the surface while the bones agree.
  All four featured impacts were within 2.36 mm in all six camera and layout combinations.
  See [the contact rows](checks/detail.json) and [the full surface scan](checks/all-players.json).
- Dale requests swings without contact on ticks 214 to 216 in A and 214 to 220 in B.
  Sol's empty interval in B spans ticks 246 to 250 and continues past the last displayed tick, 249.
  All 79 in-window samples from these intervals were clear of visible shoe overlap on the close check.

## How I checked it

The game runs during capture only.
The one-page viewer contains the frozen recordings, original motion data, match rig, stadium, ball turn data and one scene.
No camera or later event can change a decision.
The shared camera uses both recorded paths for framing.
Physical positions are sampled at 120 Hz and the private reading and request update at 20 Hz.
A fractional event uses its exact horizontal ground coordinates and the adjacent recorded steps for interpolation.
Displayed ball height is clearance above the grass.
Spin comes from the existing turn archive.
The screen clock rounds match seconds to five decimals.
The source notices under **Notes and credits** include CMU motion capture and NSF EIA-0196217, Three.js and meshoptimizer.

- [Capture](checks/source0.json) matches all 481 raw samples per arm against the [pilot](../manager/checks/pilot.json).
  The 76 A events match the same-length prefix of the [candidate recording](../candidate/episodes.json).
  B has 60 events over 24 s.
  The first 31 events agree between plans.
  The [branch receipt](../receipts/touch-branches-pilot.json) also agrees on the relevant observations, choices, aims, benefits and contacts.
  The [crossover study](../receipts/crossover-notes.md) concerns whole plans and longer games, so it cannot tell us which scalar is best here.
- [Playback checks](checks/proof-primary.json) matched 698 step records including 15,356 player positions, 118 private readings and 48 ordered clip events against the [untouched map](<../manager/One instruction.html>).
  The map's rounded path bytes match exactly.
  The maximum distance from full precision due to the 2 mm grid is 1.403 mm.
  There are 43 impulses and five controls.
  All 722 round trips at 361 shared instants and all 48 selected events returned exactly, including 12 selections with another event at the same time.
  Four speeds on each arm visited every distinct contact time and stopped at the choice and end.
  Six deliberate corruptions were rejected.
- [Plain match and rig checks](checks/integrity.json) matched all six 24 s streams across the three pairs, including a repeated input, for 2,886 samples and 363 events.
  On the primary pair, 118 decision poses matched the original rig across 57,112 bone matrices and 722 ball orientations.
  Repeating A produced identical archive data.
  Omitting the probe gave the same streams and replays.
  All 349,448 bone matrices matched when reversing the full primary clock and switching from Pitchside to All 22.
- [Pressure control](checks/proof-control.json) used the same inline module with Home press 0.64 and 0.86 on 83167.
  Arlen moved 0.115 m differently after a second and the ball still agreed.
  Sarr still made both touches at 3.13345 and 4.10314 s.
  [Away directness](checks/proof-away.json) tested 9898009 after the module was frozen.
  Noor's 0.65 carry-labelled strike led to Ellis and his 0.32 pass led to Reis.
  These are known development examples.
  Neither extra case was packaged as another page or tested in the browser.
- Strict TypeScript and [39 targeted tests](checks/targeted.tap) passed.
  No full release suite or acceptance seeds were used.
  [The feedback record](feedback.json) retains the original failed interpolation, a 24.65 mm held-sample gap, 12 lost tied selections, label collisions and the corrections.
  The framing checks covered 198,450 view states over 25 canvas sizes and three angles.
  They check projected positions and bounds.
  They cannot establish readability or visibility of every pixel.
  A sampled ray was blocked at Noor's second-plan strike.

## Hardware and scope

One [offline hardware check](checks/metal.json) ran after the CPU gates on installed Chrome 159 and Apple M4 Pro Metal.
An isolated temporary profile opened one local page, with one canvas, 22 skinned players, 484 bones and one ball.
It was ready in 1.079 s and closed within a 4.042 s admitted job.
The guard sampled 3.55 CPU seconds and a peak 1,256 MiB.
All 23 inspections completed with no reported errors or external requests.
The player positions and ball spin matched, with maximum ball position error below 0.000000000000001 m.
The [before](checks/before-hardware.log) and [after](checks/after-hardware.log) process records agree.
The hardware slot was released at 13:01:58 UTC.
No browser was left running by this work.

I reviewed the saved desktop and narrow stills.
The close angle can crop peripheral players and overlapping players can obscure each other.
The 390 by 844 layout requires scrolling for the lower comparison card.
An actual phone, other browsers, sustained playback performance and an independent spectator's recognition of the play remain unverified.

## Rebuild or review the source

The isolated checkout is `$EXPERIMENT_CHECKOUT`.
HEAD stayed at `fa0d8af952a83b95c6d4e3617247448be6d6aa90`.
The work is local and uncommitted.
There were no installs, changes to the original checkout, commits, pushes or release changes.
The [checked inputs](inputs.sha256) include Candidate SHA-256 `2229b05eca02ff3f4fadda3f88d706d28cdd19dec66a41ce63cac52c6974b224`.
Candidate already includes Joint.

Choose one route in an isolated checkout.
Run git apply --check --whitespace=error-all on the chosen patch before applying it once.

- Use [choice.patch](choice.patch) from the reviewed base.
  It includes the exact Candidate bytes, then the incremental source.
- Use [choice-after-candidate.patch](choice-after-candidate.patch) only with that exact Candidate already present.
  It adds 22 files under research/phase1/choice and changes no existing file.

[Both routes](checks/patch-check.json) applied and reversed strictly in a private index and object directory.
Both produced tree `a5668040740543ad8a7c44c3e5e77175cfa223da` and matched all 76 working source files.
The disposable index and objects were removed.
[Rebuild instructions](REBUILD.md) list inputs, commands and the focused tests.
A [fresh rebuild](checks/recipe.json) reproduced the HTML, compressed recording and three primary reports byte for byte.
The HTML SHA-256 is `35eb659dacf78a056ec6a8345bde7b01f0bf08ba25f7c25b41b24da5f520acad`.

Use [SHA256SUMS](SHA256SUMS) from this folder with `shasum -a 256 -c SHA256SUMS`.
The standalone `node --single-threaded verify-package.mjs` reads only the saved package and receipts, without executing the page.
The additional check-surfaces.mjs and check-detail.mjs scripts require the patched repository as the working directory and its existing dependencies.
They use the existing headless geometry path only.

The shared low-priority slot admitted one bounded job at a time.
See [job accounting](budget.json), [the ledger](cpu.jsonl), [the original protocol](protocol.md) and [coordination reads](checks/coordination.txt).
The local wrapper used agent-process with a 110 s outer limit for queueing and a separate 26 s CPU-job wall limit after admission.
It temporarily linked existing dependencies only for jobs that needed them and removed the link each time.
The hardware job was charged the full 30 s allowance.
Use an equivalent fresh CPU admission wrapper under a new allocation for future builds.
The start, preflight, hardware and cleanup scripts are historical records.
The hardware reservation is closed.
Historical freeze lists name scratch files that were [removed after hash checks](checks/cleanup.json).
Only SHA256SUMS describes the final folder.

## Next decision

Have a viewer identify who reaches the ball first at normal speed with the contact cards covered.
Use that observation to decide whether the replay communicates the choice clearly enough.
Investigate the shared late shoe overlap separately before any integration.
