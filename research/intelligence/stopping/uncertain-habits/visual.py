"""Show how much the passer gains or loses by allowing for no habit."""
import argparse
import json
import sys
from math import ceil
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from opening_report import CSS
from experiments.report import document, interval, points, simulate, table

PANELS = {"intermediate": "Primary", "odd": "Second"}
CHECKS = {"independent": "before", "persistent": "neutral"}
POLICIES = dict(mixed="Mixed", before="Before", neutral="Neutral", half="Half",
                immediate="Immediate", wait="Wait 100 ms", forecast="Live forecast")


def estimate(pair):
    low, high = pair["ci95"]
    # Keep the sign visible when an interval nearly touches zero.
    digits = 4 if any(0 < abs(x) < .000005 for x in (low, high)) else 3
    return f"{points(pair['delta'], 3)} [{points(low, digits)}, {points(high, digits)}]"


def panel(label, group, ref, limit):
    n, pairs = group["n"], group["versus"]["mixed"]
    pair = pairs[ref]
    name = POLICIES[ref]
    scores = group["scores"]
    totals = [(strategy, *(f"{scores[k][key]:,}" for key in ("received", "clean", "quick", "delayed")))
              for k, strategy in POLICIES.items()]
    comparisons = [(POLICIES[k], f"{a['changed']:,}", f"{a['won']:,}", f"{a['lost']:,}", estimate(a))
                   for k, a in pairs.items()]
    evidence = [(POLICIES[k], f"{n-group['available'][k]:,}", f"{group['updated'][k]:,}",
                 f"{group['mse'][k]:.5f}") for k in ("mixed", "before", "half")]
    return f"""<details>
      <summary class="split">
        <span><strong>{label}</strong><small>{n:,} attempts</small></span>
        <span class="entry">
          <span><small>Mixed vs {name}</small>{pair['changed']:,} starts differ</span>
          <span class="gain"><small>Rescued</small>{pair['won']:,}</span>
          <span class="loss"><small>Lost</small>{pair['lost']:,}</span>
          {interval(pair, limit, digits=3)}
        </span>
      </summary>
      <div class="more">
        {table("What happened to the ball?", ["Policy", "Received", "Clean", "Quick", "Delayed"], totals)}
        <p>Clean passes had no defender touch.
        Quick passes reached control within two seconds of the kick.
        Delayed counts approaches beginning after the opening.</p>
        {table("Mixed compared with each alternative",
               ["Alternative", "Starts changed", "Rescued", "Lost", "Change in pp [95% interval]"], comparisons)}
        {table("How well did the earlier sightings predict a fast response?",
               ["Policy", "Missing sightings", "Predictions away from 50%", "Mean squared error"], evidence)}
        <p>A response before 400 ms counts as fast.
        Lower error is better.
        Neutral always scores 0.25000.</p>
      </div>
    </details>"""


def example(setting, ref, kind, saved, drawings):
    seed = int(saved["first"]) + int(saved["attempt"]) - 1
    past, row = saved["history"][:-1], saved["history"][-1]
    first = max(1, len(past) - 3)
    signals = {True: "Changed", False: "Steady", None: "Unknown"}
    cells = []
    for i, prev in enumerate(past[-4:], first):
        cue = signals[prev["cue"]["mixed"]]
        before = f"<span>Before / {signals[prev['observedBefore']]}</span>" if ref == "before" else ""
        cells.append(f"<li><small>Pass {i}</small><span>Mixed / {cue}</span>{before}</li>")
    p = .5 if ref == "neutral" else row["pBefore"]
    name = POLICIES[ref]
    play = drawings[setting + "-" + kind] if drawings else ""
    return f"""<details{' open' if kind == 'rescue' else ''}>
      <summary><strong>{setting.capitalize()} / {kind.capitalize()}</strong>
        <span>Seed {seed} / Pass {int(saved["attempt"])}</span></summary>
      <ol start="{first}">{''.join(cells)}</ol>
      <p>{name} estimated a {p:.1%} chance of a fast reaction and started at {row[ref][0] * 100:d} ms.
      Mixed estimated {row['probability']['mixed']:.1%} and started at {row['mixed'][0] * 100:d} ms.
      The defender reacted after {row['ticks'] * 50:d} ms.</p>
      {f'<div>{play}</div>' if play else ''}
    </details>"""


def render(result, drawings):
    groups = result["groups"]
    references = {**CHECKS, "switching": "before"}
    extent = max(abs(v) for panel_data in groups.values() for key, ref in references.items()
                 for v in panel_data[key]["versus"]["mixed"][ref]["ci95"])
    limit = max(1, ceil(1000 * extent)) / 1000
    rows = "".join(panel(f"{label} / {key}", groups[k][key], ref, limit)
                   for key, ref in references.items() for k, label in PANELS.items())
    tests = []
    for key, ref in CHECKS.items():
        for k, label in PANELS.items():
            group = groups[k][key]
            pair = group["versus"]["mixed"][ref]
            tests.append((f"{label} / {key}", POLICIES[ref], f"{group['scores'][ref]['received']:,}",
                          f"{group['scores']['mixed']['received']:,}", f"{pair['won']-pair['lost']:+,}", estimate(pair)))
    controls = [(f"{label} / {key}", *(estimate(g["versus"]["mixed"][ref])
                 for ref in ("neutral", "before", "half", "immediate")))
                for key in CHECKS for k, label in PANELS.items() if (g := groups[k][key])]
    switches = [(label + " / " + phase, f"{d['n']:,}",
                 *(estimate(d["versus"]["mixed"][ref]) for ref in ("neutral", "before", "half")))
                for k, label in PANELS.items() for code, phase in (("on", "At switch"), ("after", "Next four"))
                if (d := groups[k]["switching"]["phases"][code])]
    plays = "".join(example(key, ref, kind, saved, drawings) for key, ref in CHECKS.items()
                    for kind in ("rescue", "loss") if (saved := result["examples"][key].get(kind)))
    legend = """Shirts mark starting positions.
    Dashed lines show #3 and #7.
    White traces the ball.
    A blue dot marks the first defender touch.""" if drawings else ""
    verdict = "Exploratory run. This is outside confirmation."
    if "claim" in result:
        verdict = ("Mixed beat Before against unpredictable defenders and beat Neutral against "
                   "predictable ones in both groups." if result["passed"] else
                   "At least one interval reached zero or below, so the test did not establish both benefits.")
    count = 16 * result["episodes"]
    return document("Uncertain habits", f"""
  <div class="intro">
    <div><h1>Does #3 have a pattern?</h1>
      <p>How much should #8 trust a pattern in the last four attempts?
      We let the passer consider that the defender may be equally likely to react early or late.</p></div>
    <div class="decision"><strong>Two unfamiliar groups</strong>
      <p>{verdict}</p>
      <small>Each condition has {count:,} attempts across {result['episodes']:,} paired episodes.
      This 2v1 drill uses exact velocities.
      It cannot establish whether #8 recognizes opponent types.</small></div>
  </div>
  <section>
    <h2>Four checks on the same openings</h2>
    <p>Neutral always gives #3 even odds of reacting early.
    Before assumes the chances are 20% or 80% and updates its estimate after each attempt.
    Mixed gives half its initial weight to a third possibility, even odds on every play.</p>
    <p>Against independent reactions, does Mixed lose fewer passes than Before?
    When the chance of reacting early stays at 20% or 80%, can Mixed still beat Neutral?
    All four lower bounds must exceed zero.</p>
    {table("Passes controlled by #7 within six seconds",
           ["Group", "Reference", "Reference total", "Mixed", "Net passes", "Change in pp [95% interval]"], tests)}
    <p>Each change is in percentage points (pp).
    We compute uncertainty across episodes, keeping all sixteen attempts together.</p>
  </section>
  <section>
    <h2>Would half the weight work as well?</h2>
    <p>Half applies the Before rule to its own sightings, then moves the estimate halfway toward 50%.
    This matches the first update of Mixed.
    Mixed can change the weight on later attempts.
    Every comparison below is descriptive.</p>
    {table("Mixed minus each alternative in pp [95% interval]",
           ["Group", "Neutral", "Before", "Half", "Immediate"], controls)}
    <p>Check Neutral for the cost of using history and Immediate for the cost of delaying.
    Immediate starts at once.
    Wait starts after 100 ms.
    The live forecast can reconsider every 100 ms.
    The four other strategies choose once at the opening.</p>
  </section>
  <section>
    <h2>Which passes changed?</h2>
    <p>A rescue means only Mixed succeeded.
    A loss means only the reference did.
    Open a row for the seven strategies, changed starts, missing sightings and prediction errors.</p>
    <div class="panel">{rows}</div>
    <p>Dots show changes in reception rate.
    Lines show paired 95% intervals on a shared scale from {-100*limit:.1f} to +{100*limit:.1f} pp.</p>
  </section>
  <section class="plays">
    <h2>What did #8 see?</h2>
    <p>These are the first rescues and losses in the primary group.
    Each passer remembers its own previous four attempts at most.
    A change in defender velocity above 0.1 m/s in the first 400 ms suggests a fast reaction.
    A missed view or any touch by that time makes the observation unknown.
    {legend}</p>
    <div class="panel">{plays}</div>
  </section>
  <section>
    <h2>What happens after a switch?</h2>
    <p>The defender reverses its usual tendency before pass eight, ten or twelve without warning.</p>
    {table("Mixed minus each alternative in pp [95% interval]",
           ["Group and phase", "Attempts", "Neutral", "Before", "Half"], switches)}
  </section>
  <footer>Opening seeds {result['first']:d} through {result['first'] + count - 1:d}.
  The primary group uses response times of 100, 300, 500 and 700 ms.
  The second uses 50 to 750 ms in 100 ms steps.
  Neither set appeared in training.
  Both sets appeared in earlier experiments.
  The six conditions share openings and draws.</footer>""", css=CSS + """
.intro h1 { text-wrap:balance }
.plays ol { list-style:none; display:grid; grid-template-columns:repeat(auto-fit,minmax(180px,1fr)); gap:8px; margin:0; padding:0 22px }
.plays li { display:grid; background:var(--bg); padding:10px; border-radius:8px; font-size:14px }
.plays li small { color:var(--blue) }
.plays details>p { margin:12px 22px }
@media(max-width:760px) {
  tr { grid-template-columns:1fr }
  .plays ol { padding:0 12px }
}
""")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("summary", nargs="?", type=Path, default=HERE / "results/summary.json")
    parser.add_argument("--with-plays", action="store_true", help="Verify and draw the first rescues and losses")
    parser.add_argument("--out", type=Path, default=Path("artifacts/stopping/uncertain-habits/report.html"))
    args = parser.parse_args()
    if args.out.suffix.lower() != ".html":
        parser.error("Choose an .html output path")
    raw = args.summary.read_bytes()
    drawings = json.loads(simulate(HERE / "plays.ts", raw=raw)) if args.with_plays else {}
    page = render(json.loads(raw), drawings)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(page, encoding="utf-8")
    print(args.out)
