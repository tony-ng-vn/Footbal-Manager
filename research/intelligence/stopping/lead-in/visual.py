"""Render the saved lead-in study offline. Optional pitch diagrams need Node 24 or newer."""
import argparse
import json
import sys
from html import escape
from math import ceil
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))
from experiments.report import document, interval, simulate, table

GROUPS = {"intermediate": "Primary unfamiliar", "odd": "Second unfamiliar",
          "familiar": "Familiar reference", "braking": "Earlier screening"}
POLICIES = {"early": "Early", "position": "Position", "recent": "Recent", "velocity": "Velocity",
            "immediate": "Immediate", "wait": "Fixed 100 ms", "forecast": "Forecast"}


def panel(label, group, limit):
    pair = group["versus"]["position"]
    scores = group["scores"]
    p = f"{pair['p']:.4g}" if pair["won"] + pair["lost"] else "n/a"
    counts = ("received", "clean", "quick", "delayed", "won", "lost")
    policies = [[name, *(f"{scores[key][k]:,}" for k in counts)] for key, name in POLICIES.items()]
    runs = [[f"{r['ms']} ms", r["n"], r["changed"], r["won"], r["lost"], r["cleanWon"], r["cleanLost"]]
            for r in group["runs"]]
    examples = [[name, e["seed"], e["runMs"], e["positionMs"], e["earlyMs"]]
                for key, name in (("won", "Rescue"), ("lost", "Loss"), ("cleanLost", "Clean loss"))
                if (e := group["examples"][key])]
    first = group["first"]
    return f"""
    <details>
      <summary class="split">
        <span><strong>{label}</strong>
          <small>{pair['changed']:,} of {group['n']:,} starts differ</small></span>
        <span class="entry">
          <span><small>Early / Position</small>{scores['early']['received']:,} / {scores['position']['received']:,}</span>
          <span><small>Rescued / lost</small><span class="gain">{pair['won']:,}</span> / <span class="loss">{pair['lost']:,}</span></span>
          <span><small>Exact p</small>{p}</span>
          {interval(pair, limit, digits=3)}
        </span>
      </summary>
      <div class="more">
        {table(f"Policies on seeds {first} to {first + group['n'] - 1}",
               ["Policy", "Total", "Clean", "Quick", "Delayed", "Rescued", "Lost"], policies)}
        <p>Delayed means the approach started after release.
        In this table, rescues and losses compare each policy with starting immediately.</p>
        {table("Early vs Position by end of the defender's run",
               ["Run ends", "Plays", "Starts changed", "Rescued", "Lost", "Clean gains", "Clean losses"], runs)}
        {table("First examples in seed order", ["Result", "Seed", "Run ends (ms)", "Position (ms)", "Early (ms)"], examples) if examples else ""}
      </div>
    </details>"""


def differences(label, group):
    def net(metric, reference):
        pair = group[metric][reference]
        delta = pair["won"] - pair["lost"]
        return f"{delta:+,}" if delta else "0"

    return (label, net("clean", "position"), net("quick", "position"),
            net("versus", "immediate"), net("versus", "forecast"))


def render(result, sensors, plays=""):
    groups = result["groups"]
    primary = groups["intermediate"]["versus"]["immediate"]
    pairs = [groups[key]["versus"]["position"] for key in GROUPS]
    extent = max(abs(v) for pair in pairs for v in (pair["ci95"] or [pair["delta"]]))
    limit = max(1, ceil(1000 * extent)) / 1000
    errors = []
    for key, label in (("coasting", "Coasting"), ("braking", "Earlier screening")):
        for policy in ("early", "recent"):
            means = [f"{sensors[key][cm][policy]['mean']:.3f}" for cm in ("0", "5", "10", "20")]
            errors.append([f"{label} / {POLICIES[policy]}", *means])
    return document("Before release", f"""
  <div class="intro">
    <div><h1>Reading the run</h1>
      <p>Can #8 time a pass better by remembering where the defender was?
      Position sees #3 at release (0 ms).
      Early also remembers #3 at -200 ms.
      Both can start immediately.</p></div>
    <div class="decision"><strong>Decision</strong>
      <p>{escape(result['decision'])}</p>
      <small>A gain requires a positive lower bound and an exact p below 0.05 in the primary group.
      A consistent gain must meet both tests again in the second unfamiliar group.</small></div>
  </div>
  <section>
    <h2>Early vs Position</h2>
    <p>Total receptions count passes that #7 controls within six seconds of release.
    A rescue means only Early completed the pass.
    A loss means only Position succeeded.
    Expand a group for the individual policies and defender runs.</p>
    <div class="panel">{''.join(panel(label, groups[key], limit) for key, label in GROUPS.items())}</div>
    <p>Dots show the reception rate change in percentage points (pp).
    Lines show approximate paired 95% intervals for fixed models.
    All groups share a scale from {-100*limit:.1f} to +{100*limit:.1f} pp.
    The two-sided sign test compares rescues with losses.</p>
  </section>
  <section class="changes">
    <h2>Which passes changed?</h2>
    <p>Clean passes avoid defender contact.
    Quick receptions occur within two seconds of the kick.
    A pass can count in both.</p>
    {table("Net receptions with Early", ["Group", "Clean vs Position", "Quick vs Position",
           "Total vs immediate", "Total vs forecast"], [differences(label, groups[key]) for key, label in GROUPS.items()])}
    <p>Against an immediate start in the primary group, Early rescued {primary['won']:,} passes and lost {primary['lost']:,}.
    The forecast sees exact velocities and can revise its plan.
    The four learned policies commit at release to one start from 0 to 1,000 ms in 100 ms steps.</p>
  </section>
  {plays}
  <section class="errors">
    <h2>Estimating defender motion</h2>
    <p>Early uses displacement over 200 ms and Recent over 100 ms.
    Position supplies zero velocity and Velocity uses the exact value at release.
    Each defender coordinate is rounded to the nearest 10 cm before subtraction, with ties going to even grid points.</p>
    {table("Mean velocity error on development openings (m/s)", ["Motion / policy", "Exact positions",
           "5 cm", "10 cm (used)", "20 cm"], errors)}
    <p>With zero velocity, Position averages {sensors['coasting']['10']['position']['mean']:.3f} m/s of error while coasting
    and {sensors['braking']['10']['position']['mean']:.3f} m/s with earlier screening.
    The grid tests an assumption about precision.
    It does not measure human vision.</p>
  </section>
  <footer>The neutral 200 ms lead-in ends at release, when a new six-second clock starts.
  Every policy uses that same clock.
  Compared with an uninterrupted replay, a borderline control can fall on a different tick or change hands.
  In the first three groups the defender coasts until release.
  Negative run times mean screening began earlier, changing both the starting geometry and the reliability of the estimate.
  The groups share seeds and are never pooled.
  Only the two unfamiliar groups test the main claim.</footer>
""", css="""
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
""")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("summary", type=Path, nargs="?", default=HERE / "results/summary.json")
    parser.add_argument("--sensors", type=Path, help="Defaults to sensors.json beside the summary")
    parser.add_argument("--with-plays", action="store_true", help="Replay saved matched examples locally")
    parser.add_argument("--out", type=Path, default=Path("artifacts/stopping/lead-in/report.html"))
    args = parser.parse_args()
    if args.out.suffix.lower() != ".html":
        parser.error("Choose an .html output path")
    raw = args.summary.read_bytes()
    sensors = json.loads((args.sensors or args.summary.with_name("sensors.json")).read_bytes())
    plays = simulate(HERE / "plays.ts", raw=raw) if args.with_plays else ""
    page = render(json.loads(raw), sensors, plays)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(page, encoding="utf-8")
    print(args.out)
