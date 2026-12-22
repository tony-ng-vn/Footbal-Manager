# Sources and reuse

This is a local deterministic reproduction.
The question concerns a particular archived controller and contact audit, so the primary evidence is the supplied code, archived measurements and independent reconstructions.
No external behavioral or biological claim is made.
No online literature, browser, installation or GPU was needed.

- The [original decision](../HANDOFF.md), [selection](../selection.md), [corrections](../CORRECTIONS.md) and [paired measurements](../MEASUREMENTS.md) define the conditional pressure endpoint and the exact motion histories.
  The one-shot refusal in every apparent gain led to the gait-only retry and isolated 50 ms offset controls.
- The [timing study](../../timing/HANDOFF.md) and [foot work](../../feet/follow-through/HANDOFF.md) supply the actual private camera, frozen decision, single-use admission plan, gait, transfer screen and warning limits.
  The fit and the precision of first impact are separate from a useful action.
- The [full trajectory audit](../../receipts/duel-audit-final.json) checked 33 original clips, 34 contacts and 6787 supplied samples.
  It found zero endpoint ball and foot error and a maximum pose difference of roughly 4e-15.
  I pinned its input and reproduced all 256 archived pressure hashes.
  That agreement tests replay fidelity.
- The [strike audit](../../receipts/strike-audit.md), [original fault analysis](../FAULTS.md) and [independent solver witness](../solver-witness.txt) require an earlier cutoff when another entry occurs inside a physical step.
  They motivated separate chord, refined and geometry clocks even if only a shallow inward crossing occurs.
- The [independent shoe results](../../shoe/HANDOFF.md), [measurement method](../../shoe/METHOD.md), [sources](../../shoe/SOURCES.md) and [first-contact exceptions](../../shoe/exceptions.csv) identified two wrong actors and two missed entries across the archived controls.
  This study uses the full independent posed triangle reference directly, without fitting a replacement primitive.
  [The import check](shoe-modules.txt) records the original and relocated SHA256 values.
  The three copied modules differ only in import depth.
  Their original source is in [the shoe increment](../../shoe/shoe-increment.patch).
  No prior evidence was edited.

The patched source paths use the project root.
The [increment](clock-increment.patch) adds a separate research/phase1/encounter-clock directory.
Its README explains the resolver, physical audit and row layout.
The [whole patch](clock.patch) contains the exact encounter dependency, including the pre-existing extraction from src/body/controller.ts.
The new control cannot be selected by live gameplay.
