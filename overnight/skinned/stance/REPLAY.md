# Find the lost touch

Use [Support study.html](<Support study.html>) as the standalone file.
It contains the full player, pitch, movement tracks, ball samples and measurements.
This is a recorded Two-foot lab run with a diagnostic pose option.
This build was checked numerically without opening a browser.
It still needs a hardware playback check.

## What to look at

1. The opening comparison is a right swing at the requested strike.
   Panel A shows the moving ball contacted by the requested toe.
   Panel B shows another ball arriving on the opposite side of the same runner.
   Pick **Stride support**, **Wrong foot**, **Rear three-quarter** and **B only**, then click **B touch**.
2. Open **Inspect** and read the two skin gaps in the order **Original / Stride**.
   Expect 11.024 mm of overlap in the original and 10.458 mm of space in the stride pose.
   The ball still changes direction at the saved opposite toe impulse.
   **Markers** shows the small fitted-to-posed marker error, which alone cannot establish a touch.
3. Close Inspect and turn markers off.
   The support selector reloads the same local file at the selected step.
   Compare **Original support** with **Stride support** and check the sample after each reload.
   Use **Left** and click **B touch** again for the mirror.
   Its time differs by about 16 microseconds.
4. Switch to **A only** and **Boots**.
   Use **Plant starts**, **A strike**, **Peak braking** and **Plant ends** to follow the other foot.
   Watch the heel rise and the studs roll forward.
   The displayed blue interval is the held anchor, with unknown weight.
   The exit warning stays in force.
5. Select **Compare** and choose **Wide miss** in B.
   Use **B closest** to inspect the untouched miss, then **Replay** at real time or slow speed.
   The speed setting changes viewing time only.
   The two panels have different balls and one shared body at each instant.

Use the timeline to scrub, Space to play or pause, and the arrow buttons to move by 1/120 s.
Use the event buttons for fractional times, which a regular step can miss.
An ordinary reload can restore only the last position the local browser saved in the address.
Use the exact event suffixes below if the browser restricts history updates for local files.
Use **Film view** or F to hide the controls, H for a clean image and Escape to return.
Use the **Three-quarter** or **Follow player** camera for a whole-body reference.
In a close view, avoid leaving markers over the gap.
The original study and its film remain separate.

## Exact event addresses

Append one of these suffixes to the local file URL, replacing any existing query and hash.
The intent is to load from the saved file without a server.
For the earlier pose change only `pose=stride` to `pose=original`.
Every saved impulse and miss has both addresses in [events.json](events.json).
The replay controls work without typing addresses.

The right swing with the left toe in the wrong lane uses the following suffix.

```text
?pose=stride#side=Right&delivery=otherLane&camera=rear&layout=b&speed=0.25&step=111.71229444657311
```

The left swing with the right toe in the wrong lane uses the following suffix.

```text
?pose=stride#side=Left&delivery=otherLane&camera=rear&layout=b&speed=0.25&step=111.71034812435529
```

The requested right toe strike and wide right miss use these two suffixes.
For the corresponding left cases change only `side=Right` to `side=Left`.

```text
?pose=stride#side=Right&delivery=otherLane&camera=boots&layout=a&speed=0.25&step=91.5293844997349
?pose=stride#side=Right&delivery=wide&camera=boots&layout=b&speed=0.25&step=92.77405860495318
```

| Requested swing and delivery | Physical boot | Time in seconds | Original skin gap, mm | Stride skin gap, mm |
| --- | --- | ---: | ---: | ---: |
| Right A | Right toe | 0.762744871 | -2.486 | -2.486 |
| Left A | Left toe | 0.762744871 | -2.486 | -2.486 |
| Right B wide | No impact | 0.773117155 | +824.513 | +824.513 |
| Left B wide | No impact | 0.773117155 | +824.513 | +824.513 |
| Right B wrong | Left toe | 0.930935787 | -11.024 | +10.458 |
| Left B wrong | Right toe | 0.930919568 | -10.709 | +10.343 |

Negative values mean overlap.
The wide row is at the simulator's closest approach.
Positive clearance at a recorded impulse is a discrepancy.
The frozen opposite-lane impulse follows the end of the plant at step 106.
Its former support boot is already about 28.4 mm above the plane.

## For a later hardware check

Use only a separately assigned hardware slot and a private offline hardware context.
This study did not open that context or capture pixels.
Check the support selector, exact time after reloading, labels, both mirrors and the absence of network loads first.
For an explanatory image use the single B panel with the rear camera and no markers.
The single 1200 by 750 pitch viewport predicts a gap near (659, 553) for the right swing and (542, 553) for the left.
The projected separating widths are 3.41 and 3.44 pixels, increasing to 4.91 and 4.95 at 1920 by 1080.
These are pitch coordinates, excluding the surrounding controls.
In the paired 1200 by 750 view the widths fall to 1.51 and 1.43 pixels.
The [line of sight checks](sight.json) found no intervening mesh triangle or ball at the sampled midpoint.
Rasterization, antialiasing, shadows and the legibility of a captured frame remain open.
If filming later, keep the exact B touch frame in addition to any fixed-rate sequence.
A 20 or 24 fps sample alone may miss the fraction.
Label both poses and keep the measured miss and the gap in the comparison.

## Inputs for geometry review

[The input checksums](inputs/SHA256SUMS) identify the two-foot traces, generated motion, earlier skin audit and separate pressure controls.
[The contact witnesses](contact-witness.json) include the recorded event, original frame indices, bind vertices and weights, joint matrices, nearest point and the same three material vertices at both neighbouring keys.
Data use Three world metres with Y up, X forward and Z lateral.
A saved simulation position is X forward, Y lateral and Z bottom clearance.
Convert it to a ball centre with (x, z + 0.11, y) exactly once.
The boot marker sphere radius is 0.055 m.
The gap is measured between the actual triangle surface and the 0.11 m ball.
[The geometry breakdown](collision.json) separates marker placement from the directional shape discrepancy.
See [the full decision](HANDOFF.md) before changing a collider or interpretation of support.
