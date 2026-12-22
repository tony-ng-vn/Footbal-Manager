# Can blue reach the pass?

[Open the offline replay](<First touch.html>) or [watch the silent 14-second film](<First touch.mp4>).
The [inspection still](stills/Inspection.jpg) shows the instant red intervenes.

**Blue reaches the pass when red keeps running.**
Blue's right toe gets there at 0.777785 s.
Red's ordinary step then deflects the ball 25.405 ms later.
When red swings, the left toe intercepts 86.309 ms before blue would have arrived.
Blue makes exactly the same swing and misses.
The two balls are 3.101 m apart on the pitch at one second.

Keep this as a local lab comparison.
Before match use, check the boot shape, support drift and recovery against the same trajectories.
The drawn boot is still 11.34 mm clear at the recorded interception.
There is no evidence of controlled possession from a touch alone.

## Watch the play

The page opens [paused at blue's possible first touch](stills/Opening.jpg).
Choose Replay to watch from zero, or Play to resume at the current time.
Both panes use the same elapsed time, playback rate and camera.
Use the arrows for adjacent 120 Hz samples and the named buttons for exact fractional times.
The slider is continuous but the buttons retain more precision.
The browser restores the paused moment from the file URL after a reload.
Trail shows the last 0.85 s projected onto the pitch.
High view and the individual panel views keep the original coordinates.
Select Film view for a clean picture and tap the pitch or press Escape to return.

- Under Pressure, use the menu in panel B to compare the ordinary step, [blue alone](stills/Unopposed.jpg), red alone and a half-cycle change to red's gait.
- Choose [Blue's forecast](stills/Forecast.jpg) to see the expected point and the miss on the grass.
- Use [Foot markers](stills/Landmarks.jpg) for the collision centres, posed markers and support anchors.
  [Inspect the play](stills/Readings.jpg) links to the choices, closest approaches, ordered releases, support releases and kick recovery.
- [Delayed sight](stills/Deadline.jpg) asks whether red sees enough of a redirected ball to attempt the [return](stills/Return.jpg).
- [Near miss](<stills/Near miss.jpg>) shows a real executed swing in a separate recording.

## What changed in the pressure pair?

The pane letters A and B label recordings.
In the original archive the runner called A is blue home-8 and the runner called B is red away-8.
Both run nearly parallel towards a ball already moving at 2.81 m/s.
There is no recorded initial passer.
The 9868503 Right pair changes only red's swing control.
Red starts the left-foot swing at 0.15 s in the active recording.
Blue starts a right-foot swing at 0.20 s in both.
Both commitments precede the first touch.

| Recording and original order | Contact | Time in seconds | Tick and substep | Step and fraction | Incoming to outgoing speed in m/s |
| --- | --- | ---: | --- | --- | ---: |
| Red swings | Red left toe | 0.691476104 | 13 and 4 | 82 + 0.977132503 | 2.06 to 13.57 |
| Red stays in stride, first | Blue right toe | 0.777785084 | 15 and 3 | 93 + 0.334210133 | 1.96 to 10.53 |
| Red stays in stride, second | Red left toe | 0.803189830 | 16 and 0 | 96 + 0.382779564 | 10.46 to 10.39 |

The red interception sends the ball along (11.404, -6.417, 3.600) m/s in pitch x, pitch y and vertical coordinates.
At the next recorded sample the marker is 0.835 mm clear.
The [release table](evidence/releases.json) distinguishes each immediate impulse from the following saved state.
All ten recorded contacts close, separate and have positive marker clearance by the next sample.
In the return trial, for example, blue's immediate vertical release is -0.602 m/s while the next saved vertical speed is zero.
The page adds no second ground reaction.

All 241 blue poses, including both moving feet, are identical across the two pressure paths.
The saved ball states agree through step 82.
The first difference is sample 83.
The two interpolation chords differ by 0.000837 mm at the split because only the active arm has a breakpoint there.
Red alone reproduces the entire active ball path.
Blue alone reproduces the first contact in the stride recording.
That later passive touch shifts the path by 0.265 m at one second compared with blue alone.
Shifting just red's gait by half a cycle leads to a decline at 0.30 s and a 109.674 mm miss.

Blue expects the pass near (2.419, 0.326) m at 0.779088 s.
The actual ball is then 1.224 m from that point after the interception and 0.061 m away in the stride control.
Blue's closest marker in the active recording is the left toe at 720.939 mm.
The chosen right boot stays at least 1042.593 mm clear by the collision markers.
The [independent measurements](evidence/measurements.json) include both endpoints, all contact states, closest feet, decisions and forecasts.

## What changed in the return?

In 9868602 Right the runners face each other.
Blue makes the same right-toe contact at 0.562869 s in both recordings.
Red's camera opens on a preset schedule at 0.60 s.
Immediate delivery supplies two redirected positions by 0.65 s.
Red starts a left-foot swing then and reaches the ball at 1.195378 s.
A 50 ms delay supplies one position by the external 0.65 s decision cutoff.
The controller is waiting when the window shuts, so it never starts a swing and stays 90.265 mm clear.
Blue's movement is identical and the ball samples first differ at 144.
The pre-contact interpolation difference is at most 0.058276 mm in that step.

The [eight deadline controls](../encounter/deadline.json) use the separate development recording return-Right.
Its first touch is at 0.559649 s.
At a 0.60 s cutoff red starts no swing with either delivery schedule.
At 0.65 s immediate delivery leads to a launch and a 1.213448 s touch while delayed delivery leaves a wait.
Extending the cutoff to 0.70 or 0.75 s lets the delayed controller see both positions.
Its gait check passes but the controller declines at 0.70 s as too late.
No such extension was recorded for 9868602.
This is a dependency on a delivery schedule and an admission rule.
It establishes no human reaction time.

The separate lateMiss-Right-active runner commits the right foot at 0.65 s.
The right toe misses by 51.063 mm at 1.284345 s.
The [drawn boot](evidence/near.json) is 43.34 mm clear at that instant and comes within 42.97 mm in the denser sampling.
There is no splice between the clips.

## What the bodies show

The adapter uses the reviewed match Wardrobe, both full 13,451-vertex skins, 22 bones, the actual left and right kick motions, the match ball and the marked 32 by 22 m pitch.
It passes the recorded pose and anatomical side to the existing Animator with no ball target.
The physical root, foot anchors, skin and ball retain their original coordinates.
Only the camera is smoothed.
The ball centre adds the 0.11 m radius to recorded bottom height exactly once.
Painted panel orientation is estimated from recorded spin.
The uniform badges, ground shadows and overlays have no input to the trajectory.

| Moment | Signed boot surface gap in mm | Support drift at contact in mm | Drift over full plant in mm | First sample off anchor in seconds |
| --- | ---: | ---: | ---: | ---: |
| Red intercepts | 11.345 | 0.110 | 32.909 | 0.825000 |
| Blue strikes | -6.003 | 0.370 | 40.598 | 0.883333 |
| Red glances | 11.120 | 0.434 | No common low vertex | 0.825000 |

Positive gaps mean air, negative values mean intrusion.
The solver's toe and heel spheres have a 55 mm radius.
[Skinned triangles](evidence/boot-contact.json) and [persistent support vertices](evidence/surface.json) are measured separately.
Drift uses the smallest horizontal bounding-box diagonal of one vertex that stays within 3 mm of the surface for the whole stated interval.
No corrective slide or contact snap was applied.
The last passive deflection fails the longer support screen and the blue touch is followed by another contact.
Neither is presented as sustained possession.
Blue and red reach 170.2 and 171.0 m/s^2 of toe braking in the active run, above the 130 m/s^2 lab warning.

## Evidence and limits

- The [protocol](protocol.md), [feedback rounds](feedback.json) and [corrections](CORRECTIONS.md) retain the initial failures and the reasons for the final choices.
  The [frozen recordings](../encounter/REPLAY.md) were selected after measurement.
  They provide no new validation sample or estimate of frequency.
  The controllers run straight and do not use full-match tactical decision-making.
- Only eight completed two-second recordings are embedded.
  The [rejection tests](evidence/splits.txt) exclude the 9868816 missed inward entry at 0.717466138 s, the sleeve uncertainty at 0.206693938 s and 9868508 fixed at 0.927181564 s.
  The [fault diagnosis](../encounter/FAULTS.md) remains separate.
  No invalid tails are shown.
- [Independent readback](evidence/independent.txt) matched all 1,928 saved frames, 13,512 marker minima, 11 forecasts, 10 impulses and all 16 displayed endpoints.
  [Pose checks](evidence/skin.txt) covered 68 independent player references including the left mirror and 2,441 interleaved seeks.
  A deliberate wrong-leg choice moved a hand by 637.1 mm.
- [Body bounds](evidence/clearance.txt) covered all players including hands and sleeves.
  No inter-player envelopes overlapped at the sampled or linearly swept endpoints.
  The minimum conservative gap was 88.8 mm in the default active run and 53.5 mm across the six two-runner recordings.
  [Extra re-posed samples](evidence/intermediate.txt) included the movie times and quarter steps for the closest three runs.
  Neither sampling nor linear sweeps prove continuous nonlinear clearance.
- [Camera checks](evidence/framing-limb.txt) covered both angles and eight aspect ratios.
  The final desktop and film sizes retained over 5.68 percent body margin and 3.05 percent ball margin.
  All 21 [ball visibility probes](evidence/final-sight.txt) cleared the actual players at six key moments on each angle.
- The [accepted offline capture](evidence/browser2.json) used Chrome 159 and Apple M4 Pro Metal with networking disabled.
  It verified the initial scene, all panel endpoints, exact buttons, camera and overlay changes, step controls, solo visibility, recovery, support release, real-time and slow playback, and a reload at 1.1953778595981885 s.
  It checked 631 rendered panels and 41,448 posed points against the independent rig.
  The largest point error was below 0.000001 mm.
  Only 1200 by 750 was browser-tested.
  No other device or full-match suite was tested.
- The first hardware run exposed a one-frame caption error and the desktop fold.
  One short follow-up corrected both.
  The [final film](<First touch.mp4>) is silent H.264 VideoToolbox, 8,807,681 bytes, 1200 by 750 at 20 fps.
  The first two seconds show the same pressure pair at 1x.
  The next twelve replay it at 0.1x starting at 0.126476 s of recorded time.
  [Hardware decoding](evidence/decode2.txt) checked all 280 frames and all timestamps.
  The [interception](evidence/film/check-153.jpg), [blue contact](evidence/film/check-171.jpg) and [red deflection](evidence/film/check-176.jpg) remain in order.
  The last two images are the first movie frames following those fractional events.
  The [process check](evidence/after-review.txt) confirms both captures closed while the pre-existing browser remained open.

## Source and reproduction

The assigned checkout is [$EXPERIMENT_CHECKOUT]($EXPERIMENT_CHECKOUT).
Branch t3/football-24-watch-a-receiver-and-an remains at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
All local source is under research/phase1.
No tracked source, shared installation or real Git index changed.
No commit, remote write, server, additional session, simulation or new seed was used.

Use [duel.patch](duel.patch) alone on the reviewed base.
It contains 18 viewer files plus the original encounter seek.mjs and skinned mesh.mjs and hardware.mjs.
Where those exact three files already exist, use only [duel-increment.patch](duel-increment.patch).
[Strict forward and reverse checks](patch-audit.json) produced the same tree through both paths.
The increment also applied without changing the complete encounter and skinned predecessor sources.
Patches exclude the frozen data and media.
The viewer itself needs only its one HTML file and hardware WebGL 2.

The [reproduction receipt](evidence/reproduce.txt) records nine passing tests and an identical 2,408,136-byte HTML rebuild.
From this prepared checkout, the following repeats the source and data checks under the shared limiter without opening a browser.

```sh
D=$PHASE1/duel
bash "$D/run.sh" reproduce bash "$D/reproduce.sh"
```

The [preparation script](prepare.sh) records the original digest checks and selective extraction on a clean base.
The [camera and media preflight](preflight.sh), [capture wrapper](capture.sh) and [decode check](movie.sh) record the bounded hardware path.
The accepted capture used this invocation with an empty stills folder and a new movie path.

```sh
START=$(date +%s) bash "$D/run.sh" browser-review bash -c 'exec bash "$D/capture.sh" "$D/stills" "$D/First touch.mp4" > "$D/evidence/browser2.json"' > "$D/evidence/browser2.log" 2>&1
```

Both assigned browser runs are complete.
No further capture is scheduled.

Work started at 08:34:09 UTC on 2026-12-22.
The accepted film and the byte-identical rebuild were verified by 09:13:58 UTC.
All admitted computations used the shared one-slot guard in batches limited to 58 seconds.
The [job log](cpu.jsonl) charges the larger of elapsed time and measured child CPU per command.
Through the final cleanup the charge was 88.433 seconds against 140 seconds available.
The [delivery receipt](evidence/final.json) records the budget and device checks before the final checksum pass.
[Coordination checks](evidence/coordination.txt) were read-only.
The [checksums](SHA256SUMS) cover the fixed deliverables and evidence.

**Next decision.**
Keep the replay as an inspection tool.
Before any integration, compare the same frozen contacts against a candidate boot surface and support mechanism.
Require a reduction in the visible error without changing the archived contact order, absolute poses, misses or cutoff.
Investigate real physical changes in a separate paired study.
