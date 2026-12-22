# Reading the duel evidence

Start with the [handoff](../HANDOFF.md) or the [summary](summary.json).
The lab has no runtime dependency on this directory.
All delivered recordings were generated as checks and are excluded from the page.
Each opening and setting can be computed directly from the [source patch](../live.patch).

## Inputs, units and clocks

[proof.json](proof.json) identifies all 16 named release checks.
The compact [JSON Lines chronology](chronology.jsonl.gz) has one gzip-compressed stream with one object per key.
Read it with `gzip -dc chronology.jsonl.gz`.
The page exposes a copy of the current run through `window.duelEvidence()`.
Its clock and serial identify the displayed time and number of submissions.
The returned object cannot change the running experiment.

- Input fields are seed, blue side, red forward displacement in mm, red phase change in cycles and red mode.
  Active uses the original decision logic and stride suppresses red's swing request.
  The control is always zero displacement, zero shift and active mode on the same seed and side.
- A is blue home-8 and B is red away-8.
  The two initial configurations include world origins, heading, pace, phase, anatomical side and sight delay in ticks.
  Pitch x and y are horizontal, z is height, and the physical ball position uses its bottom.
  The Three.js centre is [x, z + 0.11, y] in metres.
  Velocities are in metres per second and spins are in radians per second.
- Each eye row is [delivery tick, local x, local forward speed, gait phase, sighting].
  A delivered sighting is [local ball x, local ball y, age in seconds].
  A null means there was no newly delivered position.
  Capture time equals delivery tick divided by 20 minus age.
  Each decision row is [tick, choice, reason].
  Exit records the final request and launch records its physical acceptance in seconds where available.
- Hits contain the player, side, marker, incident and outgoing state, boot velocity, normal, closing speed, tick, substep, step k and fractional entry.
  A strike time is (k + fraction) / 120.
  Closest-approach gaps are in metres and skin fields ending in Mm are in millimetres.
  Positive shoe gaps mean separation and negative gaps mean visible intrusion.
  The low-vertex support test is distinct from a bound that allows a different point to support the shoe at each instant.
- Changes report the first differing sight and decision as 20 Hz tick indices.
  The ball, pose and boot fields are 120 Hz sample indices.
  Null means no difference before the common comparison endpoint.
  Samples preserve the start, supported end, launches, touches, closest approaches and first changed ball sample where applicable.
- Fault and diagnostic record the earliest unsupported interval and the original witnesses.
  On an incomplete run first is null, and the closest approach for a whole run is withheld.
  On a completed untouched run first is the string "none".
  Excluded impulses are counted only for diagnosis.
  The existing [single-step witness](../../encounter/solver-witness.json) preserves the raw invalid interval for 9868816.

## What the receipts compare

The proof hashes use SHA-256 of the original JavaScript JSON serialization.
Raw covers the full CLI capture before redaction, including its diagnostic suffix.
Prefix covers the public clip with its settings and no endpoint beyond lastShown.
Skin covers the ordered measurements.
Chronology covers one record before adding the top-level key.
The fingerprint separately normalizes actor order and labels.
The optimized engine reports use an internal projection that retains the single interpolation bracket when needed.
Its internal prefix field is therefore not interchangeable with the public digest for a fractional stop.

[The old archive check](corrected/controls.json) verifies individual physics and measurements on 58 signed controls.
[The stock module check](stock-union.json) restores both old exports in RAM and compares 74 distinct raw captures.
[Readback](readback.json) checks the chronology and the seven one-player removal pairs.
[The frozen file list](freeze.json) predates the [held-back inputs](holdout.txt).
The [development](engine-final.txt) and held-back bundle reports contain a single JSON build record on line one, followed by a separate JSON object.
The first release cost in Node includes initialization and is separate from Chrome timing.
[The edge cases](edges.json) retain the labels and clocks for every tested slider combination.
[The browser receipt](browser/browser.json) includes hashes, input ownership, timestamps, the sampled skinned geometry and the profile cleanup result.
The [guide receipt](browser/guide.json) describes a different, read-only page in the same short hardware session.

The [input records](inputs.json) identify the only embedded motion file and the installed package versions.
The player's procedural geometry and the CMU acknowledgment follow the repository's docs/body-lab.md and research/mocap/locomotion.md.
The checked file contains the Three.js and meshoptimizer notices.
No third-party model, film, external font, network service or installation was added.
