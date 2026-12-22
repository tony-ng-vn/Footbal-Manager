# Why Away 6 appeared to reach the pass

[Open Where is the boot.html](<Where is the boot.html>) directly from disk.
The page is self-contained and can be moved on its own.
The [first image](checks/comparison.png) compares the cued replay with the unassisted stride.
Select "Replay without this cue" to see the [same replay with only that touch removed](checks/control.png).
"Show guides" hides the annotations for an unobstructed view.

The game's contact disc reached the ball while Away 6 was stepping sideways.
The resulting touch cue moved his right boot onto the ball in the replay.
The nearest unassisted shoe surface was still 396.422 mm clear at that instant.
This explains an apparent touch in one reviewed replay.
It cannot tell us whether a footballer could have deliberately reached the pass.

## What the game measured

The original Away 11 pass in 11v11 seed 2201 starts at 4.715341770497051 s.
The picture stops at 6.050787320338174 s, tick 121, substep 0, step 726 plus 0.0944784405809191 at 120 Hz.
The command was receive with zero swing.
The [interval check](checks/replay.txt) matched all 162 incoming intervals in position, velocity and spin.
Rounding back to the step boundary would move the ball 5.158504 mm.

The [incident](checks/clock.txt) places the ball centre at (0.5206497213492275, 6.084833341236833, 0.11) m in pitch coordinates.
The original proxy is a single horizontal disc centred at (0.48718087278781175, 5.87752171739305) m about 40 cm ahead of the player.
It cannot identify a foot.
The 100 mm disc and the 110 mm ball meet at 210 mm in the horizontal sweep, closing at 6.868776 m/s.
The ball bottom was on the pitch and passed the separate 120 mm height limit.
Reintegrating to the exact recorded fraction gives 209.995889 mm between centres.
The 0.004111 mm difference comes from using the integrated trajectory in place of the straight sweep segment.
The unassisted right toe marker was only 18.2 cm forward and 41.6 cm to the player's right.

## Which surface was closest

The table gives signed surface distances in mm to the recorded ball.
A negative number means that the model slightly overlaps the sphere.
The nearest material outside the shoe group was a sock in all three cases.

| Applied pose | Closest shoe | Shoe gap | Sock gap |
| --- | --- | ---: | ---: |
| Replay with this cue | Right | -0.054336 | 158.522681 |
| Same replay without this cue | Left | 370.042495 | 404.817686 |
| Unassisted gait | Right | 396.421845 | 425.690679 |

The separate 55 mm right toe marker had 404.208848 mm clearance.
It overstates the actual nearest shoe gap by 7.787003 mm.
The closest right shoe triangle in the gait pose was face 24862.
See [surface checks](checks/surface.txt) and [coordinates, matrices, faces and projections](evidence.json).

The two replay views use the actual viewer ball, 0.257152 mm higher than the recorded ball.
With that sphere the cued right boot overlaps by 0.001350 mm, below visual resolution.
The replay root and gait root differ by 0.147605 mm.
The generator preserves these differences.
The expanded measurement notes on the page distinguish the recorded reference from what the viewer draws.

## What caused the difference

The [single-event test](isolation.json) used the normal 400-frame opening with the same actor root, source timeline and ball.
Removing just this cue left 31 events, put the right shoe 387.928961 mm away and made the left shoe closest.
All 13,451 applied world vertices then matched the replay with no cues.
Adding this cue alone reproduced all 13,451 vertices of the original 32-event pose.
Restoring the full list repeated that result.
This isolates the presentation effect at this instant.

The replay still adjusts foot placement when the cue is off.
The independent 120 Hz gait is the reference for the 396.422 mm result.
These two controls answer different questions.
The measured legs come from the original full-detail skinned player after its pose was applied.
Markers provide a separate measurement and do not supply bones.
The diagnostic uses simple lighting and a shared orthographic camera instead of recreating the stadium view.
The imposed incoming pass ends at the original event.
There is no later flight, contact response, Joint result or physical ground truth in this figure.

## Checks and unsuccessful attempts

- The [protocol](protocol.md) and [feedback log](feedback.json) preserve the selection, initial trial and follow-up challenges.
  [The transfer handoff](../transfer/HANDOFF.md), [boundary](../transfer/BOUNDARY.md), [later handoff](../transfer/later/HANDOFF.md) and [audit](../transfer/later/AUDIT.md) define the frozen inputs and limitations.
  The archive reader validates eight data digests, the motion file and 20 archived transfer source files.
  Its 11-event report reproduced the prior trial byte for byte.
- The [geometry check](checks/surface.txt) covered 25,836 posed triangles per state, including 1,856 on each shoe and 22,124 elsewhere.
  Independent plane and edge distances agreed with the existing surface reader.
  On [Away 9 at 8.520131916088214 s](checks/crosscheck.txt) the closest side switched from a cued right shoe with 0.292988 mm overlap to an unassisted left shoe 269.009148 mm clear.
  Both cases are known development examples.
- An end-on view hid the entire gap.
  The [first oblique view](checks/inversion-red.txt) inverted height and clipped the left shoes despite preserving distances.
  The [corrected view](checks/scale.txt) retained all six shoes and gave 40 image units per 10 cm, 88 across the ball and 158.568738 across the unassisted gap.
  Only this aligned gap gets a full-length dimension.
  The event-off distance would look like 215.893 mm in projection, so it is labelled using its 3D value.
- The [first markup audit](checks/build.txt) falsely matched part of the word content as an event handler.
  The [revised audit](checks/build2.txt) checks attribute boundaries.
  All four [final tests](checks/finaldraft.txt) passed, including rejection of a swapped frame, altered proxy or external resource.
  A one-byte witness change also failed its digest check.
- T3 HTML previews checked the exact page at 728 px and 390 px wide.
  The comparison and control images are 728 by 683 px.
  The control proof changes only the selected radio button.
  Preview variants also covered the guide switch and expanded notes.
  These are static state checks.
  No live clicks or GPU capture were used.
- The [patch check](checks/patch.txt) applied and reversed all 12 additions in a private temporary Git index and object directory.
  Regenerating from the extracted patch reproduced the HTML, three PNGs, evidence and isolation result byte for byte.
  [Checkout status](checks/scope.txt) preserved the pre-existing untracked .entire directory.
  The reviewed branch, shared installation and transfer artifacts were left untouched.

## Reproduce locally

The reviewed base is fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The worktree is $EXPERIMENT_CHECKOUT.
The [source archive](source/research/phase1/gap/README.md) and [research-only patch](gap.patch) are equivalent.
The patch contains no generated pictures, absolute paths or gameplay edits.
The input archive stays in the sibling transfer directory.
The regeneration check uses the existing Node 24.13.0 installation, Three, Python 3, Git and the overnight limiter.
Viewing the HTML needs none of them.

```sh
cd $EXPERIMENT_CHECKOUT
G=$PHASE1/gap
bash "$G/repeat.sh"
```

The wrapper checks [SHA256SUMS](SHA256SUMS), verifies the three source digests frozen before Away 9, tests the patch without applying it to the checkout and repeats the measurements.
The source README also gives the command for making a separate copy.
The original match rules are in src/small-match/rules/contact.ts.
The replay uses src/body/contacts.ts, src/body/animation.ts and src/eleven-view/ball.ts.
The independent mesh check compares against research/contact/surface.ts.

## Resource limits and next decision

Work began around 12:15 UTC on 22 December 2026.
The shared low-priority slot admitted one job at a time.
The [first queue guard](checks/trial1.txt) expired before admission.
The later outer guard allowed 120 s for the queue, with a maximum 19 s admitted job under the meter.
The [ledger](cpu.jsonl) charges the greater of measured child CPU or elapsed admitted time plus 0.20 s per job.
It includes slot reservations for preview work.
[Usage](checks/usage.json) records the seal time and budget.
The manifest covers the archived files except itself and the subsequent repeat-cpu.jsonl activity log.
The wrapper counts both ledgers and stops before the 70 CPU second allowance.
No packages, new checkout, rendering service, browser process, remote writes or gameplay changes were required.

Keep this figure as a replay diagnostic.
Before counting a physical reception, test whether a deliberate receiving step reaches the same incoming ball under the existing motion limits with the cue disabled.
Check the first actual surface and time, then repeat on a case that changes the nearest foot.
