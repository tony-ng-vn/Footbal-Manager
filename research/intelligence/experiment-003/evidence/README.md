# What real football can test

Use tracking to test whether recent movement improves a forecast.
The same records cannot tell us what a player noticed, whether they changed their mind, or whether another kick would have worked.
Keep those comparisons in the paired simulator.

In a [small field check](field.md), two positions 200 ms apart reduced average 480 ms prediction error from 0.973 m to 0.182 m across seven matches.
Two positions just 40 ms apart did slightly better at 0.172 m.
The provider smoothed the tracks and the sample includes unspecified phases of play.
These results support testing movement cues, with no evidence here for a specific human memory length.

## Data checked on 2026-12-20

**First choice for an external test.**
The [Bassek et al. dataset](https://doi.org/10.6084/m9.figshare.28196177) contains seven German first and second division matches with player and ball tracking, events and match metadata.
Small range reads of the J03WMX position and event files succeeded, with 40 ms between the first ball frames.
The [paper](https://doi.org/10.1038/s41597-025-04505-y) warns of event timing errors, occlusion and identity swaps.
Check alignment before measuring any response to a pass.
The [authors](https://github.com/spoho-datascience/idsse-data#license) explicitly license the dataset under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), which permits commercial reuse with conditions.
For the field check we sampled and aggregated the coordinates supplied by Deutsche Fussball Liga (DFL) in [Bassek et al. (2025)](https://doi.org/10.1038/s41597-025-04505-y).
Retain the attribution, license link, change description and required notices when reusing material.
Check any separate rights in player identities before publication.

**Metrica Sports.**
The [sample](https://github.com/metrica-sports/sample-data/tree/e706dd506b360d69d9d123d5b8026e7294b13996) has two anonymized CSV games with synchronized tracking and events, plus one game with FIFA EPTS tracking and JSON events.
Both home CSV openings advanced by 40 ms per frame on a normalized 105 by 68 m pitch.
Use these to check coordinate conversion and pass timing.
The README requests public credit and I found no explicit grant for commercial redistribution.

**SkillCorner.**
The [README](https://github.com/SkillCorner/opendata/tree/4340d274572876239c154c90bc507a9b3250a656) says ten Australian A-League games, but I counted 20 unique IDs in the [manifest](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/data/matches.json) and 20 corresponding Git LFS tracking pointers.
I checked the start of one actual file, match 2017461.
Separate detections from extrapolations using `is_detected` in the 10 Hz player tracks.
Derived events and inferred positions can carry the provider's assumptions into the evaluation.
Credit SkillCorner and clarify data rights before product use because the [MIT text](https://github.com/SkillCorner/opendata/blob/4340d274572876239c154c90bc507a9b3250a656/LICENSE) names software and documentation.

**StatsBomb.**
[Open Data](https://github.com/hudl/open-data/tree/4b73468fc5b0f1950f9f66fada70ad3a4f9327cb) records discrete events and lineups.
Selected games include [360 snapshots](https://github.com/hudl/open-data/blob/4b73468fc5b0f1950f9f66fada70ad3a4f9327cb/doc/Open%20Data%20360%20Frames%20v1.0.0%20%281%29.pdf) linked to events, with a camera visibility polygon and no stable player identities in the snapshots.
They can describe visible passing options but cannot recover continuous off-ball movement or a player's field of view.
The [agreement](https://github.com/hudl/open-data/blob/4b73468fc5b0f1950f9f66fada70ad3a4f9327cb/LICENSE.pdf) asks for registration, restricts redistribution, bars commercial exploitation of data and derived analysis, and requires logo credit for published analysis.
Keep this source out of product training and distribution.

## What should change our interpretation?

- **Seeing.** [Jordet et al.](https://pubmed.ncbi.nlm.nih.gov/33123039/) observed 9,574 possessions at one Premier League club.
  Players scanned less under tight pressure and scanning correlated with pass completion.
  Test equal deadlines with and without earlier sightings before attributing any effect to attention.
- **Acting.** In [van der Kamp's penalty experiment](https://research.vu.nl/ws/files/2139919/190540.pdf#page=9), ten intermediate players switched target sides with about 50 percent success given roughly 400 ms before impact.
  That interval includes execution of a large redirection.
  Keep our small-pass delay assumptions provisional and report the time from cue to first motor change and contact separately.
  [Shinkai et al.](https://pubmed.ncbi.nlm.nih.gov/19276844/) measured about 9 ms of contact in maximal instep kicks, far below a tracking frame.
- **Space.** [Spearman et al.](https://static.hudl.com/craft/downloads/SSAC17-Physics-Based-Modeling-of-Pass-Probabilities-in-Soccer.pdf) distinguish reaching the ball from controlling it.
  [SoccerMap](https://arxiv.org/abs/2010.10202) estimates success across potential destinations with labels only at chosen targets.
  For 22 players, compare the same arrival estimate for each local runner and score first touch, sustained control and later progress separately.
- **Competition.** [Google Research Football](https://arxiv.org/abs/1907.11180) provides drills and optional progress rewards.
  [DeepMind's 2v2 study](https://arxiv.org/abs/2105.12196) combined motion imitation, drills and population training.
  [Lanctot et al.](https://arxiv.org/abs/1711.00832) show how agents can overfit their training partners.
  Evaluate against unseen opponents and older policies, and check for extra loose balls, implausible near misses and wins confined to one pairing.

## Transfer test

Hold out new whole matches before fitting anything.
Estimate velocity from past positions only, since centered smoothing leaks future movement.
Test a short history against holding position and constant velocity using distance error and uncertainty coverage by match.
Pretrain only a predictor if it transfers.
Behavioral cloning could imitate observed choices on comparable starts, but the unchosen outcomes and private cues are missing.
Compare any such initialization with training from scratch at equal simulation cost before reinforcement learning refinement.
No match files or externally trained weights are bundled here.
