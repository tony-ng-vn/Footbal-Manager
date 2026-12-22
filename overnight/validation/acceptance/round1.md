# Ground and landing controls

Use the three surfaces in the frozen model.
Test ordinary rolling speeds 0.25, 2, 9 and 19 m/s at 120 and 480 Hz, in forward and oblique reversed directions.
For a thin shell the force of quadratic drag is shared by translation and rotation, so integrate ds/dt = -a - b s^2 with b equal to drag per mass divided by one plus the inertia ratio.
Use the closed-form stop distance and time independently of either integrator.
Retain all range residuals, first stopped sample and terminal energy.
A finer grid should improve the maximum error outside numerical noise.
A stopped sample can lag continuous rest by one step.
Test an exact stationary ball, finite rest after backspin, sidespin and overspin, intervals including zero and an almost stopped ball.
Test a gravity-only fall with known impact time and analytically calculated contact impulse followed by the original match ground call.
Include nonsettling flight, actual rebound and zero-duration probes on the same states.
Evaluate one version at a time and compare against the criteria in protocol.md.
Do not change the candidate or use a held start.
