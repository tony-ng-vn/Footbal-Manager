# How often does the passer need to look?

The [timing study](../stopping/README.md) found limited value in repeated looks after the opening plan.
Test whether #8 can look every 200 ms and keep the last planned start between looks, saving observations without changing which passes #7 controls.
Count both directions of change even if the total stays constant.

## Controlled comparison

Use the [five-response model](../stopping/results/policy.json) and [reader](../../../src/pass-forecast.ts) from `0c9df0c` without fitting.
Keep all eleven 100 ms action slots, the six-second physical deadline and the original 2v1 controllers.
Change only the information used for timing the approach.

- The full reader observes the defender at every slot until committing.
- The sparse reader observes at slots 0, 2, 4 and so on.
  It remembers the last sighting and intended start, including a start due in a blind slot.
- The stale control follows the same observation schedule but updates the plan on blind slots as if the last sighting were fresh.
- Also compare the opening plan alone, an immediate start and a fixed 100 ms delay.

Advance the reader clock on every slot.
Feeding back the last sighting adds zero speed change on a skipped slot.
Only the stale control adopts that slot's inferred weights.
The next actual observation uses the evidence table for the elapsed time and the speed difference from the last actual look.
That can miss reversals between looks.
The reader was calibrated at 100 ms, so this measures the cost of using this frozen model with sparse input.

## Development samples and decision

Use openings 250000 through 253999 in each group.
Sample a familiar response with `defenseFor` and an unfamiliar response with `intermediateFor`, using the same seeded quantile.
Report the groups separately because the openings are shared.
Keep 254000 through 254031 for independent implementation checks.
Keep all openings and score each policy by the physical outcome of its chosen start.

Measure reception, clean reception, delayed starts, changes of timing, actual looks up to commitment and rescues and losses against immediate play.
Compare sparse against full with [paired differences](../stopping/paired.ts) and descriptive 95% intervals.
Compare sparse against stale and full against the opening plan to isolate updating effects.
Show results for the openings that planned a delay because immediate choices cannot benefit from later observations.
A single changed reception refutes exact preservation.
If outcomes differ, keep gameplay unchanged and check the mechanism before considering a tradeoff.
Even identical results would require a fresh test before generalizing beyond this drill.
