"""Render the saved lead-in study offline. Optional pitch diagrams need Node 24 or newer."""
import argparse
import json
import sys
from html import escape
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from opening_report import CSS, differences, panels
from experiments.report import document, simulate, table

GROUPS = {"intermediate": "Primary unfamiliar", "odd": "Second unfamiliar",
          "familiar": "Familiar reference", "braking": "Earlier screening"}
POLICIES = {"early": "Early", "position": "Position", "recent": "Recent", "velocity": "Velocity",
            "immediate": "Immediate", "wait": "Fixed 100 ms", "forecast": "Forecast"}


def render(result, sensors, plays=""):
    groups = result["groups"]
    primary = groups["intermediate"]["versus"]["immediate"]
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
    {panels(groups, GROUPS, POLICIES, "early", "position", "release")}
  </section>
  <section class="changes">
    <h2>Which passes changed?</h2>
    <p>Clean passes avoid defender contact.
    Quick receptions occur within two seconds of the kick.
    A pass can count in both.</p>
    {table("Net receptions with Early", ["Group", "Clean vs Position", "Quick vs Position",
           "Total vs immediate", "Total vs forecast"], [differences(label, groups[key], "position") for key, label in GROUPS.items()])}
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
""", css=CSS)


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
