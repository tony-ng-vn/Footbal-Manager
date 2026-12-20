"""Create the standalone 3v3 report from measurements, after scoring finishes."""
import argparse
import json
import sys
from html import escape
from math import ceil
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))
from experiments.report import document, interval, points, table

LABELS = dict(higher="Higher screen", deeper="Deeper screen")
POLICIES = dict(remember="Remember", current="Current", go="Start now", delay="Wait 50 ms")


def panel(label, group, limit):
    by_policy = []
    for name, strategy in POLICIES.items():
        counts = group["scores"][name]
        other = group["n"] - counts["noStrike"] - counts["otherStrike"] - counts["direct"]
        by_policy.append([strategy, *(f"{v:,}" for v in (counts["waits"], counts["noStrike"], counts["otherStrike"],
                          other, counts["direct"], counts["rescued"], counts["lost"]))])
    cuts = []
    for name, subset in (("All", group), ("Rival out of sight", group["old"]), ("Under pressure", group["pressure"])):
        cuts.append([name, *(f"{v:,}" for v in (subset["n"], subset["different"], subset["possible"],
                     subset["won"], subset["lost"], subset["scores"]["remember"]["direct"],
                     subset["scores"]["current"]["direct"]))])
    delta = group["won"] - group["lost"]
    bounds = "No change in direct outcomes. The sample cannot resolve a difference."
    if group["openingsChanged"]:
        a, b = group["bootstrap95"]
        bounds = (f'{group["openingsChanged"]:,} openings had at least one change in reception.\n'
                  f'The bootstrap 95% interval was [{points(a, 3)}, {points(b, 3)}] percentage points.')
    return f"""<details>
    <summary class="split">
      <span><strong>{label}</strong><small>{group["n"]:,} decisions</small></span>
      <span class="entry">
        <span><small>Net receptions</small>{f"{delta:+,}" if delta else "0"}</span>
        <span class="gain"><small>Rescued</small>{group["won"]:,}</span>
        <span class="loss"><small>Lost</small>{group["lost"]:,}</span>
        {interval(dict(group, delta=group["rate"]), limit, digits=3)}
      </span>
    </summary>
    <div class="more">
      <p>{bounds}</p>
      {table("What happened to each opportunity?",
             ["Choice", "Waited", "No strike", "Other strike", "Other pass", "Direct", "Rescued", "Lost"], by_policy)}
      <p>No strike means the player failed to make the first strike before the chance closed.
      Other strike means that strike was not a pass.
      Other pass means the pass did not lead to direct control.
      Rescues and losses here compare each choice with starting now.</p>
      {table("Remember compared with Current",
             ["Decisions", "Total", "Start changed", "Possible", "Rescued", "Lost", "Remember", "Current"], cuts)}
      <p>Possible counts all decisions where going and waiting produced different direct outcomes.
      Only rescues and losses also changed the chosen start.
      The last two columns count direct receptions.
      Pressure uses the original private estimate for both players.
      These subsets overlap.</p>
    </div>
  </details>"""


def replay(plays):
    if not plays:
        return "", "", ""
    choices = []
    for i, play in enumerate(plays):
        a, b = (play[name]["outcome"] == "direct" for name in ("remember", "current"))
        event = "Rescue" if a and not b else "Loss" if b and not a else "Both direct" if a else "Neither direct"
        if play.get("extra"):
            event = "Ball path changed"
        label = f'{play["screen"].title()} / {event} / {play["tick"] / play["hz"]:.2f} s'
        choices.append(f'<option value="{i}">{escape(label)}</option>')
    payload = json.dumps(plays, separators=(",", ":"), allow_nan=False).replace("<", "\\u003c")
    return f"""<section class="inspect">
    <h2>See the same decision twice</h2>
    <p>Inspect the first rescue and loss against each opponent where available.
    If neither occurred, inspect the first change of start.
    The extra example with a changed ball path was added after scoring.
    Read both release inputs, then step through the physical replay.</p>
    <div class="panel player">
      <label for="example">Decision</label>
      <select id="example">{"".join(choices)}</select>
      <p id="cue"></p>
      <div class="controls">
        <button id="input" aria-pressed="true">Release inputs</button>
        <button id="pitch" aria-pressed="false">Match replay</button>
      </div>
      <div id="fields"></div>
      <div id="timeline" hidden>
        <button id="previous">Previous</button>
        <input type="range" id="frame" min="0" value="0" aria-label="Time after decision">
        <button id="next">Next</button>
        <output id="clock" for="frame"></output>
      </div>
      <p id="legend"></p>
      <p>Green marks the passer's team and orange marks opponents.
      A ring around the passer distinguishes them from teammates.
      The white ball can move independently of all six players.</p>
    </div>
  </section>""", (HERE / "view.css").read_text(), "const plays = " + payload + "\n" + (HERE / "view.js").read_text()


def render(summary, timing, plays):
    if timing["trace"] != summary["trace"] or plays and plays["trace"] != summary["trace"]:
        raise ValueError("The timing check belongs to a different comparison")
    total = summary["openings"]
    groups = summary["groups"]
    limit = max(1, ceil(max(abs(v) for g in groups.values() for v in g["ci95"]) * 10000)) / 10000
    exposure, strikes = [], []
    for key, label in LABELS.items():
        g, t = groups[key], timing["groups"][key]
        both = t["earlier"] + t["same"] + t["later"]
        if t["neither"] + t["onlyRemember"] + t["onlyCurrent"] + both != g["different"]:
            raise ValueError("The timing check missed some decisions")
        exposure.append([label, *(f"{v:,}" for v in (g["n"], g["old"]["n"], g["features"], g["different"],
                         t["ballChanged"], g["won"] + g["lost"]))])
        strikes.append([label, *(t[k] for k in ("neither", "onlyRemember", "onlyCurrent", "earlier",
                                                "same", "later", "speedChanged"))])
    rows = "".join(panel(label, groups[key], limit) for key, label in LABELS.items())
    examples, css, js = replay(plays["clips"] if plays else [])
    verdict = ("Earlier sightings improved direct receptions against both screens." if summary["passed"] else
               "The test did not establish a gain against both screens.")
    if not any(g["openingsChanged"] for g in groups.values()):
        verdict = "The timing choices sometimes changed, but no direct reception changed."
    return document("Last sighting / 3v3", f"""
  <div class="intro">
    <div><h1>Does the last sighting help?</h1>
      <p>Two versions of the same passer choose when to start a swing against two unfamiliar defensive setups.
      They share the same approach and proposed pass.</p>
    </div>
    <div class="decision"><strong>{verdict}</strong>
      <p>Remember keeps the last known position and movement of opponents who disappeared.
      Current omits those details from the final timing decision.
      Both keep the same count of rivals.</p>
    </div>
  </div>
  <section>
    <h2>When did the extra information matter?</h2>
    {table("One decision at a time, with both sides paired",
           ["Opponent", "Decisions", "Rival out of sight", "Inputs changed", "Start changed", "Ball changed", "Reception changed"], exposure)}
    <p>The opponent defends 25% or 60% of the distance back to goal.
    A rival out of sight means the player still has a previous observation.
    A different start means one player waited 50 ms.
    Ball changes compare positions at 20 Hz over the next three seconds.</p>
  </section>
  <section>
    <h2>Did teammates control more passes?</h2>
    <p>A rescue means only Remember found a teammate.
    A loss means only Current did.
    Open each opponent to compare both timing rules with always starting or always waiting.</p>
    <div class="panel">{rows}</div>
    <p>Dots show the change in direct receptions per decision in percentage points (pp).
    The bars show approximate 95% intervals on a shared scale of {100*limit:.2f} pp either way.
    Uncertainty groups both sides of each opening together.
    The additional check resamples the same openings for both opponents 2,000 times.
    If no direct outcome changes, both methods collapse to zero and cannot establish equivalence.</p>
  </section>
  <section>
    <h2>Did changing the request change the strike time?</h2>
    {table("Actual strikes when the two choices differed",
           ["Opponent", "Neither", "Only Remember", "Only Current", "Earlier", "Same time", "Later", "Speed changed"], strikes)}
    <p>The first three counts cover opportunities where at most one player struck the pass in time.
    The last four compare the same opportunities with a pass in both versions.
    Earlier and later refer to Remember relative to Current.
    The ball's exit speed can change even at the same strike time.
    This is a descriptive check.</p>
  </section>
  {examples}
  <section><h2>What counts as a reception?</h2>
    <p>The passer must strike a pass within one second.
    A teammate must make the first touch at least two metres from the strike and control the ball within two seconds of the strike.
    Any intervening touch by someone else rules it out.
    The receiver can differ from the planned target.
    Repeated requests in one passage count separately.</p>
    <p>The release policy uses fixed scores from 3v3 practice.
    Earlier sightings can still inform the proposal and the estimated velocities in both versions.
    These decisions do not establish the effect in 11v11.</p>
  </section>
  <footer>{total:,} openings, {4*total:,} one-minute matches.
  Seeds {summary["first"]} through {summary["first"] + total - 1}.
  One intervention per replay.</footer>""", css=".intro h1 {text-wrap:balance}\n" + css, script=js).replace(
        "<span>Experiment 002</span>", "<span>Pass timing</span>", 1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plays", type=Path, help="Verified examples from timing.py")
    parser.add_argument("--out", type=Path, default=Path("artifacts/stopping/last-seen/report.html"))
    args = parser.parse_args()
    if args.out.suffix.lower() != ".html":
        parser.error("Choose an .html output path")
    def read(name):
        return json.loads((HERE / "results" / (name + ".json")).read_bytes())

    page = render(read("summary"), read("timing"), json.loads(args.plays.read_bytes()) if args.plays else None)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(page, encoding="utf8")
    print(args.out)
