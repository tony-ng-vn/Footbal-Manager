"""Show the effect of adding 50 ms starts to the same player's opening plan."""
import argparse
import hashlib
import json
import sys
from collections import Counter
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from opening_report import CSS, differences, panels
from experiments.report import document, simulate, table

GROUPS = {"intermediate": "Primary unfamiliar", "odd": "Second unfamiliar", "familiar": "Familiar reference"}
POLICIES = {"fine": "Fine", "masked": "Masked", "coarse": "Coarse", "immediate": "Immediate",
            "wait": "Fixed 100 ms", "forecast": "Forecast"}


def new_starts(actions, result):
    canonical = json.dumps(actions, sort_keys=True, separators=(",", ":"), allow_nan=False)
    if hashlib.sha256(canonical.encode()).hexdigest() != result["choices"]:
        raise ValueError("Saved starts do not belong to this result")
    a, b = actions["opening"]["fine"], actions["opening"]["masked"]
    group = result["groups"]["intermediate"]
    counts = Counter(i for i in a if i % 2)
    earlier = sum(i < j for i, j in zip(a, b))
    later = sum(i > j for i, j in zip(a, b))
    delayed = sum(i > j == 0 for i, j in zip(a, b))
    if (len(a) != group["n"] or len(b) != len(a) or any(j % 2 for j in b)
            or sum(counts.values()) != earlier + later or earlier + later != group["versus"]["masked"]["changed"]):
        raise ValueError("Expected all and only the new starts to change the timing")
    bars = "".join(f"""
      <li><span>{50 * tick} ms</span>
        <span class="track"><i style="width:{100 * n / max(counts.values()):.3f}%"></i></span>
        <strong>{n:,}</strong></li>""" for tick, n in sorted(counts.items()))
    return f"""<section>
    <h2>When did the extra starts matter?</h2>
    <p>Fine chose an extra start on {earlier + later:,} of {len(a):,} openings.
    The passer moved earlier on {earlier:,} and later on {later:,}.
    In {delayed:,} cases, the extra option replaced an immediate start.</p>
    <ul class="delays" aria-label="Openings by newly chosen approach time">{bars}</ul>
    <p>The player commits before seeing a reaction.
    Each opening has the same choice in all three groups and is counted once here.</p>
  </section>"""


def render(result, choices, plays):
    groups = result["groups"]
    primary = groups["intermediate"]["versus"]["immediate"]
    return document("Finer starts", f"""
  <div class="intro">
    <div><h1>A choice every 50 ms</h1>
      <p>Does a finer choice of start time help #8 complete more passes?
      Fine and Masked see the same opening and predict the same pass outcomes.
      Masked can choose only the original starts, 100 ms apart.</p></div>
    <div class="decision"><strong>Decision</strong>
      <p>{escape(result["decision"])}</p>
      <small>A consistent gain needs a positive lower bound and exact p below 0.05
      in the primary unfamiliar group and again in the second.</small></div>
  </div>
  <section>
    <h2>Fine vs Masked</h2>
    <p>A reception means #7 controlled #8's pass within six seconds of the opening.
    A rescue means only Fine succeeded.
    A loss means only Masked succeeded.
    Expand a group to inspect each policy and defender run.</p>
    {panels(groups, GROUPS, POLICIES, "fine", "masked", "the opening")}
  </section>
  {new_starts(choices, result)}
  <section class="changes">
    <h2>Which passes changed?</h2>
    <p>A clean pass avoids defender contact.
    A quick reception takes at most two seconds from the kick.
    Some passes satisfy both conditions.</p>
    {table("Net receptions with Fine", ["Group", "Clean vs Masked", "Quick vs Masked",
           "Total vs immediate", "Total vs forecast"], [differences(label, groups[k], "masked") for k, label in GROUPS.items()])}
    <p>Against an immediate start in the primary group, Fine rescued {primary["won"]:,} receptions and lost {primary["lost"]:,}.
    Coarse was trained separately on the original eleven starts.
    The live forecast can revise its plan every 100 ms.</p>
  </section>
  {plays}
  <footer>Every method can start immediately.
  The groups share openings and are never pooled.
  The familiar group and comparisons with other policies are descriptive.
  The finer grid is available only in this research drill.</footer>
""", css=CSS + """
.delays { padding:0; margin:1rem 0; list-style:none; font-variant-numeric:tabular-nums }
.delays li { display:grid; grid-template-columns:5rem 1fr 4rem; gap:12px; align-items:center; padding:5px 0 }
.delays li strong { text-align:right }
.track { height:8px; background:#233d34; border-radius:5px; overflow:hidden }
.track i { display:block; height:100%; min-width:2px; background:var(--lime); border-radius:5px }
""")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("summary", type=Path, nargs="?", default=HERE / "results/summary.json")
    parser.add_argument("--with-plays", action="store_true", help="Replay saved matched examples with Node 24")
    parser.add_argument("--out", type=Path, default=Path("artifacts/stopping/finer-starts/report.html"))
    args = parser.parse_args()
    if args.out.suffix.lower() != ".html":
        parser.error("Choose an .html output path")
    raw = args.summary.read_bytes()
    choices = json.loads(args.summary.with_name("choices.json").read_bytes())
    plays = simulate(HERE / "plays.ts", raw=raw) if args.with_plays else ""
    page = render(json.loads(raw), choices, plays)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(page, encoding="utf-8")
    print(args.out)
