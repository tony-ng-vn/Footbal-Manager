# Portable Player Lab protocol

Start 05:55:02 UTC, stop by 06:50:02 UTC on 2026-12-22.
Use the isolated checkout at fa0d8af and the exact reviewed 11-file patch.
Do not touch the game or change the reference players, inputs, observations, actions, ball or clock.
The single experimental change is how the development route loads its code and motion data.
Test interface fixes separately.
Compare the source route and portable artifact using the same replay observations, requests, ordered events, ball coordinates and time samples, including reverse seeks.
Inspect the 2201 Away 6 reception and pass, Away 9 loss and 83167 Away 8 missed swing.
Keep 2202 as a historical counterexample after freezing and reversed ends for a different situation.
Use no new acceptance seeds.
Reject any event or sampled pose mismatch, missing skinned assets, network dependency, or false claim of control.
A changed saved row must be detected.
Prove the portable source patch against the base independently of the existing working files.
Keep a first measured trial and at least three challenges, failures included.
Run only scoped checks in series inside agent-process plus slot.py and cap total CPU at 100 seconds with reserve for overhead.
Use one hardware-only private Chrome for smoke and optional capture and at most one necessary short follow-up.
Stop on pressure, denial, unsupported hardware or deadline.
Cap each active attempt at 60 s.
Accept a video only from hardware H.264 with 20 or 24 fps, 6-15 s, real normal and slow playback, legible clock, player and evidence.
Otherwise leave the stills and the practical reproduction path.
This is development baseline presentation only.
