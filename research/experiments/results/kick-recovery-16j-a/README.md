# MuJoCo kick recovery closed after 16J-A

Archived as a research baseline. Keep frozen 16E checkpoint 18, the 28 diagnostic traces and adverse cases. No more recovery or training work is scheduled.

- A fixed penalty for faster launches is unsupported. A lighter diagnostic ball at +2 cm launched faster and restored support and survival at both rates, but neither finish passed the moving criteria.
- The 1.36 s jog handoff is too late to explain the initial divergence. Placement already changes commands at 0.220 s. The first right landing and subsequent weight transfer change well before handoff. The support deficit persists across load thresholds.
- We found no abrupt box contact switch near zero or ankle limit unique to failures. The clock-matched air kicks also fell. These results do not isolate a single defect, prove a human recovery law or validate the ankle override.
- Carry forward the distinction between preparation, achieved foot motion, actual contact and independent ball response. Reopen only for a specific transferable physical defect. No intervention was tested after 16J-A.

See the [diagnostic report](REPORT.md) and [per-rate data](diagnostic.csv). This follows [16I](../kick-recovery-16i/README.md). The original lab, checkpoints and raw trajectories remain local. This archive preserves the protocol, measurements, checks and trace hashes.
