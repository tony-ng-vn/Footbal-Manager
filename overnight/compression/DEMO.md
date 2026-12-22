# Demonstration for the next geometry check

Use [demo.mjs](demo.mjs) from the game root.
It imports the public stepBall and physical constants from that root.
It has no geometry substitution, saved match, instrumentation or private solver dependency.
The companion [minimal-throw.mjs](minimal-throw.mjs) intentionally lets the original guard report an error.
These are lab steps, with fixed boot paths and the real contact, recoil, frame and turf code.

## The ball moving across two closing boots

Place the ball on the ground at the origin, spinning at zero and travelling along +y at 10 m/s.
Place two passive boots at x = -0.21 and +0.21 m with velocities +10 and -10 m/s.
Use the game's contact distance when setting up this demonstration.
Stop at the first real contact group and then repeat the same input for a complete 1/120 s step.
Show the two touches together at fraction zero.
The immediate y velocity is the relevant comparison.
Subsequent turf work changes the result.

| Observable in m/s | Reviewed | Solver only | Caller only | Both |
| --- | ---: | ---: | ---: | ---: |
| Transverse y at impact | -2.062615 | +0.791897 | -2.062615 | +0.791897 |
| Transverse y after turf | -2.017202 | +0.746870 | -2.017202 | +0.746870 |
| Single striker x after turf | +4.176676 | +4.176676 | +4.176676 | +4.176676 |
| Same strike with a +6 m/s receding boot | +3.307079 | +4.176676 | +3.307079 | +4.176676 |
| Same strike with a still opposing boot | +1.764084 | +2.017380 | +1.764084 | +2.017380 |

The two y impulses on the ball should each be -1.979742 N s.
The boots each receive +1.979742 N s in y.
Normal impulses and torques cancel.
See [the derivation](PHYSICS.md) and [observed output](caller/demo-both.json).

## Timing and an independent failure

A planted boot closing at 0.1 m/s starts a 3 m/s strike.
A blocking boot waits 1 mm away.
With 0.9 ms remaining, the combined experiment records A strike, B touch, then the end of the interval.
With 6 ms remaining, the same two events are followed by A touch at a later fraction.
The measured fractions are 0.280000000, 0.308526106 and 0.510605995.
The striker does not get a second powered swing.
The solver alone records a second A touch at the instant of B's block in both cases.
The old caller effectively uses a previous contact as proof of continued support even after the boot separates.

As a mandatory failure control, start the bottom of the ball 5 mm above the turf, travelling at -6 m/s in x, zero spin.
A's centre is at x = -0.21 m and B's at x = +0.24 m.
The closing boot velocities are +4 and -4 m/s, both passive.
The reference and solver finish at four groups with five raw loads.
They count a reaction on A at the fourth group while it is 1.730966 mm clear and separating at 2.218735 m/s.
Both versions with changed admission instead resolve 24 single impacts, then throw before A can receive a real 25th.
Read [incidents-both.json](caller/incidents-both.json) under two.groups and two.nextHit.
The final attempted contact contains the pre-impact state and sweep prediction only.
No output was manufactured after the guard.
A separate third-boot trajectory in the same archive reaches a fresh C hit with 1.659277 ms remaining.
The guard also prevents that genuine contact.

## Compatibility with a finite boot surface

Retain this low side contact as the ground reference.
For a finite cylinder, position.z is bottom clearance and centre height is position.z + RADIUS.
Use the same distance to the actual surface and the same instantaneous surface normal for sweeping, supports and recoil.
Only a side contact at the appropriate height has the flat horizontal normals used in the analytic example.
A rim or top contact can have a vertical component and a different moment arm.
A history flag or ankle compliance cannot bridge a positive surface gap.
When there is real re-entry, keep the remaining-time search and the touch timestamp, including re-entry by the original striker.
Check physically loaded frame contacts and a third arrival, and count every impulse separately from the referee's episode bookkeeping.

Do not stack this caller patch with a geometry patch that edits the same function.
The collision test and support shape must agree in one implementation.
The [separate geometry study](../ball/support/HANDOFF.md) reports a 38.947 mm falling squeeze.
That case belongs to the joint follow-up and has not been tested here.
Recover the side, rim, top, falling, frame and 24-group controls before any integration decision.
For the four-way reproduction commands see [REPRODUCE.md](REPRODUCE.md).
