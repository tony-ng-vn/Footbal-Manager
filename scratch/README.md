# Blood movement trial

This isolated folder compares a single player with two previously recorded runs.
The player, camera and lighting are shared.
The production and grounded samples are copied from the existing foundation mesh export.
The three command sequences repeat the destination and timing rules used by that study.
Ball-relative targets change as the individual simulations diverge.
The original actors are not executing live.
The 120 Hz prototype runs in the browser before fixed-rate rendering at 30 Hz.

Blood 0.0.19 implements steering, angular rate, load and step timing, world foot targets, swing triggering, rolling ball integration and impulses from the two posed boot centres.
TypeScript feeds commands, samples the existing action set and CMU 11_01, blends the pose and solves the two legs.
During the right-foot strike a captured pose temporarily overrides the walking IK and uses a fixed lateral alignment.
The ground anchor and the final foot can disagree.
Three.js renders the character.
The ball model uses discrete spheres and planar rolling with no spin, vertical flight, opposition or ankle compliance.
Multiple contact samples can describe one sustained touch.
The carry is approximate.
The kick reference is now a direct input, so it cannot also be independent validation.
The trial is not a language speed comparison or an 11v11 controller.

Run npm ci in this directory using Node 26.
The existing public/stride.wasm is sufficient for playback generation.
To rebuild use BLOOD=/absolute/path/to/blood bash build.sh with wasm-ld on PATH.
The tested Mac used Rust 1.85.0's bundled linker and Blood's development profile with optimization level 3.
Run node check.mjs to check repeatability and finite poses.
Run bash film.sh with ffmpeg and GAME_CHROMIUM pointing at Chrome to regenerate comparison.mp4 and comparison-slow.mp4.
The earlier motor snapshots first.txt and second.txt preserve the failed reception variants.
