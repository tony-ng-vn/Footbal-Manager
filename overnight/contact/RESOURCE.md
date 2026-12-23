# Resource receipt

The session started at 08:53:55 UTC on 22 December 2026 with a hard local stop at 10:33:55 UTC.
The 100 minute wall limit and 170 CPU second limit took priority over the longer general window.
All simulation, test, packaging and audit payloads used the assigned existing checkout, the same single shared slot, the low-priority agent-process wrapper and single-thread numeric settings.
The TTL was 40 seconds and the payload timeout was at most 36 seconds.
A slot refusal would end further attempted computation.
The read-only coordination check was separate from any gameplay or network experiment.
No run needed a browser, GPU, server, agent, new session, install or shared dependency write.

The [meter](meter.py) records user and system CPU of its own process and children, plus elapsed time after admission.
It charges the larger value plus 0.06 seconds per recorded call, including failed attempts.
It stops new admissions at 145 cumulative charged seconds to reserve at least nominal overhead within 170 seconds.
The [log](compute.jsonl) is the complete admitted command ledger.
These measurements exclude surrounding process launch, admission, static file inspection and editing.
The reserve covers these costs conservatively, without claiming an exact machine-wide CPU total.
The receipt below includes the final verification payload.

The last payload began at 10:12:55 UTC and completed successfully about 79 minutes after the start.
The [closing verifier](verification.txt) recorded 142 earlier payloads, 127.814884 CPU seconds and 142.022684 charged seconds.
The last [meter entry](verification.err) added 1.229613 CPU seconds and 1.430993 charged seconds.
The 143 admitted payloads therefore used 129.044497 measured CPU seconds and 143.453677 conservatively charged seconds.
The longest elapsed payload took 7.478129 seconds and the largest CPU measurement was 7.542433 seconds.
No new workload was started after this verification.
All checks passed, including the independent parent reader, 357 fixed file digests and 144 local document links.
The [final coordination lookup](coordination-final.txt) was read-only at 10:11:49 UTC and showed no new assignment or overlapping reservation.
The resource receipt and the terminal log are deliberately outside the fixed file digest list.
