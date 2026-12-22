# Two-foot lab

[Watch the 13.6-second film](<Two-foot lab.mp4>) or [open the offline replay](<Two-foot lab.html>).
The runner strikes on the move and travels another 1.404 m in half a second.
Move the incoming ball one metre wider and the same swing misses by 823 mm.
This is a single-runner lab recording with the full match player, kit, pitch and stadium.
There was no 11v11 test.

**Keep the replay for inspection.**
Before considering match transfer, investigate the support boot moving about 96 mm over the full plant and the excess braking as the kicking foot returns to stride.

## Watch the difference

The page opens paused at the exact fractional strike.
Press Replay to see the whole two seconds.
Use Right or Left to switch the requested foot.
Select the blue B label to compare the strike with a wide miss, wrong foot, heel, late arrival or double touch.
All twelve exported deliveries launched a swing.
There is no declined launch in this archive.
The left kick uses the lab's mirrored clip.

Use the blue band and moment buttons to follow the plant from 0.625 s to 0.883333 s.
The step buttons visit adjacent 120 Hz samples.
The slider, speed, loop, viewpoint and A or B controls work on the same recording.
Use Markers for fitted positions, posed positions and fixed anchors.
Use Inspect for the actual readings.
Escape or a tap on the pitch restores the controls from Clean view or Film view.
Follow player can let the departing ball leave the frame.
Three-quarter keeps both deliveries in view.

- [Moving strike and miss](stills/moving-strike.jpg), [whole player](stills/whole-player.jpg) and [wrong foot](stills/wrong-foot.jpg).
- [Left close-up](stills/left-boots.jpg), [right close-up](stills/right-boots.jpg) and [posed markers](stills/left-markers.jpg).
- [Measurements](stills/measurements.jpg) and [narrow layout](stills/phone.jpg).

The first two film cuts show the right swing at 1x and 0.25x.
At 6.8 seconds the left swing runs at 1x.
At 8.8 seconds the slow comparison changes B to the opposite lane.
The right toe makes that unplanned touch at 0.930920 s without a held opposite plant.
The MP4 is silent, 1200 by 750, 20 fps and 8,569,754 bytes.
Each cut starts before launch and ends after rejoining stride.
The page can show events between movie frames.

## What the mesh actually did

The two reference strikes occur at 0.762744871 s, tick 15, substep 1, fraction 0.5293845.
Root speed is 2.83785 m/s and the ball leaves at 14.77 m/s.
The archive stores bottom clearance.
The scene adds 0.11 m once to display the centre.
The incoming and outgoing states split the original dry-turf integration at each impulse.
Straight interpolation across the first impact misplaced the ball by 35.28 mm and was rejected.
Panel rotation is an approximation from the recorded spin.
It has no effect on positions or contact.

| Reference measurement | Right swing | Left swing |
| --- | ---: | ---: |
| Signed collision-sphere gap, mm | -0.0091 | -0.0091 |
| Endpoint chord marker error, mm | 0.0243 | 0.0243 |
| Chord velocity error, m/s | 0.00478 | 0.00478 |
| Directly posed strike marker error, mm | 2.963 | 2.963 |
| Closest boot triangle gap, mm | -2.486 | -2.486 |
| Support toe / heel error at impact, mm | 15.088 / 3.668 | 15.081 / 3.810 |
| Common low vertex drift over impact, mm | 0.531 | 0.581 |
| Drift over 58.3 ms, mm | 6.180 | 6.449 |
| Drift over all 258.3 ms, mm | 96.334 | 96.827 |
| Maximum support toe / heel error, mm | 80.216 / 83.874 | 80.476 / 84.206 |
| Support toe travel, rig / simulation, mm | 106.038 / 25.128 | 106.590 / 25.352 |
| Support heel travel, rig / simulation, mm | 120.486 / 114.038 | 121.087 / 114.566 |
| Exit braking against 130 m/s^2 warning | 158.053 | 159.420 |

Negative gaps mean overlap.
The fitted chord interpolates two endpoint markers, while posing the rig at the impact instant evaluates the original rotations and leg IK at that time.
The surface measurement uses the closest point on actual world-space boot triangles.
No ball target, foot adjustment, swing bonus, artificial spacing or outcome-dependent movement was added.
Both views render the same full-detail pose and camera.

The anchor persists for samples 75 through 106.
Eight common support vertices stay within 3 mm of the ground on each side.
Drift is the smallest horizontal bounding-box diagonal of one such vertex over the entire window.
The 5 mm limit passes over one step and fails over the two longer windows.
Marker travel measures maximum planar displacement from the first position.
These are geometric observations and do not establish continuous weight support.
Peak exit braking occurs at sample 100.
The warning is a project threshold.

The wide ball passes closest at 0.773117 s.
The simulated gap is 823.373 mm and the nearest rendered boot surface is 824.513 mm away.
For the wrong foot, the fractional marker error rises to 39.769 mm on the right swing and 39.280 mm on the left.
The early second impulse at sample 83 is preserved with about 12.77 mm of visible overlap.
See [all surface and plant measurements](evidence/skin.json) and [selected event values](evidence/summary.log).
These fixed examples give no success rate for other deliveries.

## What was verified

- [Protocol](protocol.md) and [eight feedback rounds](feedback.json) include the rejected ball interpolation, camera crops and follow-up.
  The [original source check](evidence/initial.log) matched the requested 11-file patch and all 18 digests before viewer work.
- [Nine scoped tests and reproduction](evidence/reproduce.log) passed on Node 26.15.0.
  The frozen exporter reproduced inspection.html, both CSVs and traces.json.gz byte for byte.
  Rebuilding from that export reproduced the final 1,348,004-byte HTML.
  The tests covered 2,892 fixed ball positions, 12 impulses including two at fraction zero, 96 cross-delivery and nearby checks, and 13,236 numeric CSV fields.
  The missing-radius control failed all 968 centre-height comparisons as intended.
  Absolute reverse and interleaved fresh-mixer seeks matched 58,320 skin and joint points across 972 poses with zero measured difference.
- [First guarded capture](evidence/browser1.json) used Chrome 159 in one temporary offline context at a file URL with no server.
  The browser and pitch context both reported Apple M4 Pro Metal.
  The scene had one 13,451-vertex skinned footballer, 22 bones, one independent ball and three contact patches at the strike.
  Both viewports were observed after rendering.
  The 17,520 world-point comparisons differed from the independent source pose by at most 2.67e-12 mm.
  Ball centres differed by at most 3.59e-15 m.
  Both live playback rates passed.
- [Hardware decoding](evidence/movie-check.json) verified all 272 presentation times at 50 ms spacing with no drops.
  The encoder was h264_videotoolbox with software disallowed.
  Nine decoded frames were reviewed, including [normal strike](evidence/film/check-15.jpg), [slow strike](evidence/film/check-92.jpg) and [wrong foot](evidence/film/check-242.jpg).
- [Rejected close-up](evidence/before/left-boots.jpg) cropped the wide ball by 34.41 pixels.
  The shared camera fit [removed the crop](evidence/boots-fit.log) across 9,880 projection probes.
  The [single still-only follow-up](evidence/browser2.json) measured 57.60 pixels of clearance on each side.
  It checked all deliveries, both complete plants, a reload on the opposite-foot failure and another 4,560 world points.
  Its maximum ball-centre error was zero.
  The fix only affects Boots.
  [All 272 camera and projection matrices](evidence/parity.log) for the film remain identical.
  The first comparison of projection logs included the wrapper's process metadata.
  The [corrected comparison](evidence/final-ready.log) checked the actual data records.
- Only desktop Chrome on this Mac was verified on hardware.
  The 390 by 844 viewport had no horizontal overflow and needs vertical scrolling.
  No real phone, other browser, long playback benchmark, full match suite, new simulation seeds or gameplay transfer was tested.

## Source and reproduction

The assigned checkout is $EXPERIMENT_CHECKOUT.
The branch is t3/football-20-watch-the-moving-strike-on at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The changes remain uncommitted there.
The real Git index and existing .entire directory were left alone.
There were no shared installation changes, external writes, pushes or publication.
The last read-only coordination check was 38e33b92d94c68ce96c3c90715a6892daf056bcf with no unanswered skinned or broadcast orders.

Use [skinned.patch](skinned.patch) alone on the reviewed base.
It starts with the original [feet.patch](../feet/follow-through/feet.patch) byte for byte.
If that exact prerequisite is already present, use only [skinned-increment.patch](skinned-increment.patch).
Do not stack the two outputs.
The increment adds 18 files under research/phase1/skinned and includes the unmodified Metal guard from [watch.patch](../watch/watch.patch).
The prerequisite contains the only change under src.
No compiled page or media is in either patch.
The [patch audit](patch-audit.json) verified strict forward and reverse application, equal resulting trees and every file against the checkout using disposable indexes and a private object directory.

The [original handoff](../feet/follow-through/HANDOFF.md), [archived trace](../feet/follow-through/traces.json.gz), [source verification](../feet/follow-through/verification-no-link.txt) and [prior hardware route](../watch/HANDOFF.md) define the baseline.
The current checkout already includes both layers.
From its root the following command uses the required low-priority slot, a temporary read-only dependency link and a 58-second process limit.
It exercises only the frozen twelve deliveries and needs no browser.

    O=$PHASE1/skinned
    bash "$O/run.sh" reproduce bash "$O/reproduce.sh"

For another approved build, see research/phase1/skinned/README.md in the patch.
Historical probe scripts and logs were collected under evidence after the runs.
The camera guard and film slot are finished.
Do not repeat the browser runs as part of normal reproduction.

Work began at 07:13:18 UTC on 22 December 2026.
The corrected hardware run ended at 07:36:34 UTC.
The [resource ledger](cpu.jsonl) charges the greater of child CPU and elapsed time per admitted job.
The aggregate through the measurement summary was under 38 seconds charged and 27 seconds reported child CPU.
The longest admitted job took 19.394 seconds.
Wrapper startup, editing and file reading are outside the estimates.
Short-lived descendants can be undercounted.
The first capture peaked at 1,135 MiB sampled process RSS and the still-only follow-up at 1,050 MiB.
The original Chrome process remained in place.

## Next decision

Keep the lab clip as a comparison baseline.
Investigate why the held support anchor and actual low boot vertices diverge over the same recorded samples.
Recheck both legs, the unchanged miss and the wrong-foot overlap before considering any opt-in match experiment.
