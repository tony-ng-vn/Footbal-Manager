"""Inspect opponent history and matched decisions without a running simulation."""
import argparse
import json
import sys
from html import escape
from math import ceil
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from opening_report import CSS
from experiments.report import document, interval, points, simulate, table

PANELS = {"intermediate": "Primary", "odd": "Second"}
SETTINGS = {"persistent": "Persistent", "switching": "Switching", "independent": "Independent"}
POLICIES = {"motion": "Motion", "neutral": "Neutral", "outcomes": "Outcomes",
            "immediate": "Immediate", "wait": "Fixed 100 ms", "forecast": "Live forecast"}


def estimate(pair, probability=False):
    low, high = pair["ci95"]
    if probability:
        return f"{pair['delta']:+.4f} [{low:+.4f}, {high:+.4f}]"
    return f"{points(pair['delta'], 3)} [{points(low, 3)}, {points(high, 3)}]"


def panel(label, g, limit):
    scores = g["scores"]
    pair = g["versus"]["neutral"]
    totals = [[name, *(f"{scores[k][s]:,}" for s in ("received", "clean", "quick", "delayed", "overall"))]
              for k, name in POLICIES.items()]
    comparisons = [[name, v["changed"], v["won"], v["lost"], estimate(v)]
                   for k, name in POLICIES.items() if (v := g["versus"].get(k))]
    return f"""
    <details>
      <summary class="split">
        <span><strong>{label}</strong>
          <small>{pair['changed']:,} of {g['n']:,} starts differ</small></span>
        <span class="entry">
          <span><small>Motion / Neutral</small>{scores['motion']['received']:,} / {scores['neutral']['received']:,}</span>
          <span class="gain"><small>Rescued</small>{pair['won']:,}</span>
          <span class="loss"><small>Lost</small>{pair['lost']:,}</span>
          {interval(pair, limit, digits=3)}
        </span>
      </summary>
      <div class="more">
        {table("Controlled receptions and starts", ["Policy", "Received", "Clean", "Quick", "Delayed", "Both plays"], totals)}
        <p>Clean passes avoid defender contact.
        Quick receptions take at most two seconds from the kick.
        Delayed starts begin after the opening.
        The last column includes the same {g['probeReceived']:,} first-play receptions for each policy.</p>
        {table("Motion compared with each alternative", ["Policy", "Starts changed", "Rescued", "Lost",
               "Change [95% interval] in pp"], comparisons)}
        <p>The passer got a second look on {g['available']:,} first plays.
        Mean squared error in predicting the next fast reaction was {g['mse']['motion']:.4f} for Motion,
        {g['mse']['outcomes']:.4f} for Outcomes and 0.2500 for Neutral.
        Lower is better.</p>
      </div>
    </details>"""


def examples(result, drawings):
    items = []
    for key, label in (("rescue", "Rescue"), ("loss", "Loss")):
        if not (example := result["examples"].get(key)):
            continue
        seed = example["first"] + 2 * example["round"] - 1
        history = example["history"]
        cells = []
        for i, r in enumerate(history):
            signal = {True: "Change", False: "Steady", None: "Unknown"}[r["observed"]]
            cells.append(f"""<li><small>Round {i + 1}</small>{signal}
              <div><i style="width:{r['pMotion'] * 100:.3f}%"></i></div>
              <strong>{r['pMotion']:.0%} fast</strong></li>""")
        row = history[-1]
        items.append(f"""<details open>
          <summary><strong>{label} / Seed {seed}</strong>
            <span>Round {len(history)} / Actual run {row['ticks'] * 50} ms</span></summary>
          <ol class="cues">{''.join(cells)}</ol>
          <p>Motion chose {row['motion'][0] * 100} ms and Neutral chose {row['neutral'][0] * 100} ms.</p>
          <div>{drawings.get(key, '')}</div>
        </details>""")
    if not items:
        return ""
    legend = """Shirts mark the opening.
    Dashed paths track #3 and #7, the white line follows the ball and a blue dot marks the first defender touch.""" if drawings else ""
    return f"""<section class="plays"><h2>What did the passer remember?</h2>
    <p>These are the first changed receptions of each kind against a persistent primary opponent.
    Each bar is the predicted chance of a fast response after that round's first play.
    The line marks 50%.
    Each estimate uses only the last four rounds, including unknowns.
    {legend}</p>
    <div class="panel">{''.join(items)}</div></section>"""


def render(result, drawings):
    groups = result["groups"]
    limits = [abs(x) for panel in groups.values() for g in panel.values() for x in g["versus"]["neutral"]["ci95"]]
    limit = max(1, ceil(1000 * max(limits))) / 1000
    rows = "".join(panel(label + " / " + name, groups[k][s], limit)
                   for s, name in SETTINGS.items() for k, label in PANELS.items())
    contrasts = [(name, estimate(v["reception"]), estimate(v["interaction"]), estimate(v["prediction"], True))
                 for k, name in PANELS.items() if (v := result["contrasts"][k])]
    phases = [(name + " / " + label, f"{v['n']:,}", estimate(v), estimate(v["cost"]))
              for k, name in PANELS.items() for key, label in (("before", "Before"), ("on", "At switch"), ("after", "After"))
              if (v := groups[k]["switching"]["phases"][key])]
    verdict = escape(result["decision"]) if "claim" in result else "Exploratory run. Confirmation remains separate."
    return document("Opponent history", f"""
  <div class="intro">
    <div><h1>Can #8 learn #3's habits?</h1>
      <p>After watching #3 on one pass, can #8 time the next one better?
      Each opponent plays eight rounds.
      A round starts with an immediate pass and ends with a fresh decision.</p></div>
    <div class="decision"><strong>Decision</strong><p>{verdict}</p>
      <small>{result['episodes']:,} paired episodes in each group.
      Reused openings count once in each comparison.</small></div>
  </div>
  <section>
    <h2>Motion vs Neutral</h2>
    <p>Motion compares #3's velocity at the start of each first play and 400 ms later.
    A change above 0.1 m/s suggests a fast reaction.
    A kick before the second look leaves the signal unknown.
    Neutral always assumes a 50% chance of a fast reaction.
    Both strategies use the same forecast and choose a start before #3 reacts on the next play.</p>
    <p>A rescue means only Motion got the ball to #7 under control within six seconds.
    A loss means only Neutral did.
    Expand a comparison for all six strategies.</p>
    <div class="panel">{rows}</div>
    <p>The dot shows the change in reception rate and the line shows the paired 95% interval.
    All plots span {-100*limit:.1f} to +{100*limit:.1f} percentage points (pp).
    Outcomes remembers first-play receptions.
    The live forecast can revise its start every 100 ms.</p>
  </section>
  {examples(result, drawings)}
  <section class="tests">
    <h2>Can the player use a real tendency?</h2>
    <p>A fast reaction means #3 stops the initial run before 400 ms.
    Persistent opponents react fast on 80% or 20% of plays in expectation.
    Independent opponents draw afresh with equal odds.
    Each comparison uses the same openings and random draws.</p>
    {table("Paired changes [95% interval]", ["Group", "Persistent (pp)", "Beyond independent (pp)",
           "Prediction error reduction"], contrasts)}
    <p>All six lower bounds must exceed zero.
    The first column of estimates measures reception gains against persistent opponents.
    The next subtracts the gain against independent opponents.
    The last measures how much Motion reduces squared probability error from 0.25 against persistent opponents.</p>
    <h2>What happens when the habit changes?</h2>
    <p>The switch happens between the two plays in round four, five or six.
    Cost is the advantage Motion gives up relative to the paired persistent opponent.
    Positive cost means switching hurt the player.</p>
    {table("Timing around the unannounced switch", ["Group / phase", "Decisions", "Motion vs Neutral (pp)",
           "Cost (pp)"], phases)}
  </section>
  <footer>Seeds {result['first']} through {result['first'] + 16 * result['episodes'] - 1}.
  The primary group uses 100, 300, 500 and 700 ms runs.
  The second uses 50 through 750 ms in 100 ms steps.
  Neither group appeared in practice.
  Estimates weight each episode equally.
  The drill assumes exact velocity observations and only two possible tendencies.
  It does not measure human vision or match performance.</footer>""", css=CSS + """
.cues { list-style:none; display:grid; grid-template-columns:repeat(auto-fit,minmax(94px,1fr)); gap:10px; padding:0 22px; margin:0 }
.cues li { padding:8px; background:var(--bg); border-radius:7px; font-size:14px }
.cues div { position:relative; height:6px; background:var(--line); margin:9px 0 }
.cues div::after { content:""; position:absolute; left:50%; top:-3px; height:12px; width:1px; background:var(--text) }
.cues i { display:block; height:100%; background:var(--blue) }
.plays details>p { margin:12px 22px }
.tests h2:not(:first-child) { margin-top:28px }
@media(max-width:760px) {
  .tests tr,.more tr { grid-template-columns:1fr }
  .cues { padding:0 12px }
}
""")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("summary", nargs="?", type=Path, default=HERE / "results/summary.json")
    parser.add_argument("--with-plays", action="store_true", help="Verify and draw the first rescue and loss")
    parser.add_argument("--out", type=Path, default=Path("artifacts/stopping/opponent-history/report.html"))
    args = parser.parse_args()
    if args.out.suffix.lower() != ".html":
        parser.error("Choose an .html output path")
    raw = args.summary.read_bytes()
    drawings = json.loads(simulate(HERE / "plays.ts", raw=raw)) if args.with_plays else {}
    page = render(json.loads(raw), drawings)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(page, encoding="utf-8")
    print(args.out)
