# Flight stopped before admission

The first machine clock check after reading the assignment was 13:48:55 UTC on December 22, past the hard 13:43 UTC cutoff.
No job was admitted, no slot is held and zero experimental CPU seconds were used.
There are no new trials, feedback rounds or checkout edits.
The feedback array and patch are intentionally empty.
Do not integrate anything.

The existing [dry audit](../reach/audit-before.json) recorded an 11 m/s swing, a 15.48635 m/s launch and a stop at 37.68626 m after 7.80833 s.
That particular delivery falls roughly a metre short of the supplied 38.7 m endpoint even without its 2.36 s clock.
It reached 30 m in 4.01667 s against a 3.80240 s forecast.
These are earlier measurements only.
Review them with the following command from this folder.

    cat ../reach/audit-before.json

The [entry records](../receipts/entry-sanity.json) contain endpoint annotations.
Some other records were visible during inspection and no independent test was performed.
No claim about minimum change, pass cap, loft, spin, incident velocity, surface sensitivity or controllable height is supported by this comparison.
If separately authorized, reproduce the dry audit at 120 Hz and freeze a distance, time and height rule before testing other unseen deliveries.

The worktree is $EXPERIMENT_CHECKOUT at fa0d8af952a83b95c6d4e3617247448be6d6aa90.
The read-only remote coordination head matched 38e33b92d94c68ce96c3c90715a6892daf056bcf.
No order specifically addressed flight.
