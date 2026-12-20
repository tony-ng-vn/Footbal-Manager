# Did the player kick the ball 28 times?

Home 6 backed into the ball, maintained pressure and turned. All 28 impulses were passive. Each happened at a different time. Each had one boot constraint, no other supporting boot or post, and a positive closing speed. The player asked to carry the ball. A forward swing could not power a hit on the **back** of the contact disc.

## Read an impulse

Use the [recorded trace](trace.md) and Node 24. This reads the 120 Hz solver observations offline. It needs no rig, model or new replay fields.

```sh
source cloud/env.sh
node research/contact/trace.mjs 42 95
node research/contact/closing.mjs artifacts/contact/trace-42-95.json
```

Read each line in event order. The time is seconds from kickoff. `command` is the 20 Hz input tick. `published` is the tick that delivers the event in the stream, one later even for an impact right at the start of a step. All speeds below project onto the horizontal normal **from boot towards ball**, in m/s. Positive means closing. Impulse is the magnitude on the ball in N s.

| Event in its original replay | Root | Turn | Other motion | Extra speed in response | Incoming ball | Closing speed | Impulse |
|---|---:|---:|---:|---:|---:|---:|---:|
| 42, 95 | 2.541 | 0 | 0 | +4.957 | +1.047 | 8.545 | 5.176 |
| Home 6, 230 | 0.666 | 0 | 0 | 0 | 0 | 0.666 | 0.321 |
| Home 6, 256 | 0.839 | 0 | 0 | 0 | −0.823 | 0.016 | 0.008 |
| Home 6, 257 | 0.803 | +0.902 | 0 | 0 | −0.826 | 0.879 | 0.424 |
| Away 8, 106 | −1.229 | 0 | 0 | 0 | +1.993 | 0.764 | 0.369 |
| Away 8, 127 | −0.546 | +0.432 | 0 | 0 | +0.561 | 0.447 | 0.215 |

[The calculation](closing.mjs) uses actual root displacement and the change in the forward 0.40 m offset. Remaining travel includes ankle deflection and any change of sweep after a rebound. The `swing` column is the normal difference between the velocity used for response and the sweep. It can differ from both the requested swing speed and the prepared speed. The incoming ball contributes its **negative** normal velocity. These terms add to closing speed. Outgoing ball speed contributes nothing to the calculation.

## Two autonomous 11v11 observations

Two approved reads of development seed 20261220 on separate revisions of `integration/eleven`. The paths differ. Use the second example as a check of the explanation. The two runs cannot establish a gameplay improvement. One low-priority Node process per recording, sequential, 4.16 and 2.91 CPU seconds including inspection. No training. No further seed runs for comparisons. Indices start at zero and count all events.

1. [94fb652](https://github.com/tony-ng-vn/Footbal-Manager/commit/94fb652bc6a09291f74505decb717783a9355f40), first 111 s. Control at 108.600 s, fresh ball sighting, carry request at 108.700 s. During events 230–257 at 108.778965–109.050000 s, the ball is only 217–221 mm from the root. The effective boot is ahead of it. The normal points almost opposite to facing, with dot product −0.935 to −0.917. The boot moves backwards at 0.651–0.766 m/s along that facing. The first 2.7 m/s request has reached 2.0 m/s by event 230. At 257 the request rises to 4 m/s but the turn drops preparation to 2.2. No powered strike. The opponent reaches the ball at 109.313536 s.
2. [a76f9c1](https://github.com/tony-ng-vn/Footbal-Manager/commit/a76f9c19175843b070b50cdd50f1ba2ddf3a8f63), first 63 s. Away 2 passes at 59.94341 s. Away 8 receives at 60.88514 s, event 105. The ball clears by 21.35 mm before the next contact. The subsequent 21 passive impulses are events 106–127 at 61.027461–61.252807 s. Keep event 113, control, **before** touch 114 at the same time. The ball is 607–610 mm from the root on the front side of the boot. The player backs off to recover balance, then chases. The observed ball is fresh and swing stays zero.

The last touch in each run is important. At 109.05 s, command tick 2181, step 13086 fraction zero, the first runner changes turn rate from zero to 6 rad/s. The boot velocity changes by 2.325 m/s in one step. Along the normal the root alone is losing ground to the ball by 0.023 m/s. Rotation adds 0.902 m/s. The actual boot travels at (1.355, 2.442) m/s. The impulse (−0.138, 0.400, −0.012) N s changes the ball from (−0.347, 0.750, 0) to (−0.669, 1.680, −0.027) m/s. The stream delivers it with tick 2182. At event 127 of the other opening, rotation contributes 0.432 of the 0.447 m/s closing speed.

**Powered kicks still have a separate problem.** Across the two saved openings the velocity used for response matched the effective disc's travel in all 156 and 69 passive contacts. It differed in all 44 and 26 strikes. The median magnitude of that vector difference was 3.317 and 2.207 m/s respectively. The worst was 10.521 m/s on `94fb652`, Home 7 event 173 at 85.06276 s. The disc travelled at 0.540 m/s, the response used 11.000 m/s and the ball left at 14.793 m/s. The extra speed along the normal ranged from −0.197 to +10.467 m/s across both runs. These recordings share an opening and cannot estimate a population rate.

## Check for a break in contact

Physical gap is horizontal centre distance minus **110 mm ball + 100 mm effective boot**. Negative means overlap. Use the 2 mm compliance band and 120 mm height limit of the [loaded-foot check](load.md). Distinguish tiny positive clearances from an observed release. The first event in each run follows a clear interval. Between subsequent hits the ball stayed inside the band at every sample.

| Player | Impulses starting at step fraction zero | Signed gap at impulse (mm) | Largest gap at retained endpoints (mm) | Largest gap including recoil (mm) | First retained release after run (s) |
|---|---:|---:|---:|---:|---:|
| Home 6 | 25 of 28 | −1.113 to +0.026 | +0.523 | +0.851 | 109.066667 |
| Away 8 | 15 of 21 | −1.201 to +0.041 | +1.299 | +1.440 | 61.266667 |

The [recorder](recorder.mjs) retained every original impulse and captured sweeps, constraints and motor steps for the final 11 seconds of each run. Between impulses, sample the actual private post-impact boot chord and the engine's free ball advance in 64 equal subdivisions of each uninterrupted segment. Check the computed endpoints against the next incident state or saved ball within 1 nm. There were 2,275 and 2,080 evaluations including shared ends. A briefer excursion between samples remains possible. Multiple impulses across time reflect a unilateral constraint being revisited as the motor and turf change speed. These incidents have no extra solve at identical time. A presentation can follow sustained pressure while preserving the physical samples and the stronger final impulse.

## Check the displayed shoes independently

Use the saved frames and sightings, encode the aligned crop with the real Float32 packet writer, decode with the viewer strip and pass local events and the stage radius. Compare the original presentation on both builds with [Character's files](https://github.com/tony-ng-vn/Footbal-Manager/commit/26dfd1098c72f28ceb5641e6801b507a766867e6) from [PR 73](https://github.com/tony-ng-vn/Footbal-Manager/pull/73) and the absolute first tick for the idle clock. The integration adapter still needs to supply this optional tick on these revisions. Force close detail and query the [actual skinned triangles](surface.ts) of both shoes against the displayed **110 mm** sphere. These are headless pose measurements. No pixels or joint forces are measured.

| Player | Samples at 240 Hz including final point | Signed nearest visible gap before → candidate (mm) | Both shoes overlap before → candidate |
|---|---:|---|---:|
| Home 6 | 67 | −109.958 … −58.809 → −0.040 … +0.581 | 67 → 0 |
| Away 8 | 56 | −0.779 … +17.313 → −0.205 … +0.421 | 0 → 0 |

At the 49 events themselves, Home 6 ranged from −107.725 to −58.809 mm before and −0.040 to −0.017 mm after. Away 8 ranged from −0.215 to +0.0002 mm before and −0.193 to +0.0002 mm after. The largest discrepancy in any ball XY component at a whole tick was below 0.001 mm, exactly matching Float32 rounding. Fractional times matched within 10 nm. Both ball paths were identical across renderers and reverse seeks repeated the shoe measurements. Crops end at 111 and 63 seconds respectively. Longer playback still belongs to the viewer review.

The match records a single effective boot and a support phase of +1 throughout both sets of impulses. It cannot tell which anatomical shoe struck, whether studs stayed fixed or what a knee could withstand. A visual adjustment cannot correct the abrupt motor turn.

The follow-up integration [d36f61f](https://github.com/tony-ng-vn/Footbal-Manager/commit/d36f61f7cfb4c297d0f1076b2bc7181c50fb59cd) supplies the same local events, radius and first tick to both its viewer and its inspection tool. Decoding the **two saved crops** with that adapter reproduced both candidate result files byte for byte. Later gameplay changes can produce different sequences.

## Small-game regression after PR 73

On [3839635](https://github.com/tony-ng-vn/Footbal-Manager/commit/3839635d33d48e5907b3d429b27b5e063822d813) repeat the [same two rig measurements](trace.md#after-pr-58) against `d733e4f`. Both the live 3v3 adapter and the inspection adapter pass the ordered events and 110 mm radius with a timeline starting at zero. Both physical recordings are byte-identical. The Broadcast inspection in Chromium 156 still sees +0.064 mm at 42/95 and +2.482 mm at 1002/3. Across all 185 contacts there are 18 visible overlaps at impact and a range of −0.715 to +4.834 mm. The two offset misses stay clear by 226.04 and 1225.49 mm.

One visible gap increased by more than 0.1 mm. At 1002 event 62, Away 9 at 25.391914 s, it grew from +2.134 to +2.694 mm. At 120 Hz the count with no sampled overlap within ±150 ms went from 155 to 158. Seed 42 events 102 and 115 and seed 1002 events 57 and 67 lost one, while 42 event 114 gained one. A small positive measured gap still counts as clear. None of these pose measurements can determine whether a physical impulse occurred.

## Would a slower change of heading help?

**Keep this offline.** The [trial motor](turning.mjs) takes one decision interval to reach its maximum turn rate from rest. It reduces abrupt motion but worsens one reception. This change cannot resolve the difference between powered speed and boot travel.

Keep the 6 rad/s ceiling and allow a change of at most 1 rad/s per 120 Hz step. Calculate the braking distance in discrete steps so a steady target can be reached without oscillating. A newly reversed target can still require braking past it. The original request determines alignment and the original motor still resolves steering, preparation, player collisions and support. Only the trial gait memory gains an angular rate. The 50 ms ramp is an engineering scale. We have no measured human acceleration limit from these clips.

Run [the paired drills](turns.mjs) with Node 24. Add `--save` to retain both 120 Hz paths under `artifacts/contact`.

```sh
source cloud/env.sh
nice -n 16 node --single-threaded research/contact/turns.mjs
nice -n 16 node --single-threaded research/contact/turns.mjs --varied
nice -n 16 node --single-threaded research/contact/cost.mjs original
nice -n 16 node --single-threaded research/contact/cost.mjs turning
```

Run the same commands with `--regulation` in a disposable export of `d36f61f` with this folder copied in. Use identical recorded commands in both arms. Use a ball between the runner and boot and a moving ball coming from in front. Change the timing, turn direction and lateral offset. Include angled passes, moving receptions, a defender switching direction, opposing pressure and wide misses. Freeze the controller before changing speeds, angles and turn times in the second set. Require smaller jumps, no sacrificed first strikes or contact in wide misses and no worse penetration. Count each starting condition once, regardless of roster repeats. All are seed-2 drills with no autonomous match decisions.

| Controlled starts | Peak change in boot velocity per step (m/s) | Starts with a hit | First powered | Impulses | Repeats inside the band | Worst retained gap (mm) |
|---|---:|---:|---:|---:|---:|---:|
| Initial 59 | 2.473 → 0.487 | 44 → 45 | 10 → 10 | 122 → 152 | 58 → 85 | −2.000 → −2.000 |
| Varied 48 | 2.402 → 0.445 | 34 → 35 | 6 → 6 | 131 → 162 | 83 → 114 | −1.287 → −1.663 |

Both new first touches occurred at 80 mm of lateral offset. No original first contact was lost. All 24 wide attempts and both previous pass misses stayed clear. For every start the two and 22 runner comparisons agreed. Every seventh also checked three, six and reverse order. The small and regulation summaries matched byte for byte. All 104 checkpoints with nonzero turn rate on each pitch reproduced the remaining frames and ordered events with the trial motor state. The first half-turn check compared −π and +π literally. Both controllers reached −π. Comparing wrapped headings fixed the check.

**Worst deterioration.** In varied case 28 the runner backs off at 1.16 m/s. A ball rolls in at 2.86 m/s, offset 80 mm. At 50 ms the requested heading changes by +0.34 rad. The original motor has finished turning at contact. The trial still turns at 0.8 rad/s. First impulse drops from 0.806 to 0.719 N s. The largest sampled gap before the next touch falls from 4.247 to 0.005 mm. The next contact follows after 0.174 ms instead of 66.85 ms. Both runs end contact at 350 ms, but impulses rise from 18 to 26 and the deepest retained gap worsens from −0.792 to −1.663 mm. The trial's private recoil lasts only 29 µs. The next sweep changes by 0.557 m/s relative to that recoil. The ankle keeps displacement alone. Across the 48 starts there were 31 more loaded impulses, one fewer measured return after separation and one more first contact. No same-time repeat by the same boot.

**22 players, one CPU.** Intel Xeon Platinum 8573C, Node 24.22.3. Two processes per arm in reversed order on the same logical CPU. Each discarded four warm-up batches and measured twenty batches of four plays. Median CPU milliseconds per simulated second on the regulation pitch were 3.41 → 3.27 for the moving pass and 7.26 → 6.60 for sustained pressure. The corresponding 95th percentiles were 13.80 → 7.54 and 17.36 → 12.44. The ranges overlapped. These noisy timings include movement, contacts and frame collection with fixed commands. No graphics, team policy or learned inference. Do not infer a speedup.
