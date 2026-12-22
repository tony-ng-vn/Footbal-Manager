# Reading the release records

Start with [the 33-row clock](chronology.csv) and [the independent summary](stats.json).
The two repeated player numbers use home-8 for blue and away-8 for red.
A side names the anatomical boot in each measured pose.
Time zero is the release.
Lengths use metres except for fields labelled mm or Mm, where the unit is millimetres.

## Inspect a row

The gzip files contain ordinary JSON.
Look up a case name under results in the [development set](proof2.json.gz) or [reserved changes](held.json.gz).
For example, reversal names Between the boots on the right.
Each row holds the trace, its SHA-256 digest and the stock comparison in ref.

- trace.input is the menu selection, red's added stride in cycles, the position change in mm and the ordinary-stride switch.
  trace.start, trace.release and both players' config objects specify the independent release.
  No event table is needed to repeat it.
- The two players have individual observations, decisions, an exit from decision making and a swing launch when there is one.
  A sighting has a delay.
  A decision tick is 1/20 second.
  A motion step is 1/120 second.
  The continuous step is six times the tick plus substep plus fraction.
- trace.frames contains the release, in-range bookmarks, swing starts and last safe instant, including poses and the free ball.
  Reconstruct its centre in physics coordinates by adding 0.11 m once to position.z.
  Three.js uses the second coordinate for height.
  The displayed panel pattern estimates rotation.
- trace.first describes the earliest boundary.
  Only hit is a confirmed boot.
  Other means a different part of a player came first.
  Clear covers two seconds without a player entry.
  Unresolved means the displayed clock stops at a conservative limit.
  The end field always bounds seeking, including when a rejected candidate has a later time.
- The direct face, signed gap samples, other boot gaps, body clearances, refined time and derivative checks are in trace.check.
  The full-resolution search retains candidate intervals.
  Candidate times past the limit are diagnostic.
  A crossing in trace.marker follows the independent old-marker comparison.
  An old marker after the first surface has no playable frame.
  A negative gap means overlap on that hypothetical path.
- The near list holds a positive minimum from the verified prefix.
  Outside the search band only the lower bound is reported.
  The support track follows one material vertex in horizontal coordinates from the opposite plant through the fractional end.
  A missing track is never zero slip.
- ref.digests hashes the full generated pose sequence for each player separately.
  The recordedHits and archivedIssue fields describe the old command-line experiment only.
  Removed counts the tail samples discarded for the independent release check.
  A start or hash alone is insufficient evidence of a changed decision.

## Audit paths

[The independent reader](../audit.py) reconstructs distances, timing, entry signs, speed limits, support spans, body ordering and cross-platform differences.
[The paired reader](../compare.py) compares each player's first different sighting and decision on the shared prefix.
Null means that no such difference was observed there.
Hash equality tests the entire available sequence.
The number of rows is a control count for deliberately selected examples, with repeated starts and mirrored sides.

[The hardware log](browser2/browser.json) records 20 reads over 15 settings, including repeated reads.
[The raw readings](browser2/readings.json.gz) preserve all values from those checks.
[The expected poses](expected2.json.gz) come from separate reconstruction in Node.
The first browser's [strict failure](browser1.txt) remains in the record.
[The patch between browser rounds](pilot-to-final.diff) is historical evidence only.
Use the [complete patch](../surface.patch) for the source.

[The original counts](cohorts.json) come from a read of the frozen shoe evidence.
[The fresh challenges](fresh.json) and [the separate transfers](transfer.json) contain the hard cases rerun here.
Only the two-player inputs appear in the lab.
The three hundred shoe reserve rows are separate from the twelve reserved changes in this experiment.
The [22 endpoint checks](bounds.json) are an additional challenge on the final file.
No output file here is a runtime dependency.
