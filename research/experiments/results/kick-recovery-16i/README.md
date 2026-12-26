# Phase 16I. What happens after the right foot matches?

Keep 16E as the recovery baseline. Matching the loaded foot in 16H made a right-foot load much more common at the end of the blend. It did not produce more advancing left landings or more moving finishes on the main panel. A foot can unload and return during the same blend. A single support label cannot tell those cases from continuous stance.

16I is a diagnostic replay. We ran 336 baseline trajectories for 168 placements at 4 and 8 kHz and 164 more where immediate matching changed the frame. All 500 reproduced the saved strike, recovery flags and loss time. The recorded force and body histories from 1.10 s to the switch agreed exactly within each changed pair. Native arm64 MuJoCo 4.2.0 used 16E checkpoint 18. No new placements were selected.

## Outcomes across the full panels

A moving finish requires a clean strike and controlled forward motion at 1.8 s on the same placement at both rates. See [16H](../kick-recovery-16h/README.md) for the original comparison. Both rates must pass separately. The columns are distinct groups.

| Controller | Main 120 | Previous 24 | H panel 24 | Alternate motion 56 |
|---|---:|---:|---:|---:|
| E, nearest pose | 22 | 7 | 6 | 0 |
| H1, match current support | 22 | 6 | 4 | 0 |
| H2, require 40 ms first | 22 | 6 | 5 | 0 |

No placement achieved controlled movement or a controlled stop at both rates at 2.5 or 3 s. All 56 alternate motion cases ended before the switch in the original study. They are retained as failures and were not replayed. One main trial at 8 kHz also ended before the switch. Impact was unchanged across controllers. After averaging the two rates per placement, median main-panel boot and launch speeds were 16.08 and 16.45 m/s.

## Support during the 160 ms blend

These are matched subsets of the main panel. The 26 placements where H2 changed both rates are a subset of the 45 where H1 did. Compare each selector only with its adjacent E column. Each count requires the event at both rates. Another 27 H1 and 29 H2 placements changed at just one rate and are tabulated separately in the CSV.

| Event | E of 45 | H1 of 45 | E of 26 | H2 of 26 |
|---|---:|---:|---:|---:|
| Right unload begins by full blend | 18 | 17 | 11 | 14 |
| Right loaded at full blend | 12 | 35 | 7 | 21 |
| Right loaded then, after an observed unload | 6 | 10 | 3 | 9 |
| Primary left load starts by full blend | 0 | 1 | 0 | 0 |
| Primary left load starts by 1.8 s | 0 | 3 | 0 | 2 |
| Left plant by 1.8 s allowing brief touches | 5 | 7 | 3 | 3 |
| Right returns first by 1.8 s | 5 | 12 | 4 | 11 |
| Advancing left landing by 1.8 s | 6 | 5 | 3 | 1 |
| Moving at 1.8 s | 3 | 2 | 3 | 2 |

All 45 reached full blend. Of these, 18 E and 20 H1 placements had a measurable right unload at both rates before loss. Median onset among those observed was 29 and 23 ms, respectively. These medians exclude missing events. The three H1 primary left loads by 1.8 s all followed right unload. Their median onset was 194 ms, with the left sole 3.5 cm behind the center of mass and 18.4 cm to its left. Median forward advance from the switch was 66 cm and peak clearance was 6.4 cm. There was no paired E primary load to compare directly.

Allowing brief touches gives five placements with firm left plants in both arms and at both rates. Median plant time moved from 209 to 170 ms, the sole from 10.6 cm behind the center of mass to 1.2 cm ahead, and lateral offset from 7.6 to 8.1 cm. These are five selected placements. Across the previous and H panels the paired H1 advancing landing counts were 1 versus 2 for E on seven changed placements, and 3 versus 3 on eight.

H1 always selected frame 3, labeled right support. Eight frames later the jog recording is at frame 11, labeled uncertain. E started at frame 0 or 14 and reached frame 8 (right) or 22 (flight). These are kinematic estimates without measured source forces. The live load difference is real in simulation, but the frame change also alters the target pose. This comparison cannot isolate the effect of stance duration.

For the next experiment, keep E's pose selection and vary only how quickly the reference advances during the blend. [16F3-B](../kick-recovery-16f3/README.md) used a speed ratio with a wider search. Here the input would be the load transition, with E's short search fixed. Compare fixed playback against one bounded adjustment based on live unloading. Record right recontact, left clearance and plant, yaw and pelvis height before considering training. Require a gain on unused placements without losing strike quality or late control.

## Why seven placements changed

H1 gained two main placements and lost two. It also lost one on the previous panel and two on the H panel. H2 kept hold 7 by falling back to E at 8 kHz. The table shows just the rates where the moving flag flipped within these seven paired decisions. All 16 runs passed the clean strike, survival, two supports and velocity checks. We checked the [scoring thresholds](flips.csv) with 16 additional replays that reproduced the observation traces. All eight H1 runs ended the scoring window with a lower pelvis. These are selected cases, so this does not estimate a typical height cost.

| Placement | Rate | H1 vs E | Decisive measurement, E to H1 |
|---|---:|---|---|
| fresh 13 | 4 kHz | Gain | Peak absolute yaw 1.050045 to 0.975 rad |
| prior 33 | 8 kHz | Gain | Peak absolute yaw 1.125 to 0.878 rad |
| new 24 | 4 and 8 kHz | Loss | Pelvis 0.831 to 0.769 m and 0.866 to 0.783 m |
| prior 22 | 8 kHz | Loss | Pelvis 0.801 to 0.737 m and chest upright component 0.809 to 0.758 |
| confirm 8 | 4 kHz | Loss | Peak absolute yaw 0.933 to 1.133 rad |
| hold 7 | 8 kHz | Loss | Peak absolute yaw 0.770 to 1.075 rad |
| hold 19 | 4 kHz | Loss | Pelvis 0.859 to 0.788 m |

The limits are absolute yaw below 1.05 radians, pelvis above 0.80 m and chest upright component above 0.80. The yaw miss in fresh 13 and the height pass in prior 22 were marginal. All changed runs in the table started unloading the right foot within 27 ms. None of the four H1 height failures had a firm left plant by 1.8 s. Three of the four successful E counterparts also lacked one.

On confirm 8 and hold 7, H1 delayed the advancing left landing from 132 and 126 ms to 166 ms. The first sustained left loads still began within 2 ms of E (about 165 ms). The sole moved from 5 and 9 cm behind the center of mass to 5 and 2 cm ahead at those loads. Both lost on yaw. On prior 33 a similar forward shift accompanied a gain. Neither a farther forward plant nor a matching foot label explains the result by itself.

## Reading the measurements

- The [plan](protocol.md) fixed the controllers, panels and thresholds before the replay. The [16H audit](../kick-recovery-16h/audit.py) verifies the comparisons against [16G](../kick-recovery-16g/cases.csv), including E. The single decision at 1.36 s uses the last completed physics step. H2 follows H1 only when right support persisted for the preceding 40 ms. Otherwise it follows E. No extra delay is introduced.
- In [events.csv](events.csv) all times are onset milliseconds from the switch. A blank means that the event was not established before loss. Right unload requires 30 ms below 100 N. The primary left load requires at least 100 N for 50 ms immediately after at least 30 ms below 100 N. Events count by onset, with the full qualifying interval observed before loss. The 440 ms cutoff is 1.8 s. The last completed step at 160 ms gives the load snapshot. Both feet below 100 N does not prove flight.
- Brief touches can interrupt the unloaded interval. As a secondary check, settled and return record the first 50 ms left and right loads after a 30 ms unloading interval, allowing intervening touches. Return first includes a right return with no settled left load by the cutoff. Landing uses the earlier 500 Hz detector. It requires 40 ms of clearance with zero force, a 1 cm peak, 15 cm forward advance and a 60 ms reload at 100 N starting within 100 ms of touchdown. It can miss short steps.
- Positions use the nearest 2 ms sample at load onset. Lead and lateral are left sole center minus body center of mass in world coordinates, in meters. Forward is the shot direction. Advance and peak are forward displacement and maximum sole clearance from switch to primary load. These differ from the detector's full swing measurements.
- [summary.csv](summary.csv) separates placements changed at both rates from those changed at one rate. The latter show only that rate. E is restricted to the same placements and rates as each selector. Counts require all included rates. For each median we average rates per placement, then take the median across placements with complete observations. Unload times use observed events. Left times and positions require primary load by 440 ms. These conditional medians can describe different subsets. The shared columns use only the same placements with a settled plant by 440 ms for both controllers. Moving is reported only for two-rate groups.

## Verification

Run the two audits from the repository root with Python 3.10 or later.

```sh
python3 research/experiments/results/kick-recovery-16h/audit.py
python3 research/experiments/results/kick-recovery-16i/audit.py
```

The second audit checks event coverage and timing against recorded losses, rebuilds the summary and checks the moving gates for the changed outcomes. It trusts the extracted measurements. [extract.py](extract.py) takes the local trace directory as its argument and writes the events CSV to standard output. Each panel-index-rate-arm.npz stores force (time, left and right load at native rate), kin (time and each sole's x, y, clearance) and obs (time and body state starting with center of mass x, y, z) from 1.10 s up to loss. Geometry and body state are sampled at 500 Hz. Native simulation still requires the local motion files, earlier controllers and weights. No training or gameplay changes were made.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
