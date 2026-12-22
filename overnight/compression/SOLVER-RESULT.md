# The isolated correction passes its physics checks and fails one integration control

The frozen two-file patch is compression-only.patch.
Keep it separate from the alternative caller trials.
Use solver-freeze.sha256 for the exact source and pre-validation inputs.
The first seven entries in feedback.json explain the unsuccessful solver alternatives.

The fresh 9866800-9866899 stress run in frozen-stress.json passed 900/900.
All 900 mirrored and reordered partners agreed exactly.
All 100 direct single cases agreed with both impact and the independent single-contact formula within 5.69e-15.
The 600 tilted support controls in frozen-angles.json agreed within 1.04e-11 m/s.
The 1,998 loaded constraints included 99 rigid frame loads, 871 sliding contacts, 1,127 sticking contacts and eight contacts that loaded only on rebound.
There were 302 remaining constraints below the diagnostic impulse threshold.
All results were finite.
The maximum kinetic work discrepancy was 1.28e-13 J, the torque discrepancy was 1.20e-15 kg m^2/s and the normal closure residual was 1.45e-10 m/s.
No joint gained energy despite 291 ball kinetic energy rises, the largest 122.07 J.
All 61 positive net endpoint tangent work values are retained.
Coupling changes the slip direction.
The projected final slip and aggregate work constraints still passed.
The 9866900 and 9866901 12 s prefixes flipped ends and swapped two outfield ability profiles.
The second swapped teams too.
Both builds matched uninstrumented execution exactly and matched one another.
There were 10 and 8 raw contacts, peaks 2 and 2, and 1,440 finite substeps per opening per build.
No joint solve occurred in either prefix.
Combined with the development pair these are negative controls.

The exact step 1176 failure is in negative-1176.json.
The new solution carries an extra reaction across 0.658495 mm because the caller supplies old proximity as current contact.
The remaining gap stays positive over 1,024 subdivisions.
A separate caller trial is needed before promotion.
