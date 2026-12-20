"""Build a standalone pass timing report from a completed experiment summary."""
import argparse
import json
from html import escape
from math import ceil
from pathlib import Path


def points(value):
    return f"{100 * value:+.2f}" if value else "0.00"


def interval(score, limit):
    # The zero line stays in the same place across splits, even for a tie.
    change, bounds = score["delta"], score["ci95"]
    low, high = bounds or (change, change)
    scale = 50 / limit
    label = f"[{points(low)}, {points(high)}]" if bounds else "No interval"
    tone = "gain" if change > 0 else "loss" if change < 0 else ""
    return f"""
    <span class="estimate {tone}">
      <span class="axis" aria-hidden="true">
        <i style="left:{50 + scale * low:.3f}%;width:{scale * (high - low):.3f}%"></i>
        <b style="left:{50 + scale * change:.3f}%"></b>
      </span>
      <span><strong>{points(change)} pp</strong><small>{label}</small></span>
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


def comparisons(group, fixed_slot):
    names = dict(immediate="Immediate", wait="Wait 100 ms", fixed=f"Best fixed ({100 * fixed_slot} ms)",
                 forecast="Frozen forecast", selected="Selected model")
    rows = []
    for key, label in names.items():
        score = group["scores"][key]
        rows.append((label, score["received"], score["clean"], score["delayed"], score["expiry"],
                     score["won"], score["lost"], points(score["delta"])))
    html = table(f"Results on seeds {group['first']:d} to {group['first'] + group['n'] - 1:d}",
                 ["Policy", "Received", "Clean", "Delayed", "Expired", "Rescued", "Lost", "Change (pp)"], rows)
    html += """<p>Clean passes avoid a defender touch.
    The fixed delay comes from the selection set.
    The actual defender reaction time stays hidden during play.</p>"""
    if group["examples"]:
        cases = []
        for trial in group["examples"]:
            # 20 Hz simulation ticks, 100 ms decision slots and a separate expiry.
            slot = trial["slot"]
            start = "Expired" if slot == 11 else f"{100 * slot:d} ms"
            cases.append((trial["seed"], f"{50 * trial['runTicks']:d} ms", start,
                          "Received" if trial["immediate"] else "Missed",
                          "Received" if trial["selected"] else "Missed"))
        html += table("Example decisions", ["Seed", "Defender's prior run", "Model start",
                                            "Immediate result", "Model result"], cases)
    return html


def split(label, group, fixed_slot, limit):
    count = group["n"]
    chosen = group["scores"]["selected"]

    def rate(key, name):
        received = group["scores"][key]["received"]
        return f"""<span><small>{name}</small><strong>{received/count:.2%}</strong>
            <small>{received:,} / {count:,}</small></span>"""

    return f"""
    <details>
      <summary class="split">
        <span><strong>{escape(label)}</strong><small>{count:,} starts</small></span>
        {rate("immediate", "Immediate")}{rate("selected", "Selected")}
        <span><small>Rescued / lost</small><strong>
        <span class="gain">{chosen['won']:,}</span> / <span class="loss">{chosen['lost']:,}</span>
        </strong></span>
        {interval(chosen, limit)}
      </summary>
      <div class="more">{comparisons(group, fixed_slot)}</div>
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

    for candidate in result["candidates"]:
        epoch, history = candidate["epoch"], candidate["history"]
        checkpoint = next(s for s in history if s["epoch"] == epoch)
        chosen = candidate["name"] == result["selected"]
        graphs = "".join(f"""<span><small>{label}</small>
            {curve(history, key, epoch, scales)}<strong>{value(checkpoint, key)}</strong></span>"""
                         for key, label in metrics.items())
        rows = [(s["epoch"], *(value(s, key) for key in metrics)) for s in history]
        yield f"""
        <details class="{'chosen' if chosen else ''}">
          <summary class="candidate">
            <span><strong>{escape(candidate['name'])}</strong>
              <small>{'Selected at' if chosen else 'Best at'} epoch {epoch:d}</small>
              <small>{escape(candidate['mode'])}, seed {candidate['seed']:d}</small></span>
            <span>{candidate['hidden']:d} hidden units
              <small>Batch of {candidate['batch']:d}</small>
              <small>Learning rate {candidate['lr']:g}</small></span>
            {graphs}
          </summary>
          <div class="more">{table("Selection history", ["Epoch", *metrics.values()], rows)}</div>
        </details>"""


def render(result: dict) -> str:
    groups = result["groups"]
    labels = {"primary": "Primary test", "unfamiliar": "Unfamiliar reactions", "validation": "Validation"}
    # Share a symmetric scale. Leave room when every policy ties.
    scores = [group["scores"]["selected"] for group in groups.values()]
    extent = max(abs(v) for s in scores for v in (s["ci95"] or [s["delta"]]))
    limit = max(1, ceil(100 * extent)) / 100
    comparisons_html = "".join(split(label, groups[key], result["fixedSlot"], limit)
                               for key, label in labels.items())
    data, resources = result["data"], result["resources"]
    trials, seconds = data["simulated"], data["seconds"]
    throughput = f"{trials/seconds:,.0f} trials/s" if trials and seconds else "Unavailable"
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline'">
<title>Match Lab | Pass timing | {escape(result['id'])}</title>
<style>{Path(__file__).with_suffix('.css').read_text(encoding='utf-8')}</style>
</head>
<body>
<header>
  <svg viewBox="0 0 36 30" width="33" height="28" aria-hidden="true">
    <path fill="var(--lime)" d="M8 1h27l-7 28H1z"/>
    <g fill="none" stroke="#101719" stroke-width="2">
      <path d="m21.5 1-7 28M6 9h5l-3 12H3m27 0h-5l3-12h5"/><circle cx="18" cy="15" r="5"/>
    </g>
  </svg>
  <strong>Match Lab</strong><span>Experiment 002</span><code>{escape(result['id'])}</code>
</header>
<main>
  <div class="intro">
    <div><h1>Pass timing</h1><p>{escape(result['hypothesis'])}</p></div>
    <div class="decision"><strong>Selected model / {escape(result['selected'])}</strong>
      <p>{escape(result['decision'])}</p></div>
  </div>
  <section>
    <h2>Paired outcomes</h2>
    <p>Each policy faces the same starts.
    Success means #7 controls the first pass from #8.
    Expand a row for baselines and decisions.</p>
    <div class="panel">{comparisons_html}</div>
    <p>Changes compare the selected model with an immediate start, in percentage points (pp).
    The center marks zero.
    Lines show approximate paired 95% intervals on a scale from {-100*limit:.0f} to +{100*limit:.0f} pp.</p>
  </section>
  <aside><h2>Next test</h2><p>{escape(result['next'])}</p></aside>
  <section>
    <h2>Model selection</h2>
    <p>Models trained on {result['train']:,} starts.
    A separate set of {result['selection']:,} starts determined the checkpoints before validation and final testing.</p>
    <div class="panel">{''.join(training(result))}</div>
    <p>Curves share a scale per metric from initialization to the final epoch.
    Dots mark the best checkpoint for each model.
    Loss is selection binary cross-entropy and can reflect different training targets.
    Gradient shows the mean batch gradient norm (L2).
    Expand a model for every epoch.</p>
  </section>
  <section>
    <h2>Run cost</h2>
    <dl>
      <div><dt>Elapsed</dt><dd>{resources['seconds']:.2f} s</dd></div>
      <div><dt>CPU time</dt><dd>{resources['cpuSeconds']:.2f} s</dd></div>
      <div><dt>Peak memory</dt><dd>{resources['peakMiB']:.1f} MiB</dd></div>
      <div><dt>Simulation rate</dt><dd>{throughput}</dd></div>
    </dl>
    <p>Training and selection data took {seconds:.3f} s with {data['workers']:d} workers.
    The runner simulated {trials:,} new trials and reused {data['reusedRows']:,} cached rows.</p>
  </section>
</main>
<footer>Run fingerprint <code>{escape(result['fingerprint'])}</code></footer>
</body>
</html>
"""


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("summary", type=Path, help="Path to a completed summary.json")
    source = parser.parse_args().summary
    page = render(json.loads(source.read_bytes()))
    target = source.with_name("report.html")
    target.write_text(page, encoding="utf-8")
    print(target)
