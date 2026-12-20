# Does the 2v1 gaze choice transfer to a playing team?

## Decision before testing

Use the real 3v3 player and simulator on d79c6bc.
Change only the heading of the sensor.
Keep the motor, release rules, pitch, independent ball, physical contact, sensor aperture, occlusion, memory and all other actions unchanged.
Treat the original receiver results and any data inspected during development as prior evidence.
Do not train, select a new checkpoint, change the original receiver experiment or reward looking.

Compare three arms in each colour, leaving the opponent on its usual body-directed vision.

1. The ordinary player sees along the torso.
2. A tracker can look at its current estimate of the ball.
3. The frozen [2v1 model](../anticipation/results/model.json) at seed 127 can choose either shoulder or ball tracking.

Offer the two optional controllers to players whose own current action is support or receive.
This is a role boundary, without a pass event or intended recipient.
At all other times request a return toward the torso.
The learned player acts at its original five decisions per second while eligible.
Use one private decision history per player and start a fresh history on re-entry.
A held shoulder request follows the body and a held ball request follows the player's estimate.
Apply the same physical gaze limit in both arms.
In every case the request affects only later observations.

Map the original inputs to the teammate estimated closest to the remembered ball and the opponent estimated closest to the observer.
Use only the observer's belief, including the estimated velocities and track ages.
The match sensor has exact positions on a fresh sighting.
Use the original uncertainty formula with zero measurement grain.
Missing tracks stay unknown.
This projection discards other players for the gaze model only.
The ordinary match decision still uses the entire perceived team.
The 2v1 movement and ideal opening geometry are absent.

## Comparison and budget

Use 56300000-56300007 for a development run, including a timing check, default parity and tracing a decision.
Use 256 independent one-minute openings starting at 56310000 against ordinary opposition.
Repeat on a separate 256 starting at 56320000 against opponents with support range 9 m and cover depth 0.62.
Keep the candidate side on the ordinary support profile.
Run both team assignments on every seed.
Reuse a single ordinary-versus-ordinary recording when both sides have identical settings.
The two assignments share the same opening and count once for uncertainty.
Use a single low-priority CPU worker with no GPU.
Allow up to 3000 match minutes for development and evaluation, excluding a separate reproducibility check.
Do not reuse the final seeds to improve this model.

The primary metric is the candidate side's open-play direct receptions per 60-second match.
Use the repository [event scorer](../../small-match/evaluation/events.ts).
A teammate must gain control within two seconds with a first touch at least two metres from the strike, without intervening deflection by another player.
Keep zero-attempt games.
Report attempts, turnovers, shots, goals, time away from the ball and measured gaze turns separately.
For each seed, average the two side-specific differences, then compute the mean and a normal 95% interval over seeds.
Count opening wins, ties and losses.
These are paired team results.
Later passes cannot be treated as identical opportunities when movement changes.

Run the [match audit](../../small-match/evaluation/audit.ts) on every game.
Report warnings.
Stop and investigate an error before interpreting a run.
Require a positive lower bound for the learned player against both the ordinary and ball-tracking controls in both panels to recommend a larger trial.
Check turnovers and ball loss for undesirable changes.
Leave the game default unchanged in any case.
A pass here would justify further testing, without authorizing deployment.
