# Fixed-tape support correction

The original one-seed development pilot found only 29 trial support starts against 192 stock.
Inspection showed that a tiny change at launch eventually sent the trial ball out at 6.85166 s.
The frozen decisions ignored the new restart and the support scorer excluded almost all remaining activity.
This is a consequence of using an unresponsive brain tape.
Recompute trial support eligibility and support persistence with the original ball and original restart mask, exactly as for isolated turns and central occupancy.
Preserve independent ball motion for post-release and post-loss tests, and each arm's own decisions, ball and whistle for live comparisons.
Recheck all other pilot output and the one-second trajectories for exact equality.
The controller, splits, gates, intent, ball physics and measured paths are unchanged.
The initial invalid pilot is saved here and excluded from totals.
