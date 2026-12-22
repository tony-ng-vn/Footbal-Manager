# File formats

Every experiment folder commits `results.json`, `ladder.json` and `media.json`.
The showcase and the media renderer read exactly these fields. Extra fields are allowed.
[00-smoke](../experiments/00-smoke) holds a generated example of each, marked `"sample": true`.
Set `sample` only on plumbing output that must never be presented as a result.

## results.json

```json
{
  "experiment": "03-release-timing-ppo",
  "branch": "utkarsh/release-timing-ppo",
  "title": "Pass now or wait?",
  "question": "Can a release policy trained over whole possessions beat always starting the pass?",
  "headline": {
    "metric": "gd", "unit": "goals per game",
    "baseline": 0.02, "learned": 0.11, "delta": 0.09, "ci95": [0.02, 0.16], "n": 256,
    "verdict": "win"
  },
  "simulations": { "games": 41280, "simulatedMinutes": 41280, "decisions": 297216000, "cpuHours": 3.4 },
  "panels": [
    { "opponent": "compact", "games": 1024, "baseline": 31, "learned": 58, "delta": 0.1, "ci95": [0.01, 0.19] }
  ],
  "iterations": [
    { "n": 1, "expected": "Waiting helps under pressure.", "observed": "No change in goal difference.", "change": "Added time since control to the inputs." }
  ]
}
```

- `headline.n` is the number of independent openings. `ci95` is for `delta`, the paired difference.
- `verdict` is `win`, `null` or `loss` by the rule in [PROTOCOL.md](../PROTOCOL.md#the-comparison-ladder).
- `train/report.py` builds `headline`, `panels` and `simulations` from a `paired` output.

## ladder.json

Written by `node research/rl/core/cli.ts ladder`.

```json
{
  "experiment": "08-selfplay-league",
  "title": "League ladder",
  "env": "3v3",
  "xLabel": "Generation",
  "anchor": { "id": "baseline", "elo": 1000 },
  "entries": [
    { "id": "baseline", "label": "Hand-written", "kind": "baseline", "step": 0, "elo": 1000, "lo": 1000, "hi": 1000, "games": 640, "spec": "specs/baseline.json" },
    { "id": "gen-020", "label": "Generation 20", "kind": "checkpoint", "step": 20, "elo": 1068.4, "lo": 1031.2, "hi": 1107.9, "games": 640, "spec": "specs/gen-020.json" }
  ]
}
```

- `kind` is `baseline`, `checkpoint`, `final` or `opponent`. `step` is the training step shown on the x axis.
- `lo` and `hi` are a 95% interval from resampling openings. `spec` is a path relative to the experiment folder, or an inline spec.
- The file also carries `mode`, `seconds`, `seeds`, per-entry `wins`, `draws`, `losses`, `gf`, `ga` and the pair table `pairs`.

The config the command reads:

```json
{
  "experiment": "08-selfplay-league", "title": "League ladder", "env": "3v3", "xLabel": "Generation",
  "mode": "roundrobin", "seconds": 60,
  "seeds": { "experiment": "08-selfplay-league", "split": "selection", "count": 32 },
  "entries": [
    { "id": "baseline", "label": "Hand-written", "kind": "baseline", "step": 0, "spec": "specs/baseline.json" },
    { "id": "gen-020", "label": "Generation 20", "kind": "checkpoint", "step": 20, "spec": "specs/gen-020.json" }
  ]
}
```

## media.json

A list of clips for the media renderer. Paths are relative to the experiment folder.

```json
{
  "experiment": "03-release-timing-ppo",
  "ladder": "ladder.json",
  "clips": [
    { "id": "wait-then-pass", "kind": "compare", "env": "3v3", "seed": 380000012, "from": 14, "to": 26,
      "left": { "label": "Hand-written", "home": "specs/baseline.json", "away": "specs/baseline.json" },
      "right": { "label": "Learned release", "home": "specs/final.json", "away": "specs/baseline.json" },
      "caption": "Same opening. The learned #8 waits one look and finds #7.",
      "focus": ["home-8"] }
  ]
}
```

- `kind` is `single` (only `left`) or `compare` (both sides, same seed and window).
- `from` and `to` are match seconds. Use demo seeds.
- Choose clips where the difference is visible. Check the tick range by watching, not by guessing.

## Replay file

`node research/rl/core/cli.ts record --media <media.json> --out <dir>` writes `<clip id>.left.json.gz` and `<clip id>.right.json.gz`.

```json
{
  "meta": { "env": "3v3", "pitch": { "length": 32, "width": 22, "goalWidth": 4, "goalHeight": 2 },
    "labels": ["final", "baseline"], "hz": 20, "experiment": "03-release-timing-ppo",
    "from": 14, "to": 26, "score": [1, 0], "label": "Learned release", "caption": "…", "focus": ["home-8"] },
  "seed": 380000012,
  "frames": [],
  "events": [],
  "frameHits": []
}
```

`frames`, `events` and `frameHits` are the game's own [Replay](../../../src/small-match/model.ts) shape at 20 Hz, limited to the window.
`meta.labels` are the home and away team labels. `meta.score` is the score at `to`.
An 11v11 pitch also carries the marked areas. `sample` appears only on sample output.
The same specs and seed always produce the same file.

## Optional fields the renderer reads

All are optional and none changes a score. [The media README](../media/README.md#inputs) says how each is drawn.

| File | Field | Use |
| --- | --- | --- |
| `results.json` | `caveat` | One short sentence a reader must know before repeating the headline. Drawn beside the verdict on the card. |
| `results.json` | `headline.nLabel` | What `n` counts when it is not openings, for example `"chances"`. |
| `results.json` | `headline.note` | A sentence on how to read the headline. Kept with the data, not drawn. |
| `results.json` | `headline.candidateLabel` | Names the candidate on the card instead of "Learned", for a change that was not trained. |
| `results.json` | `headline.verdictText` | Replaces the verdict chip's words, such as "Win in the drill". |
| `results.json` | `simulations.gamesLabel` | What `games` counts when it is not matches, for example `"chances played"`. |
| `ladder.json` | `metric`, `learnerLabel`, `gamesLabel` | A ladder in a measure other than Elo: `elo`, `lo` and `hi` then hold that measure. |
| `media.json` | `left.role`, `right.role` | `"learned"`, `"reference"` or `"neutral"`, when the right side is not the learned one. |
| `media.json` | `left.recording`, `right.recording` | A recording the experiment made itself, such as a drill. It is looked up and never recorded again. |
| `media.json` | `gaze` | `true` records each player's line of sight so the clip can draw it. |
| `media.json` | `zoom` | Sets a clip's scale outright. |
