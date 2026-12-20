# What actually hit the ball?

**At 45.518920 s the boot travelled at 2.541 m/s. The solver used 7.500 m/s.** This gap is real in the recorded motor. Closing the shoe visually cannot resolve it. The contact location alone is reachable on the reference rig. Sustained support is much less certain.

## Reproduce

Reference [5eaa8dd248a6cc3ec783e3d6083de517d840c8ab](https://github.com/tony-ng-vn/Footbal-Manager/commit/5eaa8dd248a6cc3ec783e3d6083de517d840c8ab), same `src` and motions as the research base at `75807109b366e897faba6dab288d2c3ad3503689`. Zero-based indices include restarts and control events. Both 60 s minutes used one low-priority process. No training.

```bash
source cloud/env.sh
nice -n 12 node research/contact/cases.mjs
for pair in 42-95 1002-3; do
  seed=${pair%-*}
  trace=artifacts/contact/trace-$pair
  nice -n 12 node research/contact/trace.mjs "$seed" "${pair#*-}"
  sha256sum "$trace".{json,csv} > "$trace".sha256
  nice -n 12 node research/contact/trace.mjs "$seed" "${pair#*-}"
  sha256sum -c "$trace".sha256
  nice -n 12 node research/contact/measure.mjs --rig --seed="$seed" --trace="$trace.json" --gait-only
  nice -n 12 node research/contact/measure.mjs --rig --seed="$seed" --trace="$trace.json"
done
```

[Recorder](recorder.mjs) uses two guarded, read-only taps in the Node 24 research process. They copy the actual sweep and the resolved impulses after rounding and before recoil. No second impact, no change to source files, no public fields. It stops on a missing or duplicated tap location or mismatched event, speed, order, actor or time. Use an uninstrumented recording to check the hash. A new solver version must be rechecked. A whistle suppressing a physical impulse in a future event stream also requires a fresh reconciliation.

The CSV follows the protagonist at each step end. JSON retains the 20 Hz decision frames with private observations, each 120 Hz row and all impulse vectors. Position uses metres about midfield with +x right, +y towards the near sideline, +z up. Ball z is bottom clearance. Angles are radians. An absent inspection row means the branch did not publish that endpoint. No anatomical foot side is recorded.

## Seed 42, event 95

Home 8 initially saw a ball estimate 0.45 s old. A fresh observation at 45 s changed the plan. At tick 905 the player asked to shoot towards (16, 0). At tick 910 the desired root target was (6.326, −0.298). The viewing frame at that tick is 18.92 ms **before** impact.

| Match s | Root XY m | Velocity XY m/s | Support | Requested / prepared m/s | State |
|---:|---|---|---:|---|---|
| 44.9167 | 3.872, −0.199 | 3.987, −0.675 | +1 | 0 / 0 | Receive |
| 45.2500 | 5.189, −0.326 | 4.714, 0.143 | −1 | 12 / 0 | Begin shot |
| 45.3500 | 5.616, −0.313 | 4.039, 0.116 | 0 | 12 / 0 | Flight interrupted the first wind-up |
| 45.5000 | 6.126, −0.299 | 2.765, 0.072 | +1 | 12 / 6 | Braking |
| **45.518920** | **6.176, −0.298** | **2.540, 0.065** | **+1** | **12 / 7.5** | **Strike** |
| 45.5500 | 6.251, −0.296 | 2.315, 0.058 | +1 | 0 / 9 | Hold, swing already spent |
| 45.7000 | 6.589, −0.288 | 2.765, 0.052 | +1 | 0 / 0 | Chasing again, rearmed |
| 46.1250 | 8.488, −0.263 | 5.990, 0.062 | +1 | 0 / 0 | Pursuit |

The step starts at 5462/120 s. Impact occurs 0.270394 of the way through it. Root XY is interpolated over that constant-velocity step. The solver uses the end heading 0.030757 modulo 2π, zero turn in this step, phase 3.27743 and 21 consecutive preparation steps. The first six aligned, supported steps prepare the swing. Available speed then changes by at most 0.5 m/s per step. Recovery to 9 m/s of preparation **after** impact gives no second powered contact. The old target is overrun by about 10 cm during the hold. Velocity never reverses. The new chase target is already downfield at 45.600 s.

| Measured or derived quantity | Pitch coordinates |
|---|---|
| Effective boot centre XY m | 6.575579, −0.285545 |
| Ball centre XYZ m | 6.785565, −0.283829, 0.110000 |
| Equatorial ball point m, derived from the normal | 6.675568, −0.284728, 0.110000 |
| Unit normal into ball | 0.999967, 0.008170, 0 |
| Boot centre travel m/s | 2.540163, 0.064930, 0 |
| Nearest disc point before contact m/s, geometric estimate | 2.540494, 0.024444, 0 |
| Velocity passed to impulse law m/s | 7.496453, 0.230643, 0 |
| Ball velocity in m/s | −1.046873, −0.049400, 0 |
| Ball velocity out m/s | 10.982604, 0.129798, 0.391932 |
| Net impulse on 0.43 kg ball N s | 5.172675, 0.077055, 0.168531 |

The moving nearest point changes as the normal turns. That term is tangential. The discrepancy **along the normal** remains 4.95748 m/s. For this circular boot no spin about its centre can supply that extra normal speed. The recorded 10.99036 m/s is the outgoing ball speed. The match exposes no measured joint torque or striking side.

Away 7 and Away 9 both saw the ball at age zero at tick 910. Away 7 was trying a pass at 5.69 m/s and never struck it. Away 9 was screening the shot, then moved to receive at tick 911 and chased at tick 922. That runner deflected the ball at 46.106829 s, event 96, with the same 2.54004 m/s translation in both tests. The apparent hesitation has a decision component. A scripted lateral defender in a drill has no private view.

## Anatomical sensitivity

[Reach screen](reach.mjs) uses the fitted skeleton as a scale reference, never as a solver input. Thigh and shin total 0.83125 m. Assume a level shoe, front centre 0.204 m ahead of the ankle, a 0.92 m neutral hip, and the last 8.33 ms at constant relative speed. Both possible hip offsets put the ankle 0.825 m from the hip at contact, about 10 cm laterally. Relative speed 4.96 m/s is below the fitted kick's peak sampled low forefoot speed of 8.89 m/s. Neither measurement proves the joint path.

Support code +1 lasts from 45.3583 to 45.7000 s. The estimated hip endpoints are 0.938–0.942 m apart. A single fixed ankle would be at least half that distance horizontally from one endpoint. With ankle height 0.09 m, that hip would have to lower to at most 0.775–0.776 m. The fitted kick's lowest root is 0.821 m before pose correction. Heel roll, pelvis tilt, a different stance or a step can change this bound. No anchor is present in the match to settle it. Do not treat a support code as a world-space lock.

## Independent physical checks

Every powered contact differed between travel and response, while all 135 passive touches used actual travel. Signed separation is the centre distance minus 210 mm. A small initial overlap is possible in the existing 2 mm compliance band.

| Seed and contact | Count | Median speed-vector error m/s | Worst m/s and event | Signed gap range mm |
|---|---:|---:|---|---|
| 42 powered | 23 | 5.642 | 11.512 at 29 | −0.009 to +0.046 |
| 42 passive | 62 | 0 | 0 | −2.000 to +0.450 |
| 1002 powered | 27 | 5.399 | 11.530 at 110 | −0.008 to +0.042 |
| 1002 passive | 73 | 0 | 0 | −2.000 to +0.790 |

The moving pass at 2.539353 s used (7, 0) m/s despite (0.664, 0.359) m/s travel. Moving the ball across by 0.25 m or 1.50 m left **zero contacts** under identical requests. Minimum sampled effective clearances were 89.8 and 1314.1 mm. The lateral defender touched at 2.899750 s while moving sideways at 1.50 m/s. In the soft receipt, the initial 0.954 m/s approach became 0.141 m/s. Turf friction, residual spin and repeated closing against the stationary foot produced eight passive impulses over 110 ms. The last left the ball at 0.0021 m/s. A harder receipt produced 22 impulses.

The symmetric contest gave four pairs of opposing impulses over 23 ms, the first pair ±0.8811 N s. Net speed was zero. Seed 42 events 51–58 likewise comprise four pairs. The first is Home 9 then Away 7, the second is Away 7 then Home 9. Each group shares a single incident and outgoing ball. Summing the same group momentum for every member would overcount. Changing roster order preserved the contest. All fixed drills reproduced the same ball frames and impulse records with the original active players and padded rosters of two, three, six and 22. The historical 2v1 controller is separate. [The first autonomous 11v11 sample](eleven.md) is independent of these exercises.

## Visual results at PR 53

The viewer and inspector both pass the exact replay events and display radius to `cast.prepare`. Both position the broadcast ball 145 mm above its bottom. Physical comparisons use the 110 mm sphere centred at the actual solver height. Nearest triangle gaps are signed, measured in mm. Negative means overlap. Gait only disables the optional recorded reach. All measurements repeated after reverse seeking. One Chromium 156 process, 1280 × 800 Broadcast.

| Seed | Kind and count | Median absolute gap to 110 mm sphere, before → after | Signed range after | Median absolute gap to 145 mm sphere, before → after | Signed range after | Display overlaps at impact | No display overlap within ±150 ms |
|---|---|---|---|---|---|---:|---:|
| 42 | 23 strikes | 283.48 → 29.01 | +24.70 … +33.75 | 255.09 → 1.48 | −3.06 … +8.93 | 13 | 9 |
| 42 | 62 touches | 301.82 → 27.66 | +14.47 … +55.85 | 274.06 → 3.47 | −10.10 … +21.65 | 26 | 32 |
| 1002 | 27 strikes | 290.47 → 28.29 | +22.16 … +33.64 | 262.30 → 1.50 | −3.73 … +6.51 | 18 | 8 |
| 1002 | 73 touches | 267.45 → 29.60 | +15.74 … +33.41 | 239.53 → 4.24 | −16.00 … +7.96 | 30 | 38 |

For event 95 the shoe went from +469.67 to −1.87 mm on the display ball, and +499.46 to +25.10 mm on the smaller sphere. In the unfamiliar 1002 pass at 2.747158 s, event 3, the display gap went from +284.45 to −0.21 mm and the smaller sphere from +312.62 to +27.77 mm. The physical velocity error stayed at 5.399 m/s. The worst post-cue display gap was +21.65 mm on seed 42 event 59. The deepest was −16.00 mm on 1002 event 114. The independent 25 cm and 1.5 m misses stayed clear by 195.7 and 1189.2 mm visually and 223.2 and 1225.5 mm against the physical sphere over 457 samples each. No physics tuning follows from either sphere's mesh gap.

The complete repeated `watch(42)` SHA-256 was `ebe7af3a3a778a19b550fd65313389dda760782ae0a0dfd6c3bea3e8c2bf1914`. The physical replay hashes start with `d2d8b968161b0f0b` and `4dd15841969682f1`. Each trace CSV and JSON matched byte for byte on its second run. In the live 11v11 packet at `2a178d0`, events are exact, poses are Float32 for display and private decision samples run at 5 Hz. The packet cannot prove a 120 Hz path. The integration owner declined extra fields for now. Keep the exact recorder offline.

## After PR 58

Repeat the commands above on [18d3067](https://github.com/tony-ng-vn/Footbal-Manager/tree/18d3067) for the original viewer with the probe installed. On [9eee3e2](https://github.com/tony-ng-vn/Footbal-Manager/tree/9eee3e2) both spheres have a **110 mm radius**. The inspection and live adapters both use the ordered events and the stage radius. The shoe is sampled from the same skinned triangles at the same time. The two centre heights can still differ because playback interpolates the ball bottom between frames and the solver records the height at impact. Neither distance is the collision solver's own clearance.

| Seed | Kind and count | Median absolute gap to displayed ball, gait → recorded reach (mm) | Display range (mm) | Gap range to sphere at solver height (mm) | Display overlaps at impact | No display overlap within ±150 ms |
|---|---|---|---|---|---:|---:|
| 42 | 23 strikes | 281.85 → 1.40 | +0.01 … +3.31 | −0.72 … +3.28 | 0 | 23 |
| 42 | 62 touches | 301.95 → 1.33 | −0.72 … +4.09 | −0.72 … +4.54 | 15 | 43 |
| 1002 | 27 strikes | 290.42 → 1.22 | ≈0 … +3.36 | ≈0 … +3.35 | 1 | 25 |
| 1002 | 73 touches | 267.43 → 1.64 | ≈0 … +4.83 | −0.31 … +4.83 | 2 | 64 |

Display gaps were +0.064 mm at 42 event 95 and +2.482 mm at 1002 event 3. At the solver height they were −0.715 and +2.082 mm. The largest display separation was 1002 event 13 and the deepest overlap was 42 event 59. The +0.25 and +1.50 m offset attempts stayed clear by 223.2 and 1225.5 mm over 457 samples each.

The maximum visible separation fell but **155 of 185** contacts never produced a measured display overlap, up from **87**. The overlap test counts zero or negative values before rounding. Even a hairline positive gap fails it, and an 8.33 ms sampling interval can skip a glance. All reverse seeks repeated. Both physical traces were byte-identical to the earlier build. The powered velocity discrepancy persists.

## After PR 79

On [bc2266b](https://github.com/tony-ng-vn/Footbal-Manager/tree/bc2266b) compared with [85bff68](https://github.com/tony-ng-vn/Footbal-Manager/tree/85bff68), first check that both adapters still pass the ordered events and the same 110 mm stage radius. The two physical trace files and their CSVs repeated byte for byte. All 185 signed gaps at impact repeated too.

| Actual mesh against sphere at | Absolute median | Deepest overlap | Widest separation | Overlaps at impact |
|---|---:|---:|---:|---:|
| Displayed height | 1.375 mm | −0.715 mm | +4.834 mm | 18 |
| Recorded solver height | 1.313 mm | −0.715 mm | +4.834 mm | 26 |

The number with no sampled display overlap within ±150 ms fell from 158 to 156. The only changed lags were for the same runner at seed 42 events 80 and 81, a touch at 36.231982 s and a strike at 36.253755 s. The newly measured overlaps were one sample after and one before respectively. These windows overlap, so the counts cannot establish two distinct visual contacts. The two offset attempts stayed clear by 226.0 and 1225.5 mm. Event 95 and 1002/3 retain the distances above. See [the separate speed check](feasibility.md) for what the physical motor could deliver.
