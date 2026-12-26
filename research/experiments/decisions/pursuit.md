# C4.3. Movement after a touch

## Protocol before capture

Hold the [clear-on-strike controller](completion.md) fixed. Separate two
steering decisions without restoring the kick. Use the same C4.1 engine,
private sightings, live travel guard, deadlines, scoring and motor.
Keep existing support, visibility, eligibility and foot recovery gates.
Do not add a dribble plan, use world velocity or force a next touch.

- Clear is the C4.2 reference. Compare the unmodified live results too.
- Coast changes the recovery hold target when the player has just touched
  a visible ball and has no observed motion. Request continuation of the
  player's own velocity for the steering horizon, with zero swing.
- Pursue changes the short-touch hold when there is no commitment and
  the freshly observed ball meets the existing speed and direction checks.
  Use the ordinary moving approach horizon and finish offset. No old
  swing is available. This can also apply after a deflection.
- Together applies both changes. Neither change applies on a restart.

First run all four keeper orientations and inspect the first outfield
carry in seeds 2519401 and 2519404, normal order. The original player
played next in the first case and lost the second on clear. These are
deliberately selected examples, not a frequency estimate. Confirm the
same play before intervention. Then compare full three-minute openings
on the same twelve seeds in both team orders. Reuse the verified controls.

Compare first control or strike after a carry, fresh and repeated carries,
no-gain repeats, clean passes, opponent-first passes, pre-strike expiry
and keeper outlets. Count decisions changed by each rule and distinguish
them from numbers of carries. Pair team orders by seed. Preserve the C4.1
gates including repeat counts and rates. These are development examples.
Keep changes isolated and do not ship gameplay from this experiment.
