"""Show the effect of remembering earlier attempts in an offline report."""
import argparse
import json
import sys
from html import escape
from math import ceil
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from analysis import REFERENCE
from opening_report import CSS
from experiments.report import document, interval, points, simulate, table

PANELS = {"intermediate": "Primary", "odd": "Second"}
POLICIES = dict(neutral="Neutral", before="Before", through="Through", immediate="Immediate",
                wait="Fixed 100 ms", forecast="Live forecast")


def estimate(pair, probability=False):
    def value(x):
        return f"{x:+.4f}" if probability else points(x, 3)

    low, high = pair["ci95"]
    return f"{value(pair['delta'])} [{value(low)}, {value(high)}]"


def panel(label, group, limit):
    scores = group["scores"]
    entries = []
    comparisons = []
    for name, ref in REFERENCE.items():
        pairs = group["versus"][name]
        pair = pairs[ref]
        entries.append(f"""<span class="entry">
          <span><small>{POLICIES[name]} vs {POLICIES[ref]}</small>{pair['changed']:,} starts differ</span>
          <span class="gain"><small>Rescued</small>{pair['won']:,}</span>
          <span class="loss"><small>Lost</small>{pair['lost']:,}</span>
          {interval(pair, limit, digits=3)}
        </span>""")
        comparisons.extend((f"{POLICIES[name]} vs {POLICIES[k]}", f"{p['changed']:,}", f"{p['won']:,}",
                            f"{p['lost']:,}", estimate(p)) for k, p in pairs.items())
    totals = [[strategy, *(f"{scores[k][s]:,}" for s in ("received", "clean", "quick", "delayed"))]
              for k, strategy in POLICIES.items()]
    cues, errors = group["available"], group["mse"]
    return f"""<details>
      <summary class="split">
        <span><strong>{label}</strong><small>{group['n']:,} passes</small></span>
        <span>{''.join(entries)}</span>
      </summary>
      <div class="more">
        {table("What happened to the ball?", ["Policy", "Received", "Clean", "Quick", "Delayed"], totals)}
        <p>Clean means no defender touch.
        Quick means #7 received within two seconds of the kick.
        Delayed means #8 began the approach after the opening.</p>
        {table("Matched decisions", ["Pair", "Starts changed", "Rescued", "Lost", "Change in pp [95% interval]"], comparisons)}
        <p>Before saw {cues['before']:,} usable signals.
        Through saw {cues['through']:,}, including {cues['postContact']:,} after contact on its own passes.
        Mean squared prediction error was {errors['before']:.4f} for Before, {errors['through']:.4f} for Through
        and {errors['neutral']:.4f} for Neutral.
        Lower is better.</p>
      </div>
    </details>"""


def example(name, ref, key, saved, drawings):
    seed = saved["first"] + saved["attempt"] - 1
    past, row = saved["history"][:-1], saved["history"][-1]
    cells = []
    for i, prev in enumerate(past[-4:], start=max(1, len(past) - 3)):
        def signal(policy):
            value = prev["observed" + policy.capitalize()]
            word = {True: "Changed", False: "Steady", None: "Unknown"}[value]
            return word + (" after touch" if policy == "through" and prev["postContact"] else "")

        other = f"<span>Through / {signal('through')}</span>" if name == "through" else ""
        cells.append(f"<li><small>Pass {i}</small><span>Before / {signal('before')}</span>{other}</li>")

    def estimate_for(policy):
        p = .5 if policy == "neutral" else row["p" + policy.capitalize()]
        return (f"{POLICIES[policy]} estimated a {p:.1%} chance of an early reaction "
                f"and started at {row[policy][0] * 100} ms.")

    return f"""<details{' open' if name == 'before' else ''}>
      <summary><strong>{POLICIES[name]} vs {POLICIES[ref]} / {key.capitalize()}</strong>
        <span>Seed {seed} / Pass {saved['attempt']}</span></summary>
      <ol start="{max(1, len(past) - 3)}">{''.join(cells)}</ol>
      <p>{estimate_for(ref)}
      {estimate_for(name)}
      The defender's initial run lasted {row['ticks'] * 50} ms.</p>
      <div>{drawings.get(name + '-' + key, '')}</div>
    </details>"""


def render(result, drawings):
    groups = result["groups"]
    extent = max(abs(x) for panel_data in groups.values() for g in panel_data.values()
                 for name, ref in REFERENCE.items() for x in g["versus"][name][ref]["ci95"])
    limit = max(1, ceil(1000 * extent)) / 1000
    rows = "".join(panel(label + " / " + setting, groups[p][setting], limit)
                   for setting in ("persistent", "switching", "independent") for p, label in PANELS.items())
    contrasts = [(f"{label} / {POLICIES[name]} vs {POLICIES[ref]}", estimate(d["reception"]),
                  estimate(d["interaction"]), estimate(d["prediction"], True))
                 for name, ref in REFERENCE.items() for p, label in PANELS.items()
                 if (d := result["contrasts"][name][p])]
    switches = [(label + " / " + phase, f"{d['n']:,}",
                 *(estimate(d["versus"][name][ref]) for name, ref in REFERENCE.items()))
                for p, label in PANELS.items() for k, phase in (("on", "At switch"), ("after", "Next four"))
                if (d := groups[p]["switching"]["phases"][k])]
    examples = "".join(example(name, ref, key, saved, drawings) for name, ref in REFERENCE.items()
                       for key in ("rescue", "loss") if (saved := result["examples"][name].get(key)))
    legend = """Shirts mark starting positions.
    Dashed lines show the paths of #3 and #7.
    White traces the ball, with a blue dot at the first defender touch.""" if drawings else ""
    verdict = escape(result["decision"]) if "claim" in result else "Exploratory run. Confirmation remains separate."
    counts = [(label, *(f"{g['scores'][k]['received']:,}" for k in POLICIES))
              for p, label in PANELS.items() if (g := groups[p]["persistent"])]
    return document("Ordinary passes", f"""
  <div class="intro">
    <div><h1>Can #8 learn from each pass?</h1>
      <p>Each passer plays sixteen times against an unfamiliar defender.
      Every pass counts, including the first.
      Each player can remember only its own last four attempts.</p></div>
    <div class="decision"><strong>Result against persistent opponents</strong><p>{verdict}</p>
      <small>We compared {result['episodes']:,} paired episodes.
      This 2v1 drill assumes exact velocities and two possible habits.</small></div>
  </div>
  <section>
    <h2>When the opponent keeps a habit</h2>
    <p>Neutral always gives #3 a 50% chance of reacting early.
    Before checks for a change in velocity between the start and 400 ms, provided nobody has touched the ball.
    Through keeps watching even after a touch.
    All three choose at the opening using the same forecast.
    The live forecast can reconsider every 100 ms.</p>
    {table("Passes controlled by #7 within six seconds", ["Group", *POLICIES.values()], counts)}
    <p>Persistent opponents have either a 20% or an 80% chance of reacting early.
    Switching opponents reverse that tendency once.
    Independent opponents have even odds every time.</p>
  </section>
  <section>
    <h2>Which starts made a difference?</h2>
    <p>A rescue means only the first player in a comparison succeeded.
    A loss means only the second succeeded.
    Expand a group for the six strategies, observation counts and errors.</p>
    <div class="panel">{rows}</div>
    <p>Dots show changes in reception rate.
    Lines show paired 95% intervals in percentage points (pp).
    The shared scale runs from {-100*limit:.1f} to +{100*limit:.1f} pp.</p>
  </section>
  <section class="plays">
    <h2>What could the passer remember?</h2>
    <p>These are the first rescues and losses against a persistent primary opponent.
    Only earlier sightings enter the estimate for this pass.
    A velocity change above 0.1 m/s suggests a fast reaction.
    A missing sighting still uses one place in memory.
    {legend}</p>
    <div class="panel">{examples}</div>
  </section>
  <section>
    <h2>Does the signal predict a habit?</h2>
    <p>All three lower bounds must exceed zero for both groups.
    Only if Before passes all six checks do we test Through.
    Additional comparisons are descriptive.</p>
    {table("Paired differences [95% interval]", ["Group and comparison", "Persistent (pp)",
           "Beyond independent (pp)", "Prediction error reduction"], contrasts)}
    <p>The second estimate subtracts the gain against independent opponents.
    The third measures the reduction in squared error when predicting a fast response against persistent opponents.
    A fast response ends the initial run before 400 ms.</p>
  </section>
  <section>
    <h2>What if the opponent changes?</h2>
    <p>The tendency reverses without warning before pass eight, ten or twelve.</p>
    {table("Changes in reception rate [95% interval]", ["Group and phase", "Passes",
           "Before vs Neutral (pp)", "Through vs Before (pp)"], switches)}
  </section>
  <footer>Seeds {result['first']} through {result['first'] + 16 * result['episodes'] - 1}.
  The primary group uses runs of 100, 300, 500 and 700 ms.
  The second uses 50 to 750 ms in 100 ms steps.
  Neither appeared in training.
  The six conditions share openings and draws.
  Each episode counts once in each estimate.</footer>""", css=CSS + """
.plays ol { list-style:none; display:grid; grid-template-columns:repeat(auto-fit,minmax(196px,1fr)); gap:8px; margin:0; padding:0 22px }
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
    parser.add_argument("--out", type=Path, default=Path("artifacts/stopping/ordinary-passes/report.html"))
    args = parser.parse_args()
    if args.out.suffix.lower() != ".html":
        parser.error("Choose an .html output path")
    raw = args.summary.read_bytes()
    drawings = json.loads(simulate(HERE / "plays.ts", raw=raw)) if args.with_plays else {}
    page = render(json.loads(raw), drawings)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(page, encoding="utf-8")
    print(args.out)
