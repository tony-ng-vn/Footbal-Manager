# Stance on the match player

[Watch the 16.5 second comparison](Stance.mp4) or [open the offline lab](Stance.html).
The movie is 10,178,407 bytes and the standalone page is 1,343,086 bytes.
Both work without a server.
The page needs a browser with hardware WebGL 2.
The movie is the immediate viewing option.

**Keep this as a diagnostic.**
Look at the [back of the support boot at 6.10 s](film/check-122.jpg).
Its lowest rear vertex is 53 mm above the turf in Original and 138 mm in Stride.
Then look at the [unplanned toe impulse at 15.05 s](film/check-301.jpg).
The old model overlaps the ball by 11.024 mm.
The stride model leaves 10.458 mm of daylight while the recorded ball still reacts.
These are two presentations of the same straight single-runner exercise.
There is no live match, new collision rule or evidence of weight on the boot.

## What to watch

| Film interval in seconds | Shot | Speed | Useful frame and source time |
| --- | --- | --- | --- |
| 0.00 to 1.70 | [Right strike and follow-through](film/check-15.jpg) | 1x | 15 at 0.762745 s |
| 1.70 to 3.40 | [Both boots at the strike](film/check-48.jpg) | 0.25x | 48 at 0.762745 s |
| 3.40 to 6.40 | [Left support boot](film/check-122.jpg) | 0.1x | 122 at 0.883333 s |
| 6.40 to 8.10 | [Left strike and follow-through](film/check-143.jpg) | 1x | 143 at 0.762745 s |
| 8.10 to 11.10 | [Right support boot](film/check-216.jpg) | 0.1x | 216 at 0.883333 s |
| 11.10 to 12.80 | [Real wide miss](film/check-238.jpg) | 0.5x | 238 at 0.773117 s |
| 12.80 to 14.50 | [Opposite toe in context](film/check-272.jpg) | 0.25x | 272 at 0.930936 s |
| 14.50 to 16.50 | [Unplanned impulse and visible gap](film/check-301.jpg) | 0.05x with hold | 301 to 320 at 0.930936 s |

The start and end of the hold are 15.05 and 16.05 film seconds.
The end time is exclusive.
At frame 321 the original motion resumes.
All other timing comes from the recorded clock.
There are 330 decoded frames at 1024 by 576, 20 fps and exactly 50 ms per frame.
The [guide](guide.json) includes all eight shots, key frames, both delivery groups and hardware decode counts.
Use the [frame table](timeline.csv) for editing and the [complete time map](timeline.json) for exact events, ball centres and panel rotations.
Frames start at zero.
Film time runs forward while source time repeats across cuts.

## How to inspect it

The page opens at [the last anchor](stills/rear-height.jpg).
Replay loops the current camera interval.
Use the scrubber or the two step buttons to move through the 120 Hz recording.
At a fractional impulse, one step back and one step forward visit the surrounding integer samples.
The first selector names the intended kicking foot.
Choose Moving strike, Wide miss or Wrong foot.
The event button returns to the exact impulse or closest fitted approach.
Inspect opens the [measurement card](stills/measurement.jpg).
The selector on the right switches between the pair and either pose alone.

Use [Watch film](Stance.html#film=0) for the timed comparison.
Click the pitch to pause, use arrow keys to step by film frames, then press Escape for the normal controls at that same source instant.
The file also opens directly on [the right strike](Stance.html#side=Right&delivery=reference&view=boots&step=91.5293844997349), [its mirror](Stance.html#side=Left&delivery=reference&view=boots&step=91.5293844997349), [the wide miss](Stance.html#side=Right&delivery=wide&view=wide&step=92.77405860495318), [the unplanned left toe](Stance.html#side=Right&delivery=otherLane&view=gap&step=111.71229444657311) and [the unplanned right toe](Stance.html#side=Left&delivery=otherLane&view=gap&step=111.71034812435529).
If a file viewer ignores fragments, open the downloaded HTML in the browser and use those selectors.

The full player and ball stay in frame for both normal-speed shots.
The two-boot crop lets the struck ball leave after impact.
The fixed support close-up deliberately frames the other boot and the ruler.
Use Ball flight for the full trajectory.
The nine ticks span 40 cm and the five longer ticks are 10 cm apart.
They are opaque depth-tested marks on the pitch, fixed in world space.
The gold tick is the middle of the scale.
It does not indicate the loaded stud.

Other stills include the [whole player](stills/whole-player.jpg), [first anchor](stills/anchor-start.jpg), [strike](stills/two-boots.jpg), [mirror](stills/mirrored.jpg), [miss](stills/wide-miss.jpg), [gap](stills/wrong-foot.jpg) and [stacked layout](stills/phone.jpg).

## What the numbers mean

Original uses the normal kick rotation.
Stride restores the recorded opposite leg's ordinary foot rotation and toe hinge through the [earlier diagnostic](../stance/HANDOFF.md).
The two close-detail Home 8 skeletons share the match pitch, one lens per instant and one recorded ball.
There are no pose offsets, ball corrections, changes to the clock, case-specific motion edits or extra kick speed.
The viewer adds 110 mm once to the recorded bottom height to get the ball centre.
It integrates the stored spin separately on either side of each impulse from one initial orientation.
Those panel rotations are reconstructed because the recording has spin without a panel orientation.

| Event by intended swing | Source step | Physics gap in mm | Original surface in mm | Stride surface in mm |
| --- | ---: | ---: | ---: | ---: |
| Right strike | 91.529384500 | -0.009073 | -2.486308 | -2.486308 |
| Left strike | 91.529384500 | -0.009073 | -2.486308 | -2.486308 |
| Wide miss, either | 92.774058605 | +823.373309 | +824.512912 | +824.512912 |
| Right kick, left toe | 111.712294447 | -0.003565 | -11.024320 | +10.458192 |
| Left kick, right toe | 111.710348124 | -0.003545 | -10.708533 | +10.343308 |

Negative values mean overlap.
The simulation uses the fitted 55 mm swept boot marker.
The surface distance uses the closest real skinned shoe triangle to the ball centre, minus the true radius.
The miss is evaluated at the closest fitted segment time and recorded no touch.
The intended launch is at step 24 and the intended impulse is at tick 15, substep 1, fraction 0.529384499735.
The recorded exit speed remains 14.77 m/s.
The unintended opposite toe is at tick 18, substep 3, after this anchor has ended.
Its Stride marker error is only 0.674 or 0.692 mm.
The [previous shape decomposition](../stance/collision.json) found a visible radial extent of 44.264 or 44.361 mm toward the ball against a 55 mm proxy.
A closer marker cannot close that shape difference.

| Over the opposite boot's fixed reference | Right swing, Original / Stride | Left swing, Original / Stride |
| --- | --- | --- |
| Rear height at step 106 in mm | 52.933 / 137.804 | 53.062 / 138.048 |
| Lower travel bound within 3 mm | 92.719 / 0.961 mm | 93.132 / 0.860 mm |
| Upper travel bound within 3 mm | 101.814 / 9.783 mm | 102.194 / 9.834 mm |
| Maximum support toe error in mm | 80.216 / 0.868 | 80.476 / 0.940 |
| Maximum support heel error in mm | 83.874 / 1.048 | 84.206 / 1.096 |
| Peak braking at step 100 in m/s^2 | 158.053 / 158.053 | 159.420 / 159.420 |

The anchor is unchanged for all 32 samples from step 75 through 106, covering 258.33 ms.
The pose difference is easiest to see after the strike.
At 106 the front of the shoe is still about 1.18 mm up in both versions.
The height readout uses the lowest rear vertex behind the rest ankle, separate from the fitted heel marker.
The [material bounds](../../receipts/sole-notes.md) allow different low material at adjacent samples.
They bound horizontal shoe movement on straight chords.
They do not establish a loaded contact or a single stationary pivot.
At 0.01 mm tolerance only 21 samples at steps 76 to 96 qualify in both poses.
See the [frozen height series](../stance/stance-window.csv) and the [separate force comparison](../../receipts/force-notes.md).
The **130 m/s^2 braking warning remains** on both sides.

## Decision and evidence

Retain the synchronized view for diagnosis.
Before adopting any pose, test a collision surface derived from the actual shoe against both unsolicited toes, the unchanged intended impulse and the wide miss.
Keep timing and ball inputs fixed for that check.
A load or force measurement would be needed to claim supported sliding.

[Verification and reproduction](VERIFICATION.md) covers the measured failures, resources, original files and commands.
The [complete patch](stance-release.patch) starts at fa0d8af.
The [smaller increment](stance-release-increment.patch) starts at the exact 65-file stance study.
Choose one route.
No earlier file, original film, user browser session or shared dependency was changed.
