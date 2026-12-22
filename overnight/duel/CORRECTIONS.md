# What failed and what changed

The first reader drew one chord between saved ball endpoints.
All six pressure impulses failed the position check.
The largest error was 22.813 mm at the receiver's right toe.
The [raw comparison](evidence/linear.txt) and [fractional readback](evidence/splits.txt) show why the original encounter reader is required.

The first head spacing probe accidentally reused joint matrices after subsequent poses.
[The corrected probe](evidence/visibility-fixed.txt) stores those positions before posing the next player.
A rear angle obscured most of the ball at the second stride contact.
The first perspective fit also [cropped skinned envelopes](evidence/framing.txt).
A reserve for the limbs corrected the fit while reducing apparent player size.
The [frozen angles](evidence/final-sight.txt) and [final viewport test](evidence/intermediate.txt) use the corrected checks.

## Two bounded captures

Only the second capture is the delivered film.
The original [capture receipt](evidence/browser1.json), [failure frame](evidence/before/frame-153.jpg), [page](evidence/before/Opening.jpg), [inspector](evidence/before/Readings.jpg), [decode result](evidence/before/movie-check.json) and [version hashes](evidence/before/versions.sha256) preserve the first result.
Both captures contain the exact same compressed recording payload.

The first slow frame planned for the interception still showed the preceding swing caption.
The initial [arithmetic reproduction](evidence/split-display.txt) identified an operation-order difference of one floating point step between planned frames and elapsed milliseconds.
This alone did not measure how the browser parsed the initial decimal.
The shared arithmetic fixed the Node test.
The second [hardware receipt](evidence/browser2.json) also measured the range control rounding the playback time to 0.691476104194686.
At this boundary the ordinary measured event button selected the exact 0.6914761041946862 s time for both views before capture continued on the same recording.
The frame check rejects drift beyond four units of machine epsilon.
No pose, ball state or event was rewritten.
[Decoded frame 153](evidence/film/check-153.jpg) now shows the left toe and 13.57 m/s outgoing speed.
The other two fractional impulses fall between movie frames and have their own direct seeks in the HTML.

The original desktop layout placed options below the fold.
The revised [opening](stills/Opening.jpg) shows the entire caption and inspector button inside 750 pixels.
The launch flag remains true after a swing.
Testing for its disappearance omitted recovery numbers for all 11 launched kicks.
The revised [inspector](stills/Readings.jpg) reports toe braking separately and identifies the first zero blend sample after the final positive Kick weight.
A test initially counted the explanatory definition as a fourth button.
The [failing count](evidence/caption-green.txt) is retained with its original filename.
Restricting the count to buttons [passed](evidence/caption-check-2.txt).
The [final rebuild](evidence/reproduce.txt) checks the delivered page.

## Scope of equality

The saved ball states are identical until the sample bracketing red's first touch.
Only one trial has an extra split point in that interval.
Straight interpolation of the other recording differs at the split by 0.000837 mm for pressure and 0.058275 mm for delayed sight.
These are representation differences inside that one recorded step.
The viewer leaves each path alone.
The [independent readback](evidence/measurements.json) gives the positions, sample numbers and errors.
An immediate boot impulse also differs from a subsequent ground response.
See the [release comparison](evidence/releases.json) and the [source note](../receipts/pinch-floor-plan.md).
