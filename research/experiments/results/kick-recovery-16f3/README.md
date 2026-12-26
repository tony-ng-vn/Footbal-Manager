# Phase 16F3. Kick recovery after a change of jogging reference

Keep 16E as the reference for moving recovery. F3-C kept more players above the loss thresholds at 1.8 seconds, but it also produced 45 paired early failures and lost 21 of 16E's 22 moving finishes. The tests do not show that sensing readiness improves recovery. No controller or gameplay change is proposed.

## What was tested

The frozen 16E controller (checkpoint 18) starts adjusting the kick 0.24 seconds after motion onset. At 1.36 seconds it begins blending the joint angles of a jog-to-stop recording, selecting the nearest leg pose in the first 0.42 seconds. 16F adds a placement correction for the lighter foot. F3 uses frozen 16E checkpoint 18 and omits the 16F placement correction. The three F3 tests are cumulative.

- A expands the search to one second, scores leg pose and horizontal velocity, and penalizes opposite support sides when both are identifiable.
- B also adjusts playback at 50 Hz using a filtered forward speed ratio limited to 0.5 to 1.5 times the source rate.
- C also replaces the fixed start with a 50 Hz check after release. A foot must have spent 30 ms below 100 N and now have 40 ms continuously at or above 100 N. The earlier unloaded flag stays set. Pelvis height must reach 0.78 m, chest uprightness 0.80 and forward speed 0.5 m/s. There is no fallback time.

All arms use a 160 ms blend to 60 percent of the hinge angle reference. The source contributes no imposed root velocity. These are repeated placement tests on two recorded motions, with one frozen policy. The 120 main placements (64 prior, 32 new and 24 fresh) use motion 11_01. Motion 10_01 reuses 56 offsets. The word fresh is a historical label. No panel is new confirmation data.

## Main results

Each count requires the same placement to meet the condition at both 4 and 8 kHz. All columns use the 120 main placements as denominator. Early loss was examined retrospectively.

| Variant | Loss before 1.36 s | Reached 1.8 s | Moving at 1.8 s | Verified third step by 1.8 s | Reached 2.5 s |
|---|---:|---:|---:|---:|---:|
| 16E | 0 | 49 | 22 | 68 | 0 |
| 16F | 0 | 49 | 17 | 68 | 0 |
| F3-A | 0 | 44 | 11 | 68 | 0 |
| F3-B | 0 | 42 | 10 | 68 | 0 |
| F3-C | 45 | 57 | 3 | 24 | 5 |

Time starts at motion onset. Loss is the first pelvis height below 0.65 m, chest vertical alignment below 0.65, or a non-foot body contact with the ground after the initial 80 ms. End time is capped at three seconds. Reaching a deadline only means no earlier recorded loss.

Moving requires a clean strike, survival, at least two alternating loaded supports and pelvis height above 0.80 m at 1.8 seconds. In the last 200 ms chest alignment must exceed 0.80, forward speed must exceed 0.5 m/s, lateral speed magnitude must stay below 1.2 m/s, horizontal speed below 3.5 m/s and absolute yaw below 1.05 rad. The separate third-step test checks right-foot lift of at least 2 cm and advance of at least 15 cm between right supports. This separate step test does not require the moving result. All 22 moving cases in E and only one of three in C also had a verified third step at both rates.

## Where the outcomes changed

- C gained 14 and lost six cases reaching 1.8 seconds relative to E. Its moving gains and losses were two and 21. On the 24 fresh cases, 1.8 s survival fell from 11 to 10 and moving from five to one. C lasted longer than E at both rates on 47 placements and less time on 52. The direction split across rates on 21.
- Before 1.36 seconds, C had failed on 52 starts at one or both rates, E on one. Of 41 C starts entering at 0.74 seconds at both rates, 34 failed early at both. Three of the five paired longer survivors entered at 0.76 seconds at both rates. State affects timing. These groups do not isolate a timing effect.
- All 718 F3 entries selected a frame with at most 1 cm of sole height difference. The selector treated the source side as unknown and assigned no mismatch penalty. Every A and B selection also fell outside E's search window. A raised the number of new left supports after the same 68 paired verified third steps from 24 to 32. This support check requires 50 ms at or above 100 N following unloading. The effects of the score and the wider search are confounded. B matched the initial reference speed to the simulated forward speed within rounding on 172 of 239 entries. The remaining 67 hit the 1.5x playback cap, leaving differences up to 0.418 m/s. The median initial gap was zero by construction. Subsequent physical tracking remains unverified.
- All 1,056 F3 comparisons matched E's saved ball launch speed, foot speed, first contact time, release time and clean flag. All 56 second-motion starts ended before any transition. The unchanged failures give no evidence about transfer after the handoff.

## Exploratory follow-up

C reached 2.5 seconds on 10 starts at 4 kHz and 20 at 8 kHz. Five overlapped. None of those five passed the paired 1.8 s moving test. Ten replay runs reproduced their saved end times and step flags. Of the five, prior 42 and fresh 0 passed a separate control check at 2.5 seconds at both rates. Neither had a verified third step by 1.8 seconds. The scorer stops checking for that step at 1.8 seconds, so later steps are unknown. Only prior 42 maintained forward speed above 0.5 m/s over the late window at both rates. Neither demonstrated a controlled stop. Fresh 0 reached the three-second observation limit, but minimum chest alignment in the final 200 ms was 0.706 and 0.707, below the 0.80 control threshold at both rates.

The late check uses a clean hit, two supports recorded by 1.8 seconds, minimum center-of-mass height and chest alignment above 0.80, the same lateral speed, horizontal speed and yaw limits as above, and at least 100 N combined foot load for half the 200 ms window. The stop test also requires maximum horizontal and absolute vertical speed below 0.5 m/s. These checks do not verify continued alternating steps or a sustained gait.

## Next comparisons

Test fixed 0.76 seconds against C with identical selection and playback. Include a wider-window pose-only control, and separate grounded, swing, flight and uncertain frames. Compare continuous motion clips under the same physics. Reserve new starts for confirmation and predefine early loss, moving recovery and late control.

## Evidence and limits

From the repository root, run `python3 research/experiments/results/kick-recovery-16f3/audit.py` with Python 3.10 or later. It checks cases.csv and late_checks.csv against sources.csv and recounts saved outcomes by rate, placement and arm. The rows are labeled E, F, A, B and C. The left50 field denotes a new left support after a verified third step. The original launch and step flags are recorded outputs. This check does not reconstruct them from raw contacts. The late checks can be recomputed from the recorded window measurements.

The ten targeted replays used Python 3.12.13, native MuJoCo 4.2.0 and NumPy 2.3.5. The source hashes describe files available at review time. The two included tables use LF line endings for hashing. They cannot prove the exact environment of the original runs. Full simulation still depends on local motion files, checkpoints and earlier scripts. This record contains no motion clips, model weights or gameplay code.

## Motion source

See the [motion capture notes](../../../mocap/README.md) for the source and retargeting limitations. The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
