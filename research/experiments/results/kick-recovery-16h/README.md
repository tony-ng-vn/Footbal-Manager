# Phase 16H. Matching the loaded foot during recovery

Keep 16E. Strict matching recovered the gap to 16E on the 120 main placements, but it changed which attempts succeeded. Requiring a sustained load reduced interventions and saved one additional finish on the new panel. It still fell short of 16E. No controller here demonstrated a repeatable controlled finish at three seconds.

## Comparison

The outcome is a clean strike and controlled forward movement at 1.8 seconds, counted only when the same placement passes at 4 and 8 kHz. The previous 24 were first tested in [16G](../kick-recovery-16g/README.md). Only the last 24 are new in H. G2-S is the strongest contact-aware G variant on the main panel. Widening the search and adding velocity scoring were already separate tests in G.

| Selector | Main 120 | Previous 24 | New 24 |
|---|---:|---:|---:|
| 16E nearest pose | 22 | 7 | 6 |
| 16G G2-S wide search with contact cost | 15 | 5 | 4 |
| 16H H1 immediate support match | 22 | 6 | 4 |
| 16H H2 continuous support for 40 ms | 22 | 6 | 5 |

H1 lost hold 7 and hold 19 compared with E. H2 retained hold 7. Neither added a success on the new panel. On the main panel both recovered 11 moving finishes that G2-S missed and lost four that it achieved. No variant reached 2.5 s at both rates on the same placement. One unmatched H1 trial on the new panel, hold 23 at 8 kHz, reached 2.5025 s and failed control.

Keep the short pose search. Before changing another frame selection rule, compare the timing of unloading and the next landing through the blend on the paired gains and losses. The current record cannot establish whether the static support label still describes the player by the end of the blend.

## What changed

16E uses the closest leg pose among the first 22 samples of a jog-to-stop recording. The reference starts blending at 1.36 s and reaches 60 percent weight 160 ms later. H changes only the frame choice, preserving the controller, arithmetic order and physical limits.

- H1 restricts the search to frames labeled with the same single support as the live player, using the most recent completed physics step. Exactly one foot must carry at least 100 N. Otherwise it uses E.
- H2 requires the same single support for the entire preceding 40 ms, with the same fallback. It does not delay the switch.
- The source labels are estimates from sole motion and height, defined in the [G protocol](../kick-recovery-16g/protocol.md). The original capture has no force measurements in this lab. A side label alone says nothing about how much time is left in stance.

The two rates produced 239 handoffs on the main panel. One trial ended earlier. Of these handoffs, 117 had right-only support, 121 had both feet below the load threshold and one had both. No left-only support was observed. H1 changed all 117 right-only entries and H2 changed 81. Every change selected frame 3, at 60 ms in the recording. Among H1's changed entries the median leg pose error rose from 0.305 to 0.334 radians RMS. Matching the label came at a measurable pose cost.

H1 changed the decision at both rates for 45 placements and at just one rate for 27. For H2 the counts were 26 and 29. Both gained fresh 13 and prior 33, then lost new 24 and prior 22 relative to E. Both lost confirm 8 on the previous 24. The word new in a case name refers to a historical panel. The hold panel contains the unseen H placements.

## Follow-through

All three narrow searches reached 1.8 s on 49 of 120 and verified a third step on 68. The later left support count was 24 for E, 23 for H1 and 24 for H2. The third-step test ends at 1.8 s. It is separate from moving, which requires two earlier supports. See the [scoring criteria](../kick-recovery-16f3/README.md).

H1 recorded at least one qualifying landing after 1.8 s at both rates on eight main placements. None produced two qualifying landings at either rate. A swing must have at least 40 ms of unloaded clearance, 1 cm peak height, 15 cm advance and a sustained 100 N reload lasting 60 ms starting within 100 ms of landing. This detector may miss shorter steps. A single landing does not demonstrate an alternating gait. Only prior 55 at 4 kHz reached 2.5 s in H1 on the main panel, and it failed late control.

The 56 alternate kicks all ended before the transition. Forty were clean hits at both rates. They provide no test of recovery transfer. The new placements also use the original 11_01 kicking motion. No subject or motion generalization is established.

## Verification and limits

Run `python3 research/experiments/results/kick-recovery-16h/audit.py` from the repository root with Python 3.10 or newer. The audit joins [cases.csv](cases.csv) with the saved E and S baselines in G and verifies [summary.csv](summary.csv). Each of the 448 full H1 trials matched the E launch and boot speeds, impact and release times, and clean flag. When the chosen frame did not change, the saved E outcomes and loss time matched exactly.

The [plan](protocol.md) defines a one-time branch. Before the decision, H1 and E are identical. At each rate H2 therefore follows H1 when steady is 1 and E otherwise. The audit selects the corresponding recorded trajectory before pairing rates. The H2 rows are eight additional direct replays to check this calculation, including changes and fallbacks at both rates. The checker trusts the recorded 40 ms stability flag, source labels and physical event measurements. It cannot reconstruct them from raw force histories. The later column records H1 and replay landings only.

Native arm64 MuJoCo 4.2.0 used the frozen 16E checkpoint 18. The local player XML matched the repository model at the time of testing. Full simulations depend on earlier local controllers, motion assets and weights. This record contains no gameplay changes or training.

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
