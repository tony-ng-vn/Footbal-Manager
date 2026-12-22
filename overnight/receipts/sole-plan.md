# Can a pivot explain the apparent slide?

The recorded full-player strike has an apparent discrepancy of more than 96 mm when following one low vertex through the support interval.
It could be ordinary roll or swivel around different points.
Before changing any pose or measurement, ask how much horizontal motion is shared by every plausible point of the supporting boot, allowing the point to change freely throughout the plant.
Use the archived skinned viewer implementation and frozen traces.
No inputs to the game or its display are changed.

1. First reproduce the original marker measure on both supporting shoes at 120 Hz, confirming the sample window from the recorded anchor, the stored gap at impact and the 3 mm band.
2. Consider the piecewise linear chord of every triangle between samples.
At either endpoint, accept any part of a triangle that is 3 mm or less above the ground, including intersections along triangle edges and all floor penetration.
This includes every material point that enters the band on a linear chord.
Allow a different supporting point at every instant and even convex combinations of their planar displacements.
If a unit direction gives a positive minimum dot product with all these displacements, that much motion is unavoidable under this generous geometry.
Sum nonnegative bounds over the fixed interval and report separately any time without a candidate surface.
This cannot measure a ground reaction or prove contact.
3. Reject a check that detects unavoidable motion during a synthetic pivot about a grounded material point or during a stationary plant, misses a pure known translation, treats an airborne shoe as holding, or misses a possible contact inside an edge.
4. Challenge it at 1, 5 and 10 mm and without any height restriction.
Sample the actual displayed positions again at two and four times the source cadence to check curvature.
Separate backward from forward motion and locate the worst section relative to the strike.
If the upper-tolerance floor bound stays over 5 mm at all three frequencies on both legs with no missing coverage at that tolerance, call the slide unresolved by a pivot alone under the sampled interpolation.
This is the earlier diagnostic tolerance, not a human threshold.
Preserve the full underlying paths and report which claims cannot be made.
