# RL showcase media

Turns experiment outputs into videos and stills: tactical clips, a ladder climb (Elo, or another stated measure), a result card, a 3D shot from the game's own stage, and a reel that joins them.
Research only. Nothing here is imported by `src/`, and no simulation behaviour changes.

Every frame is drawn from an explicit time and piped to ffmpeg, so the same inputs give the same pictures at any machine speed.
Needs Node 22.18 or later, a local Chrome (`GAME_CHROMIUM` overrides the path) and ffmpeg (`FFMPEG` overrides).
Type is set in DIN Condensed, DIN Alternate and Avenir Next, which ship with macOS; elsewhere it falls back to Arial Narrow and Helvetica.

## One experiment

```sh
node research/rl/media/render-all.mjs research/rl/experiments/<experiment> [--formats 9x16,16x9,1x1] [--fps 30|60] [--force]
```

Reads `media.json`, `ladder.json` and `results.json` from the folder and writes to `artifacts/rl-showcase/<experiment>/` in the main checkout (ignored by git, and it survives a deleted worktree):

| Output | What |
| --- | --- |
| `clips/<id>-<format>.mp4` | each clip in `media.json` |
| `ladder-<format>.mp4`, `.png` | the climb and its final frame |
| `card-4x5.png`, `card-16x9.png` | result card, 1080x1350 and 1920x1080 |
| `reel-<format>.mp4` | title, comparison, climb, card, end card (clips are added while the reel stays under `--max-seconds`, default 40) |
| `docs/poster.png`, `docs/loop.webp`, `docs/loop.gif` | small assets for docs, each under about 1.4 MB |
| `replays/` | the recordings the clips are drawn from |
| `inputs/`, `manifest.json`, `report.json` | copies of the inputs, the cache, and a list of what was written |

A second run redraws only pieces whose inputs or drawing code changed. The reel join and the docs loops are rebuilt every run, which takes about 20 seconds.

A clip needs a recording per side, named `<clipId>.left.json.gz` and `<clipId>.right.json.gz`. `render-all` looks, in order:

1. at a `replay` path on the entry, if the manifest names one (`"left": { ..., "replay": "replays/a.json.gz" }`),
2. in `--replays DIR`,
3. in the output's own `replays/` folder, `artifacts/rl-showcase/<experiment>/replays/`, which is where experiments leave their recordings,
4. in `<experimentDir>/replays/`.

Whatever is still missing is recorded into the output's `replays/` folder with one call for the whole manifest:

```sh
node research/rl/core/cli.ts record --media <experimentDir>/media.json --out <DIR>
```

The recorder is the one in the experiment's own checkout (found by walking up from `<experimentDir>`), so `render-all` can be run from any checkout that has this folder and pointed at an experiment in another worktree.
A recording that is already there is never overwritten. `--rerecord` records every clip again, and `--no-record` fails instead of recording.
`render-all` stops when a recording has the wrong seed or does not hold the clip's window, and it prints a note when a recording is older than `media.json` or the spec files it was made from.
A side that names its own file, `"left": { ..., "recording": "<clipId>.left.json.gz" }`, was recorded by the experiment's own tool: a drill, for instance, which the match recorder cannot play. That file is looked up in the same folders and is never recorded here, with or without `--rerecord`. If it is missing, `render-all` stops and says so.
`--recorder "CMD {env} {seed} {home} {away} {from} {to} {out}"` (or `RL_RECORDER`) replaces the default with a command run once per missing side.
Both command lines live in `replaysFor` in `lib/pipeline.mjs` and nowhere else.

## All experiments

```sh
node research/rl/media/compose.mjs grand [--root DIR] [--experiments a,b,c] [--format 9x16] [--with-clips]
```

Run after `render-all` for each experiment. It reads each `<experiment>/inputs/`, draws a short climb and the card per experiment, and closes on a count of wins, null results and losses with the total simulation. Output: `artifacts/rl-showcase/_grand/grand-<format>.mp4`.

## Single renderers

```sh
# Tactical clip. One replay, or two recordings of one seed on a shared clock.
node research/rl/media/clip.mjs --left hand.json.gz --right learned.json.gz --out compare.mp4 \
  --from 12 --to 22.4 --slowmo goals --focus home-8 --title "..." --caption "..." [--format 9x16|16x9|1x1] [--fps 30|60] [--ghost]

# Ladder climb.
node research/rl/media/ladder.mjs --ladder ladder.json --out ladder.mp4 [--format 9x16] [--poster ladder.png]

# Result card (both sizes unless --format is given).
node research/rl/media/card.mjs --results results.json --out card.png

# The game's 3D stage, for 3v3 or 11v11. Goals hold on the crossing (--hold 1.6).
node research/rl/media/hero.mjs --replay match.json.gz --out hero.mp4 --from 14 --to 22 --slowmo goals [--format 16x9|9x16] [--camera Broadcast|Touchline] [--focus home-9]

# Two recordings of one seed in the 3D stage: side by side in 16:9, stacked in 9:16, one clock.
node research/rl/media/hero-compare.mjs --left hand.json.gz --right learned.json.gz --out compare.mp4 --slowmo 316-319@0.33 --focus home-9

# Join, loop, poster.
node research/rl/media/compose.mjs reel --out reel.mp4 a.mp4 b.mp4 c.mp4
node research/rl/media/compose.mjs loop --in ladder.mp4 --out loop.webp --seconds 8
node research/rl/media/compose.mjs poster --in clip.mp4 --at 5 --out poster.png
```

Each takes `--help`. Errors print as one line; set `RL_MEDIA_DEBUG=1` for the stack trace. `--still 3,7.5` on `clip`, `ladder` and `hero` writes PNGs at those output seconds instead of a video, which is the quick way to check a layout.
`--slowmo` takes `goals` or ranges in match seconds such as `16-17.2@0.3`.
Without `--from` and `--to` a clip shows the build-up to the first goal.

## In-game evidence for the evals

Three tools film the game itself rather than the tactical board. Output goes to `artifacts/rl-evals/` in the main checkout (`RL_EVALS_DIR` overrides).

```sh
# One entry of an eval group's clips.json: record both sides, render 16:9 and 9:16.
node research/rl/media/hero-compare.mjs clip --clips research/rl/evals/eleven/clips.json --id ID
# The same for a compare clip in an experiment's media.json, labelled "from the experiment".
node research/rl/media/hero-compare.mjs media --media research/rl/experiments/05-offball-mappo/media.json --id higher-line-finish
# Title cards and rendered clips joined into one reel.
node research/rl/media/hero-compare.mjs reel --plan reel.json --format 16x9 --out reel.mp4
# artifacts/rl-evals/videos/INDEX.md: every rendered clip with its caption, selection and metric.
node research/rl/media/video-index.mjs

# What a shipped page plays for a seed and two presets, as a recording for the 3D stage.
node research/rl/media/record-game.ts --format 11v11 --seed 1130200017 --away finisher-unlimited --from 636 --to 650 --out f.json.gz

# The shipped pages, filmed frame by frame with a learned preset in the URL.
node research/rl/media/live.mjs compare --page eleven --seed 83167 --left home=hand-written --right home=look-around \
  --from 0 --seconds 12 --slow 2.6-5.6@0.25 --format 16x9 --out live.mp4
node research/rl/media/live.mjs capture --page lab --seed 42 --home look-around --from 0 --seconds 10 --out lab.mp4
```

- **Clips.** A side names presets (`"home": "look-around"`) or TeamSpec paths (`"homeSpec"`). Presets resolve through `research/rl/evals/<group>/presets.json` when the group ships one, else through the frozen experiment specs listed in `lib/capture.mjs`. Each side is recorded with `cli.ts record` over the window plus 3 s either side; when the window starts after kickoff, a short prefix of both from kickoff finds where the two matches split, and the header says so. A recording's file name carries a hash of its seed, window and both teams' spec contents, so an edited entry gets a fresh recording. A finished render is kept until a drawn field of its entry (anything but `rule`), its recordings or the drawing page change (`--force` redraws).
- **Game recorder.** With `"recorder": "game"` a clip's sides name only the game's presets and are recorded by `record-game.ts`, which runs the shipped pages' own path: the 11v11 viewer's fixture (`reference` with `withLearned`) and its worker's `learnedOptions`, or the Match Lab's `watch` and `watchLearned`. That covers presets research has no TeamSpec for, such as the finisher; a clip that gives no spec files and names such a preset is recorded this way without the field (the finishing group's match clips). For plain and module presets its frames and events are identical to `cli.ts record` (checked on 11v11 seed 83167 and 3v3 `offball`). `clips/in-game.json` holds this folder's own picks, rendered with `--group in-game`.
- **Comparison picture.** Header: title, caption, shared clock, speed, selection (best case green, typical grey, failure red) and a strip marking the split and each goal. Each panel: its label with the kit dot of the team the comparison changes, and the score. A focus ring sits on the grass under named players. A goal freezes both panels at the crossing for `--hold` seconds.
- **Live pages.** Playwright's fake clock owns the page's timers and animation frames, so each output frame advances the page by exactly 32 ms (0.96 of real time at 30 fps) and the page's own speed control gives 0.5 and 0.25. Two pages of one seed are filmed at their panel size and laid out under a header that shows each page's address; a `.json` beside the video records the addresses, window and captions, and `video-index.mjs` lists these under "The shipped pages". Nothing in `src/` changes for this.
- **Reel.** A plan lists cards and videos; a video part may give `from` and `to` in seconds of the video to use only its core, and a card with `"settled": true` is drawn finished from its first frame, so the reel's thumbnail is not a dark frame.
- **Speed.** One render at a time: two headless Chrome renders share the GPU and slow each other far more than twice. Alone, 11v11 at 1080p draws about 13 frames a second, a comparison about half that.

## Inputs

The formats are the ones in [SCHEMAS.md](../TEMPLATE/SCHEMAS.md). What the renderers do with them:

- **Replay.** A recording may hold only its `[from, to]` window. Frames carry the match tick, so the clock, the scoreboard and slow motion follow match time, and the score is read from the frames. `meta.label`, `meta.caption` and `meta.focus` are used when the command line gives none. `meta.labels` are the spec labels: an identifier such as `release-final` is shown as "Release final", and a label with capitals or spaces is shown as written. A raw simulator replay without `meta` also works. An optional per-frame `gaze` array (one bearing per player, `null` when absent) draws a gaze wedge for the focus players; the recorder writes one for a clip that sets `"gaze": true` in `media.json` (`--gaze` on `cli.ts record`).
- **Comparison.** The left side is drawn as the reference (grey label) and the right side as the candidate (pink label), unless the labels say otherwise. To say it outright, give a side `"role": "learned"`, `"reference"` or `"neutral"` in `media.json` (`--left-role`, `--right-role` on `clip`); the other side of a comparison takes the opposite. An 11v11 comparison follows the play in each panel with the whole pitch inset: stacked on a phone frame, side by side on a wide one. A full match is drawn at a fixed scale. Where the full-size pitch is nearly empty (a drill with a forward and a keeper), the view closes in, up to 2.6 times, until it just holds every player and the ball in play for the whole clip, at one scale for both sides; `"zoom": <pixels per metre>` on a clip sets the scale outright. A ball set down for a restart with no player within 12 m (on the centre spot after a goal) is not followed until someone gets there: the view stays with the players and the inset shows where the ball is. The clip marks where the two recordings stop being the same match: the first half-metre difference, with a short freeze when it falls inside the clip. Two windowed recordings that already differ in their first frame cannot say when they split, so the clip says "already apart before 0:14.0" and claims no split time.
- **results.json.** A top-level `caveat`, one short sentence, is drawn beside the verdict on the card (up to three lines). `headline.metric` is a measure code (`gd`, `possession`, ...) and is shown in words; a code the renderer does not know is shown as written, capitalised. `headline.n` is shown as "the same N openings for both"; `headline.nLabel` replaces the word "openings". `simulations.games` is captioned "matches played"; `simulations.gamesLabel` replaces that, for example "chances played" for a drill, on the card and on the reel's end card. Add `headline.higherIsBetter: false` when a lower number is the better one. `headline.unit` may be any length: a short one sits beside the number and is repeated on the interval line, a long one wraps under the number and is stated once. The card steps its display type down until the question, the measurement and the counts all fit, prints the two measured values, and the two ends of the interval, with the same number of decimals and enough of them to tell the pair apart, and on the wide card shows as many recent `iterations` as stay whole in one type size.
- **ladder.json.** The line runs through `checkpoint` and `final` entries in step order. Where several share a step, the line takes the `final`, else the highest rated, and the others stay on the chart as dots. `baseline` and `opponent` entries are reference lines. Past six of them only the baseline, the strongest and the weakest are named, every opponent becomes a rung on a rail at the right, and the table shows its top rows, the learner at its true rank and a count of the rows left out. A name takes a spot clear of the curve where there is one, else the spot over the least of the learner's band, and is left out only when it would cover the line itself or a dot (the baseline is always named); with a rail, the line of an unnamed opponent goes too and the rung stays. With no `final` entry the last checkpoint stands in for it. A `final` entry that is not the last step is the policy that was kept: the ball, the large number, the verdict and the table row all stop on it under a "Frozen policy" tag, and the later checkpoints are drawn after it as a fainter dotted tail, with a line under the title saying so. Whole-number steps up to 500 apart are read as an index (`xLabel` "Generation"): ticks sit on the checkpoints or on whole numbers, and the readout names the checkpoint the ball is nearest. In a sentence an `xLabel` drops a trailing aside in brackets.
- **A ladder in another measure.** `"metric": "direct goals per 1,000 chances"` says the `elo`, `lo` and `hi` fields hold that measure. The axis, the line beside the large number ("+120 direct goals per 1,000 chances vs hand-written") and every value then use it, and the renderer prints "Elo" nowhere; it does not rewrite a `title` that does. Values keep the decimals their range needs, the axis starts at zero when zero is near, and the 200-point minimum span of an Elo chart does not apply. The verdict asks that the final entry's interval clear the baseline entry's own interval, and where the baseline has one the note under the number is the final entry's own interval rather than an interval of the difference. `learnerLabel` names the learner's row. An entry's `games` are called games on an Elo ladder; on another measure the count is printed only when `gamesLabel` says what was counted (`"gamesLabel": "chances"`).

## Sample data

```sh
node research/rl/media/sample.mjs
```

Writes development inputs to `artifacts/rl-showcase/_samples/inputs/`. The replays are real simulator output and are kept between runs (`--fresh` simulates them again). The ladders and results are invented and carry `"sample": true`; anything with that flag is drawn with hazard tape and a repeated SAMPLE DATA mark on every frame. The "learned" side of the sample comparison is a hand-written variant standing in for a policy. A whole reel is stamped when `media.json`, `ladder.json`, `results.json` or a recording carries the flag, so a real experiment must not leave it in any of them. `sample-league` (61 entries, shared steps) and `sample-long` (41 entries, rises then falls back) are there to check that a long ladder stays readable.

## What the pictures claim

- The ladder is drawn from its numbers. A flat or falling run is drawn flat or falling, the verdict comes from whether the final interval excludes the baseline, and a peak above the final rating is stated. While the ball moves, the large number reads the line under it, so between two checkpoints it is interpolated; the last frames and the PNG show the measured final rating and its interval.
- The card shows the verdict from `results.json`. `render-all` and `card` print a warning when that verdict and the 95% interval disagree.
- Player markers and the ball are enlarged for a phone. Positions, facing, passes, shots and goals are read from the recording; nothing is re-simulated.

## Limits

- The 3D shot uses the viewer's own stage, players and cameras. The ball does not spin there, because spin is only kept in the live 11v11 stream, not in a `Replay`. Its only callouts are goals and the split.
- On a phone frame the header holds two lines of title or two lines of caption, not both: a title of more than about 45 characters that wraps, under a two-line caption, runs into the clock row.
- After a goal the recording places the ball on the centre spot at once, so a window that runs past a goal cuts there once its hold ends. `--end-at-goal` stops the window on its last goal.
- Motion between 20 Hz observations is interpolated linearly, with recorded contacts bending the ball path. A restart placement is a cut.
- A 3D shot is large (about 18 MB for 10 seconds at 1080p) because turf and crowd detail survive CRF 17. Pass `--crf 23` for roughly a third of that.
- On sample data in 16:9 the corner tape can cover the top of the opponents' rail on a long ladder. Real data has no tape.
- No audio. `--silent-audio` on `render-all` and `compose` adds a silent track for uploaders that require one.
- Frames travel as JPEG at quality 97 before H.264 at CRF 17. Set `RL_MEDIA_LOSSLESS=1` for PNG frames at about three times the render time.
