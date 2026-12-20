# Does the frozen player still finish against different defensive cover?

## Decision before testing

Change how far the opposing support players drop toward their own goal. Use the [same two depths](../stopping/last-seen/pairs.ts) as the existing pass study. A higher screen is 25% of the way from ball to goal. A deeper screen is 60%. The focal side stays at 42%. Both teams keep the ordinary 7 m support range. These fractions guide a defender's preferred position when covering. A runner still moves from a personal observation.

- Pin the simulator and saved-state helper to `34af4b4ad734cc0ef77ebcffe07941bd62c8b60f`. Use [the original winners](open-play.json), fit 425 at update 96 for both kinds of training. No adjustment, learning or selection.
- Use seeds 1450–1451 for development and 6046000–6046031 for validation. Each seed gives four ordinary minutes, two screen depths times two assignments of the focal side. Audit all four. Preserve failures and warnings.
- Reuse [the original shot sampler](transfer.ts). Take an eligible open-play shot request, leave 4.8 s before the next eligible request and require room for a full window. Then keep only the shots of the focal side. Save both support profiles with the checkpoint. The ordinary continuation must reproduce the recorded frames and events. The model receives its own belief and the chosen shot target. It never receives a support profile.
- Replace only that shooter's movement during the active plan. Compare match practice, equal extra drill practice and the ordinary controller on the same openings. Count direct goals, first contacts, strikes and both rescues and losses. The primary measure is direct goals per eligible shot. Compare within each depth. Different screens can produce different situations.
- Combine both side assignments for each seed when computing the paired 95% intervals. Include seeds with no openings. Require positive lower limits against both alternatives at both depths and no ordinary audit errors to open confirmation, 6046100–6046163. Apply the same rule in confirmation. Do not extend or select a model on a failed comparison. No new full-minute player study or release follows from these isolated shots.

## Reproduce

One low-priority Node worker. Run from the repository root. The final command below checks validation and can open confirmation only when validation passes. Use `validation` instead of `confirm` to stop after validation.

```bash
source cloud/env.sh
lab=research/intelligence/finishing-004
export FINISHING_REV=34af4b4ad734cc0ef77ebcffe07941bd62c8b60f
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/screens.ts" development
nice -n 19 node --import "./$lab/snapshot.mjs" "$lab/screens.ts" confirm
```

The pre-study check reproduced the original 42, 383 and 399 match hashes and all 15 development opportunities across the main update. Explicit default settings gave the same frames, initial beliefs and saved states in game 1450. The two paired statistics on the 459 previously tested approaches were unchanged. The two depth variants produced 39 focal opportunities in eight development minutes. Only the reserved comparison is evidence about performance.
