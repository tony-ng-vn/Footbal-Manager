# Post drafts

Ready-to-edit captions for the showcase videos.
Every number here is in the experiment's `results.json` and was re-run by a second party (see [SHOWCASE.md](../SHOWCASE.md)).
Each caption keeps its caveat: a post that drops it claims more than was found.

Videos are in `artifacts/rl-showcase/<experiment>/` in the main checkout (git-ignored).
Use `reel-9x16.mp4` for phone feeds, `reel-16x9.mp4` for wide players, `ladder-*.mp4` for the climb alone and `card-4x5.png` as a still.

## Launch post

> We ran reinforcement-learning experiments on a deterministic football engine: off-ball movement, gaze, release timing, pressing, finishing against a keeper and a self-play league.
> Every one registered its prediction before training, was scored on matches it never saw and was re-run by a second party.
> Some found nothing. One found that 3v3 has no goalkeeper. Here is all of it, with the numbers.

Attach: the combined reel `_grand/grand-9x16.mp4`.

## 08 · Self-play league

> 64 generations of self-play. A ladder from 1000 to 1512 Elo. 223 wins, 32 draws and 1 defeat against the hand-written team.
> What did it learn? There's no goalkeeper in 3v3, so it shoots on sight: 10 shots and half a pass a game.
> One hand-set number, "shoot from further out", gets nine tenths of the way there. The league found the loophole first.

Attach: `08-selfplay-league/ladder-9x16.mp4`, then `reel-9x16.mp4`.

## 07 · Finishing against a goalkeeper

> Same chance, same legal leg. The hand-written striker scores 5 in 100. The learned one scores 15.
> It learned to arrive still running and hit the ball 1 m/s harder: +10.2 goals per 100 chances (95% interval +9.0 to +11.4) over 4,000 chances it never trained on.
> Caveat: this engine's keeper saves with his feet only, and the leg-speed limit is a research rule.

Attach: `07-finishing-vs-keeper/clips/same-chance-ordinary-vs-legal-9x16.mp4`, then `ladder-9x16.mp4`.

## 05 · Off-ball positions

> Three players taught themselves where to stand without the ball. They moved about a metre up the pitch and conceded 30% fewer goals.
> +0.22 goals a game against five opponents they never trained on, and ahead of the best hand-tuned setting too.
> Caveat: 3v3, no goalkeeper and no fatigue, so nothing punishes the higher line yet.

Attach: `05-offball-mappo/reel-9x16.mp4`.

## 06 · Learning where to look

> We let players learn where to look. They learned to look away, and won: +0.15 goals a game.
> They hold one look over the shoulder, see fewer teammates, pass less and shoot more. It is not better vision.
> Where vision does pay is the full pitch: a hand-set scanning rule adds 7 passes received cleanly and 13 passes in all per fifteen minutes.

Attach: `06-learned-gaze/clips/look-away-and-shoot-9x16.mp4`, then `clips/full-pitch-scan-rule-9x16.mp4`.

## 04 · Chase or drop off after losing the ball

> After losing the ball, should the nearest player chase or drop off? 6,060 games and 800 test openings later: 3,150 balls won back against 3,151. A tie.
> The twist: changing a player's mind for one 50-millisecond decision flips as many outcomes as the whole choice. In a contact simulation the "room to improve" was noise.

Attach: `04-press-or-cover/reel-9x16.mp4`.

## 03 · Pass now or wait

> Can an AI learn the perfect moment to release a pass? 14,108 games say no.
> A player who could see the future would gain 0.74 goals a game. A player who can't gains nothing: the edge was luck, not timing. The best learned policy costs about 0.05 goals a game.

Attach: `03-release-timing-ppo/reel-9x16.mp4`.

## Every learned team on one ladder

> Twelve 3v3 teams, learned and hand-written, on one ladder: 704 games each, on openings none of them trained on.
> At the top, a self-play league champion at 1545 Elo. In fifth place, at 1411: the hand-written player with one number changed, "shoot from further out".
> On a pitch with no goalkeeper, that one number beats almost everything we trained.

Attach: `_shared/ladder-9x16.mp4`.

## 01 · Evolving the coach's game plan

> We let evolution tune five numbers in a coach's game plan. It turned a passing side that almost never shoots into a pressing side.
> Shot difference +4.8 per fifteen minutes. Against the pressing side, shots went from 5–71 to 33–23 and goals from 0–4 to 6–1.
> Caveat: most of the gain is against a low block that never presses.

Attach: `01-coach-plan-es/reel-9x16.mp4`.

## 02 · Pass choice

> We trained a policy to pick better passes. It won by +0.54 goals a game, so we checked it against a hand-set team that just shoots more and passes less.
> That team does just as well. Third experiment in a row to find the same thing: with no goalkeeper in 3v3, the best pass is a shot.

Attach: `02-pass-choice-value/reel-9x16.mp4`.

## 09 · Teaching the hand-written striker to hit its aim

> Our learned striker scored three times as often as the hand-written one. Why? The hand-written one aimed well, but its swing dragged the ball 1.1 m back towards the keeper.
> One rule, nothing trained: allow for your own swing. +3.3 goals per 100 chances. Without the research leg limit, it ties the AI.

Attach: `09-shot-placement/clips/same-chance-hand-written-vs-placed-9x16.mp4`.

## 10 · Look around, keep the ball in view

> The game's players kept the ball dead centre in their eyes, so they lost track of teammates. We changed one rule: keep the ball at the edge of your view and glance at whoever you saw longest ago.
> 7.7 more passes received cleanly per team every fifteen minutes, and 1.5 more shots. Goals: too rare to tell yet.

Attach: `10-scan-rule/clips/same-kickoff-ball-at-the-edge-9x16.mp4`.
