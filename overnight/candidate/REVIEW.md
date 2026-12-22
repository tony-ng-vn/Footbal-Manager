# What the evidence shows

## The actual picture

I inspected the five saved Chrome views and nine decoded movie frames individually.
The automated checks below cover more frames than this direct visual inspection.
The page was opened locally with networking disabled, in a new isolated Chrome context on Apple Metal.

### The ball reaches Luis

![Luis beside Blue 10 at his first touch](browser1-watch.jpg)

The [Watch view](browser1-watch.jpg) keeps one shirt label over Luis and the last recorded event low on the left.
The ball is distinct against the white arc with Blue 10 just behind Luis.
The [same moment in Inspect](browser1-inspect.jpg) shows Luis receiving a ball in sight and the actual opponent 1.30 m away outside current sight.
The time on the picture is 6.0508 s and the private sample is 6.05 s.

### A requested swing

![Dani requests a pass and the ball is still clear of his boot](browser1-request.jpg)

At 10.50 s Dani requests a 5.37 m/s swing.
The ball and nearest boot remain visibly separated.
A raw player ID such as home-6 can appear in the game's own request reason.
No contact occurred on ticks 203 through 210.
The next request is a chase.
The later strike belongs to a different interval.

### A lost contest

![Ciro reaches for a ball he last saw 0.45 s ago](browser1-loss.jpg)

At the [exact challenge](browser1-loss.jpg), Blue 10 has reached the ball and Red 9 is still chasing.
Ciro's last optical sample is 0.45 s old.
The ring in the private view points to the earlier observation and the next real contact is listed separately.
The players can overlap in a crowded shot.
Switch to High or compare the two readings on the same clock.

The [narrow view](browser1-narrow.jpg) keeps the main picture and transport on screen, with controls wrapping below it.
At 390 by 844 the lower part of the inspector needs vertical scrolling.
The narrow layout and very broad camera shots make small movements harder to judge.

### Stills from the encoded film

These are decoded H.264 pictures, separate from the browser screenshots.
Each number below is the zero-based film frame.

| Frame | What to inspect |
| --- | --- |
| [0](decoded/check-0.jpg) | The opening off-ball run in Watch. |
| [33](decoded/check-33.jpg) | The delivery from Red 11. |
| [60](decoded/check-60.jpg) | The first frame after Red 6 receives. |
| [100](decoded/check-100.jpg) | The pass leaving Red 6. |
| [109](decoded/check-109.jpg) | Red 9 receives from the same pass in Inspect. |
| [152](decoded/check-152.jpg) | The first normal frame after both Blue 10 impulses. |
| [156](decoded/check-156.jpg) | Recorded control is distinct from those impulses. |
| [196](decoded/check-196.jpg) | The same two impulses share a close frame even at quarter speed. |
| [230](decoded/check-230.jpg) | The ball remains in the scene when the player's memory expires. |

The active control, focal shirt and match clock can be read on the sampled desktop pictures.
The field view crops some peripheral bodies.
Players can cross the same line of sight, and framing all the way back to an incoming delivery can make a subject small.
I have not established that a person would find the gait or contacts lifelike.

## Code review

I traced the following boundaries in the frozen code.
This is a self-review, separate from the lead's independent match receipts.

- [Recording](scripts/record.ts) consumes the official match generator and records the ordered 22-player beliefs and intents once per decision.
  It copies private readings, keeps only the short prefix in memory and never provides a new decision callback.
  The roster ID and tick must match each sample.
  The generator's raw stream and its observed stream are hashed independently.
- [Cues](scripts/cues.ts) uses the exact selected impulse ordinal and decision tick at a hit.
  Free scrubbing uses the clock's last full decision.
  Stale belief positions have already been extrapolated, so the displayed ball direction comes from the same player's earlier fresh observation.
  A referee's public announcement has its own label and no optical point.
  Zero is a valid direction.
  Missing gaze or a missing ball suppresses the relevant marker.
- [Player selection](scripts/app.ts) keeps the real event time when switching to the challenger.
  The right panel presents actual separation, nearest opponent and next event below the private information.
  The named rival belongs to the reception, while the nearest opponent can change later.
  Next event retains the current perspective, including if the next actor is someone else.
  Direction on the dial is relative to the player's body at the decision.
  Time labels round to four decimals, while event selection uses unrounded times.
- [Camera](scripts/lens.ts) fits the ball, named player, chosen rival and selected observer.
  Its smoothing uses recorded positions around the current frame.
  The viewer can use later frames for smoothing and interpolation without sending them back to the player.
  [Presentation](scripts/view.ts) sends the ordinary frames, actual contacts and turn packets to the existing match rig.
  Requests never trigger an added kick.
  The current engine has one effective marker, explicit swing and inferred striking side.
  These are limits on what the picture proves.
- [Comparison](scripts/compare.mjs) keeps full event objects and distinguishes the first changed value from the first changed identity.
  [Original](scripts/original.mjs) selects the four original runtime files only in Node and refuses a wrong base or an extra tracked runtime change.
  The independent clean-source receipts check this comparison without that hook.
- [Packaging](scripts/pack.mjs) uses one compiled module, embedded CSS and existing motion bytes.
  It checks the current recording against the fixed episode evidence and includes just two historical comparison events.
  [Verification](scripts/verify.mjs) imports that local module only in a trusted Node process.
  [Capture](scripts/browser.mjs) checks the scene and saves the event stream through the actual controls.
  The independent film and geometry checks can fail separately from a package check.

## Other limits

No measured result here warrants changing the game controller.
A tackle, a strike requested as a pass, a completed pass and a recorded change of control are different claims.
An uninvolved player can have a slightly different late pose when a clip includes one extra endpoint.
The same-length comparison and the mismatch are both retained in [the rig audit](geometry-matched.json).
The three solver corrections interact, so these clips cannot isolate the effect of just one.
