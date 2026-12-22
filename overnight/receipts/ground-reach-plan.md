# Interaction check 1. Does the prediction still agree when the surface changes?

Keep all experiments in a disposable archive of fa0d8af.
Use only frozen turf/validation/turf.patch and reach/interpolation/reach.patch.
The original 120 Hz match already used the revised interval for a ball completely on the ground.
The turf change also alters the remainder after landing.
The pass prediction is calibrated from a stationary square kick on dry ground.
It should reproduce the exact saved dry grid in either case.
For identical initial states, the resulting time and stop estimate should not depend on which lab calls the integrator.
An intentional change to plans or the settling path can change future play.

1. Compare the reference, turf alone, forecast alone, and both patches for opening seeds 83167 and 2201 through 15 seconds.
   Check the stock hashes and repeat the combined case byte for byte for the three saved hashes.
   Require 22 actors and 300 ticks, finite outputs, normal restarts, at least one real strike, no unexpected performance hang and no interference with the original checkout.
2. Require both forecast arms to reproduce the archived 34,560 marks across direct impacts and swept releases, including exact and near stops.
   This is a regression check on a previously opened set.
   It is not independent validation.
3. Run the shared receipt selector over all six historical openings for each arm.
   Record failures, coverage, defender proximity and who acted next.
   Never attribute a different choice in a diverged match to a specific technique.
4. Run the serial project suite and TypeScript on the combined version.
   Preserve unresolved failures and any ordered event or outcome changes.
   An accepted mechanism goes into a labelled candidate only.
   Full-match trials and corrected versioned playback are separate gates.
5. Use Node 24 at low priority in one slot.
   Budget 60 CPU seconds.
   Do not install, ship or post.
