# Ready for independent checks

The controller and tests were frozen on 2026-12-22 at 10:44:13 UTC, before opening the four reserved seeds.
Use [decision.patch](decision.patch) by itself on fa0d8af952a83b95c6d4e3617247448be6d6aa90.
Its SHA-256 is ac517a55298f2e349cb491c49bf0329b46951c9bda506cb8288c413906913c87.
Both forward and reverse dry runs passed.
The two paths are src/eleven/decisions.ts and tests/eleven-shape.test.ts.
The candidate changes how an attacking support slot checks the one-metre margin.
It leaves the original coordinate arithmetic and legal offside untouched.
A simple bound decides most slots.
An exact sign calculation covers ambiguous translations and tactical adjustments.
In the six public openings through 12 seconds none of the 11453 original live supports needed that fallback.
A seven-line version matched the public openings but failed the fractional plan regression and the numerical controls.
Earlier numbered patches are rejected experiments or intermediate versions.
Do not stack them.
The full source patch includes the same controller and regression along with the local study.
All source hashes used for evaluation are in [freeze.sha256](freeze.sha256).
The numbers here are development results only.
