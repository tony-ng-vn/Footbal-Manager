"""Render paired opening comparisons from each study's saved measurements."""
import argparse
import json
import sys
from math import ceil
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from experiments.report import interval, simulate, table


def report_command(here, description, render, plays_help, *, sidecar=None):
    parser = argparse.ArgumentParser(description=description)
    parser.add_argument("summary", type=Path, nargs="?", default=here / "results/summary.json")
    if sidecar == "sensors.json":
        parser.add_argument("--sensors", type=Path, help="Defaults to sensors.json beside the summary")
    parser.add_argument("--with-plays", action="store_true", help=plays_help)
    parser.add_argument("--out", type=Path, default=Path("artifacts/stopping") / here.name / "report.html")
    args = parser.parse_args()
    if args.out.suffix.lower() != ".html":
        parser.error("Choose an .html output path")
    raw = args.summary.read_bytes()
    if sidecar:
        source = getattr(args, "sensors", None) or args.summary.with_name(sidecar)
        data = json.loads(source.read_bytes())
        plays = simulate(here / "plays.ts", raw=raw) if args.with_plays else ""
        page = render(json.loads(raw), data, plays)
    else:
        drawings = json.loads(simulate(here / "plays.ts", raw=raw)) if args.with_plays else {}
        page = render(json.loads(raw), drawings)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(page, encoding="utf-8")
    print(args.out)


def panels(groups, labels, policies, candidate, reference, origin):
    pairs = [groups[key]["versus"][reference] for key in labels]
    extent = max(abs(v) for pair in pairs for v in (pair["ci95"] or [pair["delta"]]))
    limit = max(1, ceil(1000 * extent)) / 1000
    items = "".join(panel(label, groups[key], limit, policies, candidate, reference, origin)
                    for key, label in labels.items())
    return f"""<div class="panel">{items}</div>
    <p>Dots show the reception rate change in percentage points (pp).
    Lines show approximate paired 95% intervals for fixed models.
    All groups share a scale from {-100*limit:.1f} to +{100*limit:.1f} pp.
    The two-sided sign test compares rescues with losses.</p>"""


def panel(label, group, limit, names, candidate, reference, origin):
    a, b = names[candidate], names[reference]
    pair = group["versus"][reference]
    scores = group["scores"]
    p = f"{pair['p']:.4g}" if pair["won"] + pair["lost"] else "n/a"
    counts = ("received", "clean", "quick", "delayed", "won", "lost")
    policies = [[name, *(f"{scores[key][k]:,}" for k in counts)] for key, name in names.items()]
    runs = [[f"{r['ms']} ms", r["n"], r["changed"], r["won"], r["lost"], r["cleanWon"], r["cleanLost"]]
            for r in group["runs"]]
    examples = [[name, e["seed"], e["runMs"], e[reference + "Ms"], e[candidate + "Ms"]]
                for key, name in (("won", "Rescue"), ("lost", "Loss"), ("cleanLost", "Clean loss"))
                if (e := group["examples"][key])]
    first = group["first"]
    return f"""
    <details>
      <summary class="split">
        <span><strong>{label}</strong>
          <small>{pair['changed']:,} of {group['n']:,} starts differ</small></span>
        <span class="entry">
          <span><small>{a} / {b}</small>{scores[candidate]['received']:,} / {scores[reference]['received']:,}</span>
          <span><small>Rescued / lost</small><span class="gain">{pair['won']:,}</span> / <span class="loss">{pair['lost']:,}</span></span>
          <span><small>Exact p</small>{p}</span>
          {interval(pair, limit, digits=3)}
        </span>
      </summary>
      <div class="more">
        {table(f"Policies on seeds {first} to {first + group['n'] - 1}",
               ["Policy", "Total", "Clean", "Quick", "Delayed", "Rescued", "Lost"], policies)}
        <p>Delayed means the approach started after {origin}.
        In this table, rescues and losses compare each policy with starting immediately.</p>
        {table(f"{a} vs {b} by end of the defender's run",
               ["Run ends", "Plays", "Starts changed", "Rescued", "Lost", "Clean gains", "Clean losses"], runs)}
        {table("First examples in seed order", ["Result", "Seed", "Run ends (ms)", b + " (ms)", a + " (ms)"], examples) if examples else ""}
      </div>
    </details>"""


def differences(label, group, baseline):
    def net(metric, reference):
        pair = group[metric][reference]
        delta = pair["won"] - pair["lost"]
        return f"{delta:+,}" if delta else "0"

    return (label, net("clean", baseline), net("quick", baseline),
            net("versus", "immediate"), net("versus", "forecast"))


CSS = """
.plays summary span { text-transform:none }
.errors :is(td,th):nth-child(4) { color:var(--lime) }
.entry { grid-template-columns:1.35fr 1fr .92fr 2.4fr }
@media (max-width:920px) {
  .entry { grid-template-columns:1.35fr 1fr .92fr 2.1fr }
}
@media (max-width:760px) {
  .entry { grid-template-columns:1.35fr 1.07fr .84fr; gap:4px; font-size:13px }
  .entry>span:nth-child(3) { font-size:12px }
  .plays summary { grid-template-columns:1fr; gap:2px }
  th[data-label]::before { display:none }
  .changes tr,.errors tr { grid-template-columns:1fr }
}
@media (max-width:400px) {
  figcaption { grid-template-columns:1fr }
  figcaption strong { text-align:left }
}
"""
