# Failures, counterexamples and unsupported cases

Use [events.csv](events.csv) for the full comparison and [exceptions.csv](exceptions.csv) to start with changed labels, excluded rows and numerical losses.
Rows are keyed by cohort and case.
Signed errors use the free ball at the detector's own time against the boot it names.
The exact old and predicted records, bracket, material, command and first competing entry are retained in the corresponding compressed file under [final](final).
All originally missed swings have their own [ledger](misses.csv).
The [feedback array](feedback.json) records what each test changed and which alternatives failed.
Earlier data were kept even when a later diagnostic superseded the interpretation.

## Saved situations

- On 9868800 Right fixed the original home-8 right marker fired at 0.743799354 s with 9.529 mm of air still visible.
  The separate [actor check](r9.json) found the shoe stayed about 5.940 mm clear at closest approach.
  The away-8 left boot first met the incoming ball at 0.793293292 s.
  The candidate gives 0.793293327 s.
  The reversed anatomical side has the same correction.
  Crediting home first would change the subsequent path.
- On 9868824 fixed the original markers stayed outside by about 1.88 and 2.48 mm on the two versions.
  The right-side home forefoot actually arrives at 0.845240096 s and the left-side version at 0.845307369 s.
  The candidate gives 0.845241980 and 0.845309251 s.
  This is a real missed first touch rather than a later repeat of a credited hit.
- In 108 original missed-swing records, the other actor arrived first in 98 and nobody arrived in six.
  The six genuine clear passes are the fixed versions of 9868815, 9868821 and 9868830 on both sides.
  The remaining four are the two corrected starts above with both sides.
  These counts do not relabel a later swing after the other actor has deflected the ball.
  The repeat contacts in 9868816 remain recorded but only first arrival is compared.
- In the saved cases all 218 true incoming hits involved the forefoot.
  This made the unconditioned heel, side and height tests essential.
  The largest retained historical residual was about 0.187 mm in 9868803 active.

## Cases that distinguish a real first touch

| Example | Direct observation | Interpretation |
| --- | --- | --- |
| 9881098 front grid | At the old crossing the shoe was 5.191 mm clear and the positive minimum was 0.740 mm. | The original sweep gave a false hit. |
| 9881191 staggered rear | At local keys 7 and 8 the gaps were +6.073 and +9.755 mm. Entry at 7.279338528 occurred on the left middle with 2.07106 m/s closing. | The ball passed in and out between clear samples. The old sweep missed it. |
| 9881130 rear | The first direct region was the heel. | The previous inside trace had a heel marker but the visible middle reached first. |
| 9881942 and 9881961 | The reserve rear and oblique releases reached the middle and heel respectively between two clear keys. | Both missed by the baseline. |
| 9881995 left stride from behind | The marker selected the right boot at 0.043235672 s. Actual left entry was 0.038261421 s and the candidate gave 0.038261436 s. | An untouched passive movement can give a wrong-foot error. |
| 9881532 right active | The proxy at 0.779001884 s preceded the real entry at 0.857612523 s by 78.611 ms. Measured closing was only 0.09735 m/s. | The commands were fixed before either arrival. Removing the recorded ball tail leaves the result unchanged. |

The grid keys start at their stated release offset, usually key 84, in a saved movement.
The 332 development rows include 15 interior hits, five of them missed by the spheres.
The reserve includes five interior hits with two old misses.
Neither count is an estimate of frequency in played matches.
The [new duel](final/fresh.json) set includes ten intentionally wide pairs.
Of their 20 rows, 18 were clear and two were stopped by a root conflict.
All 25 fully passive control arms were supported with 15 arrivals and ten clears.
Among 100 paired releases, both conditions were supported in 89 draws, one in five and neither in six.
These denominators matter for any later behavioral comparison.

## Wrong-foot pose transfer

The [original recordings](../feet/follow-through) stay untouched.
The [stance witnesses](../skinned/stance/REPLAY.md) and the separate saved stance module are only measurement references.
The candidate never sees a rendered vertex.
The following values use the same release and pose record in each row.
Only the reference's convention and the supplied supporting-joint signal vary.

| Reference and supplied orientation | Right swing, visible first key | Predicted key | Signed gap in mm | Left swing gap in mm |
| --- | ---: | ---: | ---: | ---: |
| Original with original signal | 111.045352 | 111.045412 | -0.001033 | -0.000989 |
| Stance with original signal | 112.141744 | 111.045412 | +29.410562 | +28.622521 |
| Stance with ordinary gait weights | 112.141744 | 112.144419 | -0.059068 | -0.058028 |
| Stance with ordinary endpoint rotations | 112.141744 | 112.141751 | -0.000160 | -0.000090 |

The requested right swing still meets the ball first with its left foot.
The requested left swing still meets it first with its right foot.
On the original right swing the old marker arrived at key 111.712294, with 11.024 mm penetration.
A sole-plane correction alone cannot supply a missing supporting-foot orientation.
The ordinary gait-weight experiment passes 2 mm but fails a closer 0.05 mm diagnostic and has two worse closing-speed estimates.
Supplying the ordinary endpoint rotations separately matches the existing stance interpolation.
That separate result does not replace the original encounter comparison.
The four cases are in [feet](final/feet.json), [stride](final/stride.json), [tracks](final/tracks.json) and [supplied](final/supplied.json).

## Limits after freezing

- The new primary set contains 28 earlier non-boot surfaces, seven limb-envelope stops, two root conflicts and one numerical exclusion.
  Fifteen of the 28 have a later candidate boot touch that would give a physically unsupported answer in a standalone boot-only implementation.
  These are six new duel cases and nine new movements.
  The reserve has three earlier body contacts including one later candidate boot.
  Development contains a limb-envelope stop and one earlier body contact.
  The body checks are offline exclusions, with no new law for what a shoulder, shin or pitch will do.
- On 9881544 Left active the two material derivative windows disagree by 2.0892 m/s near key 102.99701076.
  The [local probe](ik-limit.json) found a 31.620 micrometre material jump 3.06235 microseconds before the proposed event at zero yaw.
  The ankle target residual changed from about 0.0036 to 31.6228 micrometres.
  This matches the existing leg solver's squared-distance cutoff of 1e-9 square metres.
  The boot was still 0.0366 and 0.0300 mm outside on the two sides of that change.
  Smaller windows approach 9.78825 m/s but the predeclared test failed.
  The [speed record](limits.json) remains unresolved.
- On 9881572 Right in both conditions, free flight would bounce at key 75.050207.
  The true entry is at 75.042041 and the candidate enters at 75.042645.
  Both precede the bounce, but the chord ends after it.
  The candidate point is 0.051740 mm inside the reintegrated radius at its predicted time, with an actual visible gap of -0.052815 mm and 0.005037 ms of delay.
  An early assertion comparing that chord point directly to the reintegrated ball within 0.002 mm [failed](checks/report.txt).
  [A fresh reconstruction](kinematics.json) verified the 110 mm radius in each model, with maximum chord residual 4.58e-13 mm and reference surface residual 1.76e-7 mm or less.
  The distinct free-path residual and visible error remain in the score.
  No physical radius or score threshold changed.
- The 9881839 idle test has a small material-velocity loss, about 0.001951 to 0.001982 m/s.
  First identity, closing speed, gap, time and angles improved there.
  This is the only material-velocity regression in the 160 shared primary hits.
- With the same predicted contacts but a different displayed boot of 466 left and 460 right triangles, 32/35 middle-detail hits met 2 mm.
  The other three gaps were +3.453 mm in 9881812 walk, +2.463 mm in 9881851 side-right and +2.534 mm in 9881873 sprint.
  Compared with the old detector, three time errors and three gap errors worsened.
  Five normals, six exit angles, ten closing speeds and one material speed also worsened.
  The median normal error was 2.529 degrees.
  The [independent time partition](motion-recheck.json) confirmed the same three visible failures.
  Do not change physical contact geometry with the camera.

## Geometry and time alternatives that failed

- [The red check](checks/old-red.txt) exactly reproduced the old 44 events before any candidate.
  Only four met 2 mm.
  The 52-point proposal brought 37 of 83 inside, losing three of 86 real entries.
  Connecting the same points with 96 faces brought 40 inside and still lost all three.
  The failures are 9881002, 9881009 and 9881019.
- Complete faces at fitted ankle height restored all 86 entries, but four distinct errors above 2 mm remained.
  The worst exit error was 51.84 degrees.
  Using recorded sole clearance and the instantaneous lowest profile point retained all 86 within 2 mm.
  A generic 384-face reduction dropped to 59/86.
  Reduced connected shells passed the gap threshold but lost heel normals or the raised seam in 9881028.
- In the first saved comparison 9868505 straddled a motion key in the larger derivative window.
  Four arms were left unresolved in the early data.
  Before freezing, both windows were restricted to the same key interval for every case.
  This removed that particular artifact and kept the original failure records.
- A one-key sweep remained inaccurate at high speed.
  A half-key sweep retained 44 material-velocity regressions.
  Quarter steps retained one, plus five timing losses.
  Differentiating the same material point at entry removed the speed loss.
  Eight subdivisions removed the remaining timing losses on those controls.
- Dropping 416 triangles per foot while retaining all sole points saved 2,496 bytes across the pair.
  Two cross-field cases then failed 2 mm.
  The worst case, 9881260, reached 5.295 mm, 9.93 degrees of normal error and 23.06 degrees of exit error.
  Restoring the omitted components recovered all 47 cross-field hits and retained 33 clears.
  Full source connectivity was the smallest tested reliable choice for these cases.
  This is no proof that a better simplification is impossible.

## Other failed checks and corrections

The [first 19-row join](contact-first.csv) was a provisional diagnostic and included an incompatible otherLane action.
The other study's chosen arm declined, whereas the original wrong-foot control executed its swing.
These differ by about +10.504 and -11.024 mm at the marker.
Use [markers.json](markers.json) for the comparison matched by decision, launch and first marker.
All 43 first entries available in the separate [contact ledger](../contact/results/shoe.csv) matched within 1.349 microseconds and 0.00931 mm.
Only those first records were compared.
No later impulse or ground rule was taken from that work.

The initial reference and triangle tests failed before their implementations existed.
The first live metadata join failed because the active study carries extra paired diagnostics.
The corrected check compares the complete measurement to the frozen study and every live field to its own record.
A strict zero-sign comparison failed after JSON removed the sign of zero.
The corrected track check uses the recording's serialization.
The [first recording assertions](checks/test-recordings.txt) exposed the supporting-clock difference and a mistaken assumption that a heel marker implied heel material.
The tests now retain both facts and include the genuine rear heel case.
An early [compact receipt check](checks/receipt.txt) expected an explicit zero-clear count on the 44-row subset.
The counter omits absent categories.
Correcting the checker retained every row and result.
No failed output or unsupported case was upgraded through these changes.
