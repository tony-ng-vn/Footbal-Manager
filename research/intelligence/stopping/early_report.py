"""Write the earlier sighting report offline using only Python and a saved summary."""
import argparse
import json
import sys
from html import escape
from math import ceil
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from experiments.report import document, interval, points, simulate, table

GROUPS = {"intermediate": "Primary unfamiliar", "odd": "Second unfamiliar", "familiar": "Familiar reference"}
POLICIES = {"early": "Early", "current": "Current", "recent": "Recent", "backcast": "Backcast",
            "now": "Immediate", "first": "Fixed 200 ms", "forecast": "Forecast"}


def breakdown(group):
    first = group["first"]
    caption = f"Early against each policy / Seeds {first} to {first + group['n'] - 1}"
    controls = []
    for key, label in POLICIES.items():
        score = group["scores"][key]
        pair = group["versus"].get(key)
        counts = [score[k] for k in ("received", "clean", "delayed")]
        comparison = [pair[k] for k in ("changed", "won", "lost")] if pair else ["-"] * 3
        controls.append([label, *counts, *comparison, points(pair["delta"]) if pair else "-"])
    runs = [(f"{r['ms']} ms", r["n"], r["changed"], r["won"], r["lost"], r["backcastChanged"])
            for r in group["runs"]]
    examples = []
    for key, label in (("won", "Rescue"), ("lost", "Loss")):
        case = group["examples"][key]
        if case:
            times = [f"{case[k]} ms" for k in ("runMs", "currentMs", "earlyMs")]
            examples.append([label, case["seed"], *times])
    cases = table("First examples in seed order", ["Result", "Seed", "Run ends", "Current start", "Early start"],
                  examples) if examples else ""
    return f"""
    <div class="more">
      {table(caption, ["Policy", "Received", "Clean", "After 200 ms",
             "Starts changed", "Rescued", "Lost", "Change (pp)"], controls)}
      <p>Clean receptions avoid a defender touch.
      The last four columns compare Early with the policy in that row.
      Recent remembers the view at 100 ms.</p>
      {table("Early vs Current by defender run", ["Run ends", "Plays", "Starts changed", "Rescued",
             "Lost", "Starts changed vs Backcast"], runs)}
      {cases}
    </div>"""


def effect(label, group, limit):
    pair = group["versus"]["current"]
    scores = group["scores"]
    p = f"{pair['p']:.4g}" if pair["p"] is not None and pair["won"] + pair["lost"] else "n/a"
    return f"""
    <details>
      <summary class="split">
        <span><strong>{label}</strong>
          <small>{pair['changed']:,} of {group['n']:,} starts differ</small></span>
        <span class="entry">
          <span><small>Early / Current</small>{scores['early']['received']:,} / {scores['current']['received']:,}</span>
          <span><small>Rescued / lost</small><span class="gain">{pair['won']:,}</span> / <span class="loss">{pair['lost']:,}</span></span>
          <span><small>Exact p</small>{p}</span>
          {interval(pair, limit)}
        </span>
      </summary>
      {breakdown(group)}
    </details>"""


def backcast(label, group):
    def changes(before):
        runs = [r for r in group["runs"] if (r["ms"] < 200) == before]
        return f"{sum(r['backcastChanged'] for r in runs):,} of {sum(r['n'] for r in runs):,}"

    pair = group["versus"]["backcast"]
    return (label, changes(True), changes(False), pair["won"], pair["lost"], points(pair["delta"]))


def render(result: dict, plays="") -> str:
    groups = result["groups"]
    group = groups["intermediate"]
    primary = group["scores"]
    alternatives = "".join(f"<div><dt>{POLICIES[key]}</dt><dd>{primary[key]['received']:,}</dd></div>"
                           for key in ("early", "now", "first", "forecast"))
    pairs = [groups[key]["versus"]["current"] for key in GROUPS]
    extent = max(abs(v) for pair in pairs for v in (pair["ci95"] or [pair["delta"]]))
    limit = max(1, ceil(1000 * extent)) / 1000
    return document("Earlier sighting", f"""
  <div class="intro">
    <div><h1>An earlier look</h1>
      <p>At 200 ms, #8 chooses when to approach the ball.
      Current sees the defender at that instant.
      Early also remembers the view at 0 ms.</p></div>
    <div class="decision"><strong>Decision</strong>
      <p>{escape(result['decision'])}</p>
      <small>Improvement requires a positive lower bound and an exact p below 0.05 in the primary group.
      Consistent transfer requires both in the second unfamiliar group too.</small></div>
  </div>
  <section>
    <h2>Early vs Current</h2>
    <p>A reception requires #7 to control the pass within six seconds.
    A rescue means only Early completed the pass.
    A loss means only Current did.
    Expand a group to inspect the plays.</p>
    <div class="panel">{''.join(effect(label, groups[key], limit) for key, label in GROUPS.items())}</div>
    <p>Dots show the change in reception rate in percentage points (pp).
    Lines show approximate paired 95% intervals on a shared scale from {-100*limit:.1f} to +{100*limit:.1f} pp.
    The intervals hold the models fixed.
    The exact two-sided sign test compares rescues with losses.</p>
  </section>
  <section>
    <h2>Receptions in the primary group</h2>
    <dl>{alternatives}</dl>
    <p>Early commits to a start between 200 and 1,000 ms in 100 ms steps.
    The forecast can start immediately or revise its plan while waiting.
    Against an immediate start, Early rescued {primary["early"]["won"]:,} passes and lost {primary["early"]["lost"]:,}.</p>
  </section>
  <section>
    <h2>What did the opening view add?</h2>
    <p>Backcast uses the Early model and estimates the opening by assuming constant velocity up to 200 ms.
    Only a defender whose run ended before that instant could already have changed course.</p>
    {table("Early vs Backcast", ["Group", "Run under 200 ms", "Run of 200 ms or more", "Rescued", "Lost", "Change (pp)"],
           [backcast(label, groups[key]) for key, label in GROUPS.items()])}
    <p>The first two counts show how often the real view changed the approach time.
    Rescues and losses here compare Early with Backcast across the whole group.
    Early and Current were fitted separately, so they can choose different starts even when the earlier position is predictable.</p>
  </section>
  {plays}
  <footer>Groups share openings and are reported separately.
  Unfamiliar defenders vary only the duration of their initial run.
  The familiar group and other policy comparisons are descriptive.</footer>
""", css="""
.plays summary span { text-transform:none }
@media (max-width:920px) {
  .entry { grid-template-columns:1.25fr 1.08fr .8fr 2.7fr }
}
@media (max-width:760px) {
  .entry { grid-template-columns:1.25fr 1.08fr .8fr }
  th[data-label="Group"]::before,th[data-label="Result"]::before { display:none }
}
""")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("summary", type=Path, nargs="?",
                        default=Path(__file__).parent / "results/early-transfer/summary.json")
    parser.add_argument("--with-plays", action="store_true", help="Replay the first examples using Node 24 or newer")
    args = parser.parse_args()
    folder = Path("artifacts/stopping/early-transfer")
    folder.mkdir(parents=True, exist_ok=True)
    target = folder / ("validation.html" if args.summary.stem == "validation" else "report.html")
    raw = args.summary.read_bytes()
    plays = simulate(Path(__file__).resolve().with_name("early_plays.ts"), raw=raw) if args.with_plays else ""
    target.write_text(render(json.loads(raw), plays), encoding="utf-8")
    print(target)
