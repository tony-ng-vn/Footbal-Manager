# An action label is not a velocity

The initial check at validate-initial.txt line 67 predicted equal event hashes for a missed ball sighting and a brake request.
That assertion failed before the other-end comparison was opened.
The two hashes were f1784c7d8f0e4f26ac39b62108fcb40068dc50d02c4fa117eb9fd108e57cf16f and 60ea78ecddc3749100dc908c16a0f7c5c7e8ccfe642ab27fa1ae8b8504dbe1c0.
The missed sighting requests hold while the braking test keeps the action chase.
Keep and compare all fields, including the original action labels.
The corrected test requires the label to differ, the original hashes to match their own reruns, all event fields other than action to agree exactly, and the incident, outgoing vectors, sweep, time and goal to agree.
The earlier comparison, measurement code, source and tolerance remain unchanged.

The free-path loop originally stopped after the first whole step reaching two seconds.
This could consume up to one extra step on an ancillary path with no exit.
Limit those paths to the last complete sample at or before two seconds.
Keep the previous observer digest in checked.sha256 and the original source in trace-initial.txt.
Check all goal and rest endpoints for exact identity and retain the previously extrapolated horizon times.
No live match interval or real crossing is shortened.
