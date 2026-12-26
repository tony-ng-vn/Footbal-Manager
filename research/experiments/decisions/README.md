# Pass and carry decisions in 11v11

## C1. Reproduce the development inventory

Run from the repository root with Node 26.15, Git and tar. Use a new output directory.
No npm packages, network access or archived working files are needed. The checkout
must include the history back to bfdffc11820ced27283b9441e97b5d12d69c3774.

    node research/experiments/decisions/run.mjs artifacts/decisions-c1

This is a frozen pre-calibration experiment. The runner extracts that revision to
a temporary directory and applies motor.patch there. The patch records the six
experimental source changes in the original shared-possession-value workspace,
including pass paths, perception and contact handling. The runner adds observation
and single-request substitution hooks there only. No game files are changed.
Do not apply the patch to a live branch.

Controls cover four previously examined seeds with both team orders, each for
180 seconds. Event hashes and player/tick identities in controls.json come from
the original controls. Menu hashes pin the corrected C1 replay including the
private belief, abilities, boot, observations, original ranking and active plan.
All eight event logs and all 48 original winner and alternative indices were
checked against the archived pilot. A mismatch fails the run. There is no cache.

## What was sampled

The player ranks actions from private information. A full ranking can occur during
an existing pass. Nine selected cases involve such reconsideration. Each record
keeps the incoming commitment and the plan still active at the full ranking,
including aim, deadline and swing state. The normal engine controls whether a
new request keeps the old deadline.

Inventory selection is retrospective. Group rankings by player between physical
contacts or stoppages using events delivered through the decision frame.
A touch at zero elapsed time after the command belongs to the next frame.
The old timestamp rule used five later observations at selection. The correction
adds one group without changing the 48 selections. Opening 44 at tick 463 guards
this boundary. A stricter grouping across repeated touches by the same player
is reported for sensitivity.

Choose a ranking per group by deterministic hash, order groups by a separate
hash, then take six per opening spaced at least six seconds apart. Later rankings
can affect which earlier cases are selected. This is a development sample, not
an estimate of live play frequencies. Keep both team orders and all branches for
a seed together. The sample has 32 midfield, nine defensive and seven attacking
third situations, with no keepers. The top opposite action inherits the existing
scorer's blind spots. Twenty alternatives have an unknown release forecast.
Unknown and infeasible forecasts remain distinct.

## Local evidence

- inventory.json records exclusions and counts. Of 1,983 full rankings, 1,857
  have a pass and carry, a winner in those families and six seconds remaining.
  There are 1,178 player/contact groups or 699 with the stricter grouping.
- scout.json contains the 48 private menus and audit metadata. Do not use
  rankings, group keys, simulation IDs or future evidence as predictor inputs.
- smoke.json records two additional paired replay checks from opening 44.
  Reproduce the whole prefix and the focal menu, change one request, and
  leave all players free to reconsider. At tick 215 the alternative requests
  away-11. The aim changes at 258 and the command at 259 still targets away-11.
  Away-10 touches the ball. The first touch does not establish intended delivery.

This package supersedes the two local timestamp-based collectors. Preserve raw
outputs locally. These checks establish replay fidelity only. No holdout,
training, live controller change or claim about human play is involved.
