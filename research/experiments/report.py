"""Build an offline pass timing report or compare completed runs."""
import argparse
import base64
import hashlib
import io
import json
import shutil
import subprocess
import tarfile
from tempfile import TemporaryDirectory
from html import escape
from math import ceil
from pathlib import Path


def points(value, digits=2):
    return f"{100 * value:+.{digits}f}" if value else f"{0:.{digits}f}"


def interval(score, limit, *, digits=2):
    # The zero line stays in the same place across splits, even for a tie.
    change, bounds = score["delta"], score["ci95"]
    low, high = bounds or (change, change)
    scale = 50 / limit
    label = f"[{points(low, digits)}, {points(high, digits)}]" if bounds else "No interval"
    if not score["won"] and not score["lost"]:
        label = "Same outcomes"
    tone = "gain" if change > 0 else "loss" if change < 0 else ""
    return f"""
    <span class="estimate {tone}">
      <span class="axis" aria-hidden="true">
        <i style="left:{50 + scale * low:.3f}%;width:{scale * (high - low):.3f}%"></i>
        <b style="left:{50 + scale * change:.3f}%"></b>
      </span>
      <span><strong>{points(change, digits)} pp</strong><small>{label}</small></span>
    </span>"""


def table(title, headings, rows):
    labels = "".join(f'<th scope="col">{head}</th>' for head in headings)
    body = []
    for name, *values in rows:
        cells = "".join(f'<td data-label="{key}">{escape(str(value))}</td>'
                        for key, value in zip(headings[1:], values))
        body.append(f'<tr><th scope="row" data-label="{headings[0]}">{escape(str(name))}</th>{cells}</tr>')
    return f"""<table><caption>{escape(title)}</caption>
    <thead><tr>{labels}</tr></thead><tbody>{"".join(body)}</tbody></table>"""


def start_time(slot):
    # Experiment 002 has eleven legal 100 ms slots plus a separate expiry.
    return "Expired" if slot == 11 else f"{100 * slot:d} ms"


def comparisons(group, fixed_slot, control):
    names = dict(immediate="Immediate", wait="Wait 100 ms", fixed=f"Best fixed ({100 * fixed_slot} ms)",
                 forecast="Frozen forecast", selected="Selected model")
    if control:
        names["control"] = f"Control ({control})"
    rows = []
    for key, label in names.items():
        score = group["scores"][key]
        p = score.get("p")
        exact = f"{p:.3g}" if p is not None and score["won"] + score["lost"] else "n/a"
        rows.append((label, score["received"], score["clean"], score["delayed"], score["expiry"],
                     score["won"], score["lost"], points(score["delta"]), exact))
    html = table(f"Results on seeds {group['first']:d} to {group['first'] + group['n'] - 1:d}",
                 ["Policy", "Received", "Clean", "Delayed", "Expired", "Rescued", "Lost", "Change (pp)", "Exact p"], rows)
    html += """<p>Clean passes avoid a defender touch.
    The fixed delay comes from the selection set.
    The exact paired test counts only starts where the reception outcome differs from immediate play.</p>"""
    if paired := group.get("vsControl"):
        bounds = paired["ci95"]
        interval_text = (f" [{points(bounds[0])}, {points(bounds[1])}]" if bounds else "")
        html += (f"<p>Against {escape(control)}, the selected model rescued {paired['wins']:,} "
                 f"and lost {paired['losses']:,} passes ({points(paired['delta'])} pp{interval_text}).</p>")
    if group["examples"]:
        cases = []
        labels = ["Seed", "Defender's prior run", "Immediate result", "Model start", "Model result"]
        forecasts = any("forecast" in trial for trial in group["examples"])
        if forecasts:
            labels.extend(["Forecast start", "Forecast result"])
        for trial in group["examples"]:
            case = [trial["seed"], f"{50 * trial['runTicks']:d} ms",
                    "Received" if trial["immediate"] else "Missed", start_time(trial["slot"]),
                    "Received" if trial["selected"] else "Missed"]
            if forecasts:
                case.extend([start_time(trial["forecastSlot"]) if "forecastSlot" in trial else "n/a",
                             {True: "Received", False: "Missed"}.get(trial.get("forecast"), "n/a")])
            cases.append(case)
        html += table("Example decisions", labels, cases)
        html += "<p>The defender's prior run duration stays hidden during play.</p>"
    return html


def split(label, group, fixed_slot, limit, control):
    count = group["n"]
    immediate = group["scores"]["immediate"]["received"]

    def row(key, name):
        score = group["scores"][key]
        received = score["received"]
        return f"""
        <span class="entry">
          <span>{name}</span>
          <span>{received:,} <small>{received/count:.2%}</small></span>
          <span><span class="gain">{score['won']:,}</span> / <span class="loss">{score['lost']:,}</span></span>
          {interval(score, limit)}
        </span>"""

    return f"""
    <details>
      <summary class="split">
        <span class="base">
          <span><strong>{escape(label)}</strong><small>{count:,} starts</small></span>
          <span><small>Immediate</small>{immediate:,} ({immediate/count:.2%})</span>
        </span>
        <span class="policies">
          <span class="entry labels">
            <small>Policy</small><small>Received</small><small>Rescued / lost</small><small>Change vs immediate</small>
          </span>
          {row("selected", "Selected")}
          {row("forecast", "Frozen forecast")}
        </span>
      </summary>
      <div class="more">{comparisons(group, fixed_slot, control)}</div>
    </details>"""


def curve(history, key, epoch, scales):
    samples = [s for s in history if s[key] is not None]
    if not samples:
        return ""
    low, high, last = scales[key]
    line = []
    marker = ""
    for sample in samples:
        x = 5 + 150 * sample["epoch"] / max(1, last)
        y = 31 - 26 * (sample[key] - low) / (high - low) if high > low else 18
        line.append(f"{x:.2f},{y:.2f}")
        if sample["epoch"] == epoch:
            marker = f'<circle cx="{x:.2f}" cy="{y:.2f}" r="3.5"/>'
    return f"""<svg viewBox="0 0 160 36" aria-hidden="true">
    <polyline points="{' '.join(line)}" />{marker}</svg>"""


def selection(result):
    candidates = result["candidates"]
    chosen = next(c for c in candidates if c["name"] == result["selected"])
    tied = sum(c["received"] == chosen["received"] and c.get("lost") == chosen.get("lost")
               for c in candidates)
    text = """The candidate with the most receptions wins.
    Ties favor fewer losses against immediate play, then the declared order."""
    if tied > 1 and "lost" in chosen:
        text += (f"\n    With {tied} models tied at {chosen['received']:,} receptions and "
                 f"{chosen['lost']:,} losses, {escape(chosen['name'])} won as the first listed among them.")
    if opportunities := result.get("opportunities"):
        text += (f"\n    Starting immediately missed {opportunities['misses']:,} passes on selection."
                 f"\n    A later start could rescue {opportunities['recoverable']:,} of those misses.")
        if opportunities["multiple"]:
            text += f"\n    At least two waits were needed on {opportunities['multiple']:,} of them."
        if teacher := opportunities.get("teacher"):
            text += (f"\n    The forecast's opening plan rescued {teacher['won']:,} and lost {teacher['lost']:,}."
                     "\n    Matching a demonstration means choosing the same start time.")
    return text


def training(result):
    samples = [s for c in result["candidates"] for s in c["history"]]
    last = max(s["epoch"] for s in samples)
    metrics = dict(received="Received", bce="Loss", gradient="Gradient")
    scales = {}
    for key in metrics:
        values = [s[key] for s in samples if s[key] is not None]
        scales[key] = min(values, default=0), max(values, default=0), last

    def value(s, key):
        if s[key] is None:
            return "Unavailable"
        return f"{s[key]:,}" if key == "received" else f"{s[key]:.4g}"

    def counts(candidate, labels):
        text = ", ".join(f"{candidate[key]:,} {label}" for key, label in labels.items()
                         if candidate.get(key) is not None)
        return f"<small>{text}</small>" if text else ""

    for candidate in result["candidates"]:
        epoch, history = candidate["epoch"], candidate["history"]
        checkpoint = next(s for s in history if s["epoch"] == epoch)
        chosen = candidate["name"] == result["selected"]
        attempts = ""
        if "tried" in candidate and result["opportunities"]["recoverable"]:
            attempts = (f"<small>Waited on {candidate['tried']:,} of "
                        f"{result['opportunities']['recoverable']:,} recoverable misses</small>")
        if "agreed" in candidate:
            attempts += f"<small>Matched {candidate['agreed']:,} of {result['selection']:,} demonstrations</small>"
        cue = f"<small>{escape(candidate['cue'])} distance</small>" if "cue" in candidate else ""
        graphs = "".join(f"""<span><small>{label}</small>
            {curve(history, key, epoch, scales)}<strong>{value(checkpoint, key)}</strong></span>"""
                         for key, label in metrics.items())
        rows = [(s["epoch"], *(value(s, key) for key in metrics)) for s in history]
        yield f"""
        <details class="{'chosen' if chosen else ''}">
          <summary class="candidate">
            <span><strong>{escape(candidate['name'])}</strong>
              <small>{'Selected at' if chosen else 'Best at'} epoch {epoch:d}</small>
              <small>{escape(candidate['mode'])}, seed {candidate['seed']:d}</small>{cue}
              {counts(candidate, dict(won="rescued", lost="lost"))}</span>
            <span>{candidate['hidden']:d} hidden units
              <small>Batch of {candidate['batch']:d}</small>
              <small>Learning rate {candidate['lr']:g}</small>
              {counts(candidate, dict(delayed="delayed", expiry="expired"))}{attempts}</span>
            {graphs}
          </summary>
          <div class="more">{table("Selection history", ["Epoch", *metrics.values()], rows)}</div>
        </details>"""


def document(label, body, css="", script=""):
    policy = "default-src 'none';style-src 'unsafe-inline'"
    if script:
        fingerprint = base64.b64encode(hashlib.sha256(script.encode()).digest()).decode()
        policy += f";script-src 'sha256-{fingerprint}'"
        body += f"<script>{script}</script>\n"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{policy}">
<title>Match Lab | Pass timing | {escape(label)}</title>
<style>{Path(__file__).with_suffix('.css').read_text(encoding='utf-8')}{css}</style>
</head>
<body>
<header>
  <svg viewBox="0 0 36 30" width="33" height="28" aria-hidden="true">
    <path fill="var(--lime)" d="M8 1h27l-7 28H1z"/>
    <g fill="none" stroke="#101719" stroke-width="2">
      <path d="m21.5 1-7 28M6 9h5l-3 12H3m27 0h-5l3-12h5"/><circle cx="18" cy="15" r="5"/>
    </g>
  </svg>
  <strong>Match Lab</strong><span>Experiment 002</span><code>{escape(label)}</code>
</header>
<main>
{body}
</main>
</body>
</html>
"""


def render(result: dict, plays="") -> str:
    groups = result["groups"]
    partial = set(groups) == {"validation"}
    labels = {} if partial else {"primary": "Primary test", "unfamiliar": "Unfamiliar reactions"}
    labels["validation"] = "Validation"
    # Share a symmetric scale. Leave room when every policy ties.
    scores = [group["scores"][key] for group in groups.values() for key in ("selected", "forecast")]
    extent = max(abs(v) for s in scores for v in (s["ci95"] or [s["delta"]]))
    limit = max(1, ceil(100 * extent)) / 100
    comparisons_html = "".join(split(label, groups[key], result["fixedSlot"], limit, result.get("control"))
                               for key, label in labels.items())
    scope = ("validation",) if partial else ("primary", "unfamiliar")
    delayed = sum(groups[key]["scores"]["selected"]["delayed"] for key in scope)
    total = sum(groups[key]["n"] for key in scope)
    data, resources = result["data"], result["resources"]
    attempts, interrupted = resources.get("attempts", 1), resources.get("interrupted", 0)
    costs = f"{attempts:d} measured attempts" if attempts > 1 else "one measured attempt"
    if interrupted:
        costs += f", including {interrupted:d} interrupted {'run' if interrupted == 1 else 'runs'}"
    trials, seconds = data["simulated"], data["seconds"]
    throughput = f"{trials/seconds:,.0f} trials/s" if trials and seconds else "Unavailable"
    title = "Validation only / " + result["id"] if partial else result["id"]
    return document(title, f"""
  <div class="intro">
    <div><h1>Pass timing</h1><strong>Hypothesis</strong><p>{escape(result['hypothesis'])}</p></div>
    <div class="decision"><strong>Selected model / {escape(result['selected'])}</strong>
      <p>{escape(result['decision'])}</p>
      <small>The model delayed the approach on {delayed:,} of {total:,} {'validation' if partial else 'test'} starts.</small></div>
  </div>
  <section>
    <h2>{'Validation only' if partial else 'Paired outcomes'}</h2>
    <p>Success means #7 controls the first pass from #8.
    The frozen forecast trained on 4,000 starts with multiple defender reactions.
    Expand a row for details.</p>
    <div class="panel">{comparisons_html}</div>
    <p>Dots show changes from immediate play in percentage points (pp).
    Lines show approximate paired 95% intervals for these fixed policies.
    The scale runs from {-100*limit:.0f} to +{100*limit:.0f} pp.</p>
  </section>
  <aside><h2>Next step</h2><p>{escape(result['next'])}</p></aside>
  {plays}
  <section>
    <h2>Model selection</h2>
    <p>Models trained on {result['train']:,} starts.
    Another {result['selection']:,} starts determined the selection before validation.
    {selection(result)}</p>
    <div class="panel">{''.join(training(result))}</div>
    <p>Curves share a scale per metric from initialization to the final epoch.
    Dots mark each model's checkpoint, chosen by receptions, then lower loss and earlier epoch.
    Loss is binary cross-entropy on the selection set and can reflect different targets.
    Gradient shows the mean batch gradient norm (L2).
    Expand a model for every epoch.</p>
  </section>
  <section>
    <h2>Run cost</h2>
    <p>Totals cover {costs}.
    Wall time excludes report rendering.
    CPU time covers all subprocesses.
    Peak RSS shows the largest resident memory recorded for one subprocess.</p>
    <dl>
      <div><dt>Wall time</dt><dd>{resources['seconds']:.2f} s</dd></div>
      <div><dt>CPU time</dt><dd>{resources['cpuSeconds']:.2f} s</dd></div>
      <div><dt>Peak RSS</dt><dd>{resources['peakMiB']:.1f} MiB</dd></div>
      <div><dt>Simulation rate</dt><dd>{throughput}</dd></div>
    </dl>
    <p>The original collection of training and selection data took {seconds:.3f} s
    with {data['workers']:d} {'worker' if data['workers'] == 1 else 'workers'}.
    The runner simulated {trials:,} new trials and reused {data['reusedRows']:,} cached rows.</p>
  </section>
<footer>Run fingerprint <code>{escape(result['fingerprint'])}</code></footer>
""")


def history(paths):
    scores, costs = [], []
    ranges, policies, repeats = {}, {}, {}
    for path in paths:
        result = json.loads(path.read_bytes())
        if set(result["groups"]) == {"validation"} and "claim" not in result:
            continue
        i = len(scores) + 1
        groups, claim, data = result["groups"], result["claim"], result["data"]
        first, mid, end = claim["first"], groups["unfamiliar"]["first"], claim["end"]
        policy = result["fingerprint"]
        if (not first < mid < end or groups["primary"]["first"] != first
                or first + groups["primary"]["n"] != mid
                or mid + groups["unfamiliar"]["n"] != end or claim.get("policy", policy) != policy
                or claim.get("id", result["id"]) != result["id"]):
            raise ValueError(f"{path} does not match its final evaluation claim")
        split = first, mid, end
        complete = all(isinstance(claim.get(k), str) and claim[k] for k in ("policy", "id", "method", "plan"))
        key = split, json.dumps(claim, sort_keys=True)
        if complete and key in repeats:
            comparison = f"Repeat of run {repeats[key]}"
        elif (split, policy) in policies:
            comparison = f"Same policy and starts as run {policies[split, policy]}. Evaluation differs or is unverified."
        elif split in ranges:
            comparison = f"Different policy on the same starts as run {ranges[split]}"
        else:
            overlap = next((n for (a, _, b), n in ranges.items() if a < end and first < b), None)
            comparison = "Distinct final starts" if ranges else "First listed run"
            if overlap:
                comparison = f"Overlaps run {overlap}"
        ranges.setdefault(split, i)
        policies.setdefault((split, policy), i)
        if complete:
            repeats.setdefault(key, i)

        def outcome(key):
            g = groups[key]
            selected = g["scores"]["selected"]
            return f"{selected['received']:,} / {g['n']:,}\n{points(selected['delta'])} pp"

        name = f"{i}. {result['id']}"
        if path.parent.parent.name == "repeats":
            name += f" / {path.parent.name}"
        chosen = next(c for c in result["candidates"] if c["name"] == result["selected"])
        scores.append((name, f"{chosen['name']}\nEpoch {chosen['epoch']}", f"{result['train']:,}",
                       outcome("validation"), outcome("primary"), outcome("unfamiliar")))
        costs.append((f"{i}. {comparison}", f"{first}-{mid-1}\n{mid}-{end-1}", policy[:12],
                      f"{data['reusedRows']:,} / {result['train'] + result['selection']:,}",
                      f"{data['seconds']:.3f} s", f"{result['resources']['seconds']:.2f} s"))

    if len(scores) < 2:
        raise ValueError("History needs at least two completed final evaluations")
    return document("History", f"""
<section class="history">
  <h1>Pass timing history</h1>
  <p>Each row shows the selected policy's receptions and its change from immediate play in percentage points (pp).
  Results are never pooled.</p>
  {table("Selected policies", ["Run", "Model", "Training starts", "Validation", "Primary", "Unfamiliar"], scores)}
  {table("Final groups and run cost", ["Run", "Primary / unfamiliar seeds", "Fingerprint", "Reused rows", "Collection", "Wall time"], costs)}
  <p>Repeats require matching primary and unfamiliar ranges and identical final claims,
  including the study, full policy fingerprint, method and plan.
  They add no fresh evidence.
  Validation starts can recur across different final groups.
  Only the first 12 fingerprint characters are shown.</p>
  <p>Reused rows cover training and selection.
  Collection measures the original data stage.
  Wall time covers measured attempts and excludes report rendering.</p>
</section>""")


HERE = Path(__file__).resolve().parent
PUBLISHED_PHYSICS = "e2f3ddf37e818f121e5d957a45f03e3d6b39f86381a2135c8f78f7cbcbf3d829"
PUBLISHED_ENGINE = "dac9267d062272e28d61bc32b56eaa8e23d96bbc"


def replay(script, physics, *args, raw=None):
    if physics != PUBLISHED_PHYSICS:
        return simulate(HERE / script, *args, raw=raw)

    # Replay the original engine in isolation. Both renderers still verify the fingerprint.
    try:
        archive = subprocess.check_output(
            ["git", "--no-replace-objects", "--no-lazy-fetch", "archive", PUBLISHED_ENGINE,
             "--", "package.json", "src", "simulation-engine/batch.ts",
             "research/intelligence/stopping/comparison.ts", "research/intelligence/stopping/policies.ts"],
            cwd=HERE.parents[1], stderr=subprocess.PIPE, timeout=30)
    except (OSError, subprocess.SubprocessError) as error:
        raise ValueError(f"Published replays need Git and local commit {PUBLISHED_ENGINE}") from error
    with TemporaryDirectory() as directory:
        with tarfile.open(fileobj=io.BytesIO(archive)) as files:
            files.extractall(directory, filter="data")
        lab = Path(directory) / "research/experiments"
        (lab / script).parent.mkdir(parents=True)
        shutil.copyfile(HERE / script, lab / script)
        (lab / "results").symlink_to(HERE / "results", target_is_directory=True)
        (lab.parent / "intelligence/stopping/results").symlink_to(
            HERE.parent / "intelligence/stopping/results", target_is_directory=True)
        return simulate(lab / script, *args, raw=raw)


def simulate(script, *args, raw=None):
    result = subprocess.run(["node", script, *args], input=raw, capture_output=True)
    if result.returncode:
        raise ValueError(result.stderr.decode().strip())
    return result.stdout.decode()


def contact_page():
    """Embed the recorded traces for offline playback without a server."""
    def read(name):
        return (Path(__file__).parent / "replay" / name).read_text(encoding="utf-8")

    summary = json.loads((HERE / "results/project-distance/summary.json").read_bytes())
    traces = replay("replay/capture.ts", summary["data"]["physics"]).replace("<", r"\u003c")
    body = read("panels.html") + f'<script id="data" type="application/json">{traces}</script>\n'
    return document("Development replays", body, read("player.css"), read("player.js"))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument("summary", type=Path, nargs="?", help="A validation or final summary file")
    source.add_argument("--contacts", action="store_true", help="Explore nine defender responses on three development plays")
    source.add_argument("--history", type=Path, nargs="+", metavar="PATH",
                        help="Compare files or directories searched recursively for summary.json")
    parser.add_argument("--with-plays", action="store_true", help="Replay saved examples with Node 24 or newer")
    parser.add_argument("--out", type=Path, help="Output HTML file")
    args = parser.parse_args()
    try:
        if args.with_plays and not args.summary:
            parser.error("Choose a single summary for --with-plays")
        if args.contacts:
            page = contact_page()
            target = args.out or Path("contacts.html")
        elif args.history:
            paths = {}
            for item in args.history:
                # Show the base run before nested repeats. Keep explicit file order.
                files = sorted(item.rglob("summary.json"), key=lambda f: (len(f.parts), f)) if item.is_dir() else [item]
                paths.update(dict.fromkeys(f.resolve() for f in files))
            page = history(paths)
            target = args.out or Path("history.html")
        else:
            raw = args.summary.read_bytes()
            result = json.loads(raw)
            plays = ""
            if args.with_plays:
                plays = replay("plays.ts", result["data"]["physics"], args.summary.with_name("frozen.json"), raw=raw)
            page = render(result, plays)
            target = args.out or args.summary.with_name("report.html")
        if target.suffix.lower() != ".html":
            parser.error("Choose an .html output path")
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(page, encoding="utf-8")
        print(target)
    except (OSError, ValueError, KeyError, TypeError, StopIteration) as error:
        parser.error(f"Cannot build report from these summaries: {error}")
