# Input and verification notes

Before any new physical path was played, the initial draft of the launch-only rotation would have included a 60 degree approach.
I kept the unplayed draft separate and changed this control to a 3 m/s forward component at 9 m/s total.
Another launch variant duplicated the 6 m/s speed trial, so its forward component now stays at 2 m/s for a comparison with addForward.
The saved development inputs and generator check exclude the reserved 60 degree geometry.
The first two input tests failed before the generator existed, then passed.
The first diagnostic table assumed every input had a nominal transit time.
The unchanged reference has none.
The reader now keeps that field absent and uses zero only as the displayed nominal perpendicular offset.
No measured row or controller was changed.

Before freezing I also tested the exact 1.500 s endpoint.
A complete half second from there ends exactly at the final frame.
The observation helper now uses the terminal sample when a second interpolation endpoint is unavailable.
It uses measured root displacement in that case.
The archived timing metric still reports its original value.
No original result was overwritten.
The check in stability.txt covers 5,400 comparisons of common rows, including path hashes and all original decisions.
A separate reproduction compares all earlier files byte for byte.
The new guard comparator uses the same extra support projection in the selected rule at nominal drive time.
The existing decision functions and results are unchanged.

After the frozen trials I factored the support calculation from the local clip reader into support.mjs so the full panel can use it.
The first extraction omitted the assert import and stopped before any new result was written.
The shared calculation reproduced the original clip output byte for byte after the import was restored.
The first full scan then exposed a real missing near-ground band.
The assumption that a marked plant always has material within 3 mm was false on validation 9883414.
Both sides had three intervals with no candidate.
The reader preserves the frame clearances and the missing step IDs, leaves the incomplete band sum null and reports the separate unrestricted bound.
All other hit and support data, source code, scoring rules and paths remained frozen.
A first text preview of the counts also expected the new guard arm in the older speed challenges.
It now skips that column where no such arm ran.
No earlier evidence was removed.

The final checks used the same unmodified study source as the frozen runs.
The aggregate audit found 11 nonzero payload exits before the final verification pass.
Seven were intentional failing tests before implementation.
Four concerned the diagnostic readers described above, including the empty-band discovery.
Their repaired checks passed.
The archived data and initial negative results remain available.
