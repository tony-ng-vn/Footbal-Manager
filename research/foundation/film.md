# Ground interaction diagnostic videos

Run from the worktree root after generating artifacts/foundation/duels.json and human.json.
The local renderer uses Python 3, Pillow, macOS Arial fonts and FFmpeg with libx264.
Run the jobs sequentially.

```sh
python3 research/foundation/film.py
python3 research/foundation/film.py --slow --overlay
```

The normal video is film-normal.mp4 under artifacts/foundation.
The quarter-speed video is film-slow-overlay.mp4 there.
Omit --overlay for the same slow frames without joint dots.
The orange dot marks the simulated supporting ankle.
Its height and the projected shadows reveal disagreements between the contact label and the displayed pose.
Shadows are simplified proximity cues.
They do not measure loading or pressure.

The upper camera tracks each pelvis in the ground plane at fixed heading, pitch and scale.
The lower camera stays fixed for each scenario, using a shared frame for the two simulated paths and a separate frame for the source take.
The diagrams project three-dimensional final joint positions using rigid coloured segments.
There is no additional gait smoothing, mesh deformation, simulated muscle or depth reconstruction.
The high sideline view isolates a player, so other players are omitted even during the autonomous sample.
This is a diagnostic reconstruction, not a recording of the gameplay renderer.
The prior motor uses the previous backward gait experiment.

The first two drills start at 0 and 5 seconds.
The kick starts at 10 seconds, including extra time before the simulation to show the measured approach.
The origin of the displayed clock is the start of each simulation.
CMU 11_01 is aligned by matching right toe speed peak to the trial impact.
Neither the original contact time nor the ball path was measured in the capture.
No human source frames are repeated outside the take.
The autonomous example starts around 15.8 seconds.
Times multiply by four in slow motion, with source samples retained at 30 Hz before playback slowdown.
