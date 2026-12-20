"""Turn the verified pilot into a standalone comparison of private views."""
import argparse
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[2]))
from experiments.report import document, table


def next_control(item, arm):
    """Label the next control, even if too late for the registered metric."""
    if arm["strike"] is None:
        return None
    time = item["tick"] / 20 + arm["strike"]
    for batch in arm["evidence"]:
        for event in batch["events"]:
            if event["time"] <= time + 1e-8 or event["kind"] == "touch":
                continue
            if event["kind"] == "control":
                return dict(player=event["player"], delay=event["time"] - time)
            return None


def examples(data, digest):
    if hashlib.sha256(data).hexdigest() != digest:
        raise ValueError("The trace differs from the published pilot")
    rows = []
    for line in data.splitlines():
        opening = json.loads(line)
        for game in opening["games"]:
            for item in game["rows"]:
                for key in ("parent", "glance"):
                    item[key]["control"] = next_control(item, item[key])
                    item[key].pop("evidence")
                rows.append(dict(seed=opening["seed"], press=game["press"], **item))
    return rows


def trade(row):
    return f"{row['gained']} / {row['lost']}"


def comparisons(press):
    sightings, strikes = [], []
    for level, group in press.items():
        n = group["all"]["opportunities"]
        for key, clock in [("first", "50 ms"), ("later", "250 ms")]:
            snap = group[key]
            sightings.append([level, clock, f"{snap['available']} / {n}",
                              *(trade(snap[who]) for who in ("rivals", "mates", "options", "ball"))])
        live = group["all"]
        delta = live["cappedDeltaMs"]
        clock = f"{delta:+.6f}" if 0 < abs(delta) < 0.005 else f"{delta:+.2f}"
        strikes.append([level, n, trade(live["request"]), trade(live["strike"]), trade(live["direct"]),
                        f"{clock} ms", f"{group['support']['paired']} / 8"])
    return table("Identical movement, gained / lost", [
        "Press", "Delay", "Sample", "Rivals", "Teammates", "Eligible outlets", "Ball sight"], sightings) + """
    <p>Rivals and teammates count fresh sightings.
    The player can remember someone who left the field of view.
    Outlets count teammates the ordinary chooser would consider, including remembered options.
    These are counts across opportunities, so one look can add several options.</p>""" + table(
        "Receiver controls play, gained / lost", [
            "Press", "Cases", "Requests", "Strikes", "Direct receptions", "Time change", "Paired seeds"], strikes)


def panel(key, title):
    return f"""<article>
      <h3>{title}</h3>
      <svg id="{key}-field" viewBox="-55 -36 110 72" role="img" aria-labelledby="{key}-label"></svg>
      <p id="{key}-label"></p>
      <p id="{key}-options"></p>
      <p class="follow" id="{key}-status" aria-live="polite"></p>
    </article>"""


def key(item, team):
    return item["seed"], item["press"], team, item["player"], item["tick"]


def attach_options(folder, rows):
    """Join the offline checks by observation, independent of replay order."""
    data = (folder / "pairs.json").read_bytes()
    if hashlib.sha256(data).hexdigest() != "f810e97ad4f7322cb7000ec20f3375b6f700e3dbffac8a7ff7426d0a6a062abc":
        raise ValueError("The position checks differ from the published comparison")

    checks = {(key(p, p["team"]), p["ms"]): p for p in json.loads(data)}
    for row in rows:
        for name, ms in [("first", 50), ("later", 250)]:
            snap = row[name]
            snap["check"] = checks.pop((key(row, row["self"]["team"]), ms))
    if checks:
        raise ValueError("Unmatched observations")
    totals = json.loads((HERE / "options/results.json").read_bytes())
    groups = []
    for g in totals["groups"]:
        updates = g["gained"]["byUpdate"]
        groups.append([g["press"], f"{g['ms']} ms", g["changed"], g["gained"]["count"],
                       *(updates[k]["count"] for k in ("teammate", "defender", "both")), g["lost"]["count"]])
    return table("Which updates added an option?", [
        "Press", "Delay", "Cases changed", "Added", "Teammate only", "Defender only", "Both needed", "Lost"
    ], groups) + """
    <p>The original pass chooser saw four combinations of teammate and opponent observations.
    A single situation can add several options.
    Every loss came from changing the teammate records alone.
    These checks describe one instant and cannot establish which update led to a strike.</p>"""


def attach_choices(folder, rows):
    data = (folder / "choices.json").read_bytes()
    if hashlib.sha256(data).hexdigest() != "9d63504575e0464194acd5579872ec255bdb3f653223c62104f5ae4386ac0bfd":
        raise ValueError("The kick choices differ from the published comparison")
    choices = {key(c, c["team"]): c["first"] for c in json.loads(data)}
    for row in rows:
        row["choice"] = choices.pop(key(row, row["self"]["team"]))
    if choices:
        raise ValueError("Unmatched kick choices")
    groups = []
    for g in json.loads((HERE / "choice/results.json").read_bytes())["decisions"]:
        matched = g["matched"]
        groups.append([g["press"], g["total"], g["noChoice"], g["differentPrefix"]["cases"],
                       *(matched[k] for k in ("cases", "parentPasses", "updatedPasses", "gained", "lost"))])
    return table("First new kick choice on the original path", [
        "Press", "Cases", "No choice", "Earlier split", "Matched", "Passes", "With update", "Gained", "Lost"
    ], groups) + """
    <p>Both observers saw the ball at all 50 choices.
    We set aside one case because their earlier intentions differed.
    Of 31 early options that depended on updated defenders, 13 reached no new choice.
    Neither ranking picked any of the remaining 18.</p>"""


def attach_scores(folder, rows):
    data = (folder / "bids.json").read_bytes()
    if hashlib.sha256(data).hexdigest() != "4218d9bdf1366846f0bb5b0f46851a304e8b01b87b3f4113f2cc0c50d085177e":
        raise ValueError("The candidate scores differ from the published comparison")
    offers = {key(c, c["team"]): c for c in json.loads(data)}

    def menu(bids):
        # Keep every available pass. The first maximum matches the native tie rule.
        passes = {b["receiver"]: b for b in bids if b["receiver"]}
        carries = [b for b in bids if b["kick"]["action"] == "carry"]
        return dict(passes=passes, best=max(passes, key=lambda p: passes[p]["utility"]),
                    carry=max(carries, key=lambda c: c["utility"]))

    for row in rows:
        case = offers.pop(key(row, row["self"]["team"]))
        first = row["choice"]
        if case["first"] != first:
            raise ValueError("The recorded choice does not match its scores")
        if first and first["agreedBefore"] and first["after"]:
            row["scores"] = [menu(t) for t in case["tables"]]
        else:
            row["scores"] = None
    if offers:
        raise ValueError("Unmatched scores")
    groups = []
    for g in json.loads((HERE / "values/results.json").read_bytes())["summary"]:
        for field, label in [("bestPass", "Pass"), ("bestCarry", "Carry")]:
            groups.append([g["press"], label, g["matched"], *(g[field][k] for k in ("higher", "lower", "same"))])
    return table("How did the highest score for each action change?", [
        "Press", "Action", "Matched", "Higher", "Lower", "Same"
    ], groups) + """
    <p>The best passing target changed in three cases.
    The best carry changed aim in 15.
    The comparison above holds one pass target fixed and lets the best carry change.</p>"""


def attach_windows(folder, rows):
    data = (folder / "windows.json").read_bytes()
    if hashlib.sha256(data).hexdigest() != "e30bce5a824d43842c4f017b2a9cafa355b0ae6bcc4aa240e6cff034cfe6fa74":
        raise ValueError("Observation timing differs from the published comparison")
    windows = {key(r, r["team"]): r["cuts"] for r in json.loads(data)}
    for row in rows:
        cuts = windows.pop(key(row, row["self"]["team"]))
        first = row["choice"]
        if first and first["agreedBefore"]:
            if (not cuts or [c["ms"] for c in cuts] != list(range(0, first["ms"] + 1, 50))
                    or cuts[0]["early"]["pick"] != first["before"] or cuts[0]["late"]["pick"] != first["after"]
                    or cuts[-1]["early"]["pick"] != first["after"] or cuts[-1]["late"]["pick"] != first["before"]):
                raise ValueError("The split observations do not match the first choice")
        elif cuts != ([] if first else None):
            raise ValueError("Unexpected split for an excluded choice")
        row["cuts"] = cuts
    if windows:
        raise ValueError("Unmatched observation times")
    groups = []
    for group in json.loads((HERE / "windows/results.json").read_bytes())["timing"]:
        for t in group["byTime"]:
            counts = t["agreement"]
            groups.append([group["press"], f"{t['ms']} ms", t["early"]["cases"], t["noLater"],
                           counts["earlyOnly"], counts["lateOnly"], counts["either"], counts["together"]])
    return table("Which part reproduced the switch and its target?", [
        "Press", "Split", "Compared", "No later view", "Early only", "Late only", "Either", "Both needed"
    ], groups) + """
    <p>Each split uses the same decisions when a later observation exists.
    The 100 ms choice ends before the second split.
    Of six changes between passing and carrying, one was reproducible from either part at 250 ms.
    For the other five, only the later part worked on its own.</p>"""


def paired_times(rows):
    def intended(arm):
        return next(p for p in arm["choices"] if p["tick"] == arm["impact"]["origin"])

    cases = []
    for press in (0.64, 0.86):
        pairs = [r for r in rows if r["press"] == press and
                 all(r[k]["strike"] is not None for k in ("parent", "glance"))]
        shared = []
        for r in pairs:
            a, b = (intended(r["execution"][k]) for k in ("parent", "glance"))
            if a["receiver"] == b["receiver"]:
                shared.append((r, a, b))
        cases.append([press, len(pairs), len(shared),
                      sum(r["parent"]["request"] == r["glance"]["request"] for r, _, _ in shared),
                      sum(a["aim"] == b["aim"] for _, a, b in shared),
                      sum(r["parent"]["strike"] == r["glance"]["strike"] for r, _, _ in shared)])
    return table("When both players struck a pass", [
        "Press", "Pairs", "Same target", "Same request time", "Same aim", "Same strike time"
    ], cases) + """
    <p>The final three columns count only pairs targeting the same teammate at the strike.
    Request time is the first positive pass request.
    Three passes to the same teammate had different aim points.
    Their strikes moved by less than 0.05 ms each.</p>
    <p>Including misses, both versions asked for a pass in 19 situations.
    The first request came at the same time in 17, earlier with the glance in one and later in one.
    Three opportunities gained a request and four lost one.
    Neither version asked to pass in the other 64.</p>"""


def attach_execution(folder, rows):
    data = (folder / "execution.json").read_bytes()
    if hashlib.sha256(data).hexdigest() != "82d539a5ebfe36de6b4ca42d790f32bed77e8a5192282029ca3ba400b7b1f857":
        raise ValueError("The live decisions differ from the published comparison")
    paths = {key(r, r["team"]): r for r in json.loads(data)}
    for row in rows:
        case = paths.pop(key(row, row["self"]["team"]))
        if case["first"] != row["choice"]:
            raise ValueError("The original choice differs")
        row["execution"] = {}
        for side in ("parent", "glance"):
            arm, saved = case[side], row[side]
            request = next(((c["tick"] - row["tick"]) / 20 for c in arm["requests"] if c["action"] == "pass"), None)
            if arm["stop"] != saved["stop"] or request != saved["request"]:
                raise ValueError("The request or outcome changed")
            if saved["strike"] is not None and arm["impact"]["time"] - row["tick"] / 20 != saved["strike"]:
                raise ValueError("The strike time changed")
            row["execution"][side] = arm
    if paths:
        raise ValueError("Unmatched receiving paths")
    groups = []
    for g in json.loads((HERE / "execution/results.json").read_bytes())["execution"]:
        for side, name in (("parent", "Usual"), ("glance", "Glance")):
            a = g[side]
            groups.append([g["press"], name, g["cases"], a["noChoice"], a["reconsidered"],
                           a["passes"]["chosen"], a["passes"]["requested"], a["passes"]["struck"], a["stops"]["pass"]])
    return paired_times(rows) + table("Was the first choice a pass, and did it reach contact?", [
        "Press", "Gaze", "Cases", "No choice", "Multiple choices", "Pass first", "Requested", "Struck", "All pass strikes"
    ], groups) + """
    <p>Requested and struck refer to the same initial pass choice.
    The last column includes a pass after the player changed plans.
    Each row includes all receiving opportunities, even those without a new choice.</p>"""


def render(folder, trace=None, choices=False, scores=False, windows=False, execution=False, delay=False, sightings=False):
    delay = delay or sightings
    result = json.loads((HERE / "results/pilot.json").read_bytes())
    rows = examples((trace or folder / "openings.jsonl").read_bytes(), result["trace"])
    totals = attach_options(folder, rows) if trace and not delay else ""
    first_label, second_label = "Usual gaze", "Inside glance"
    difference = "with a glance minus the usual delay"
    coverage = "At press 0.86, only four seeds met that condition."
    title = "Why did a passing option change?" if trace else "Does a glance help the next pass?"
    hint = "The dashed line shows the receiver's estimate of the offside line." if trace else ""
    finding = ("Updated defender positions alone explained 24 gains. "
               "Seven more required new information about both teams." if trace else
               "Across the live replays it gained two pass strikes and lost one.")
    headline = "More options, no extra direct receptions"
    summary = "After 250 ms, the glance added 74 eligible outlets and removed seven."
    subtitle = "Passing options" if trace else "Receiving glance"
    delivery = "Both versions made the same single direct reception."
    ranking = ""
    revision = ""
    if choices:
        revision = " / Choices 70e1e90"
        totals = attach_choices(folder, rows) + totals
        title = "Did the receiver choose a different kick?"
        subtitle = "First kick choice"
        headline = "Five switches to a pass, one to a carry"
        summary = "We changed only the defender records for 49 comparable decisions."
        finding = "Every new pass targeted an already eligible teammate."
        delivery = "In the 90 live comparisons both versions made the same single direct reception."
        ranking = """
<section aria-labelledby="pick">
  <h2 id="pick">What would the receiver choose?</h2>
  <p>We replayed the first new kick choice using the same ball observation, teammates and run estimates.
  The second ranking uses the defenders seen or remembered after the glance.
  This comparison runs after play ends.</p>
  <div class="panel" aria-live="polite">
    <div class="pair" id="ranking"></div>
    <div class="note" id="reason"></div>
  </div>
</section>"""
    if scores:
        revision += " / Scores 01448a5"
        totals = attach_scores(folder, rows) + totals
        title = "Why did a pass beat a carry?"
        subtitle = "Pass and carry scores"
        headline = "The best carry lost value in all five switches to passing"
        summary = "The chosen pass held its score four times and lost value once."
        finding = "In the reverse switch both improved and the carry gained more."
        ranking += """
<section id="prices" aria-labelledby="score-title" hidden>
  <h2 id="score-title">Pass or carry?</h2>
  <p>Choose any teammate eligible in either view.
  Each table compares that pass with the best carry.
  The player subtracts two costs from the benefit.
  Preparation depends on the time needed to strike.
  Route cost reflects how easily a defender could reach the ball.
  Higher scores win before rounding.</p>
  <div class="panel">
    <label class="track">Pass target<select id="outlet"></select></label>
    <div class="pair" id="boards" aria-live="polite"></div>
    <div class="note" id="balance" aria-live="polite"></div>
  </div>
</section>"""
    if windows:
        revision += " / Observation timing cafb7a6"
        totals = attach_windows(folder, rows) + totals
        title = "When did the defender sightings matter?"
        subtitle = "Observation timing"
        hint += ' <a href="#split">Try a different observation split.</a>'
        headline = "Early sightings alone reproduced one of six switches"
        summary = "We split 48 decisions after 250 ms."
        finding = "Using just the later updates reproduced all five new passes and the change to a carry."
        delivery = "These recorded views cannot tell us whether delaying a look would help."
        ranking = (HERE / "windows/panel.html").read_text(encoding="utf-8") + ranking
    if execution:
        revision += " / Execution f537ad3"
        totals = attach_execution(folder, rows) + totals
        title = "Did the player get the chosen pass away?"
        subtitle = "From choice to contact"
        hint += ' <a href="#execution">Follow the actual decisions to contact.</a>'
        headline = "The only earlier pass request targeted a different teammate"
        summary = "Both versions struck a pass in 17 situations."
        finding = "In 16 they targeted the same teammate and first requested the pass at exactly the same time."
        delivery = "In the other, the glance moved the request 750 ms earlier and changed the target."
        ranking = (HERE / "execution/panel.html").read_text(encoding="utf-8") + ranking
    if delay:
        from delay.report import attach
        totals, headline, summary = attach(folder, rows, result, next_control)
        revision = " / Early access 5845108"
        title = "Does an earlier glance speed up the pass?"
        subtitle = "Early access to a glance"
        finding = "The only large time gain came with a change of target."
        delivery = "There was one direct reception either way."
        first_label, second_label = "Wait 250 ms", "Early access"
        hint = ("The waiting player keeps the usual view for the first 250 ms. "
                '<a href="#access">See when each player actually looked.</a>')
        ranking = (HERE / "delay/panel.html").read_text(encoding="utf-8")
        difference = "with early access minus the delay with the initial restriction"
        coverage = ("At press 0.86 the early player struck on only five openings. "
                    "Even a perfect match could not meet the coverage rule.")
    if sightings:
        from sightings.report import attach_sightings
        ledger, headline, summary = attach_sightings(folder, rows, result)
        totals = ledger + totals
        revision = " / Same opponent 354fb7e"
        title = "Did the receiver see the same defender earlier?"
        subtitle = "When each opponent appeared"
        finding = "Sightings can change again before the pass."
        delivery = "The two versions struck a pass in the same 19 situations."
        hint = ('These snapshots keep the usual movement fixed. '
                '<a href="#sightings">Compare sightings on the shared part of the live paths.</a>')
        ranking = (HERE / "sightings/panel.html").read_text(encoding="utf-8") + ranking
    body = f"""
<div class="intro">
  <div>
    <h1>{title}</h1>
    <p>{len(rows)} incoming situations from {result['fixtures']} fixtures.
    One receiver looks inside before the ball arrives.
    The other 21 players keep their usual controllers.</p>
  </div>
  <div class="decision">
    <strong>{headline}</strong>
    <p>{summary}
    {finding}
    {delivery}</p>
    <small>11 v 11 / Development only / One unfamiliar opponent</small>
  </div>
</div>
<section aria-labelledby="watch">
  <h2 id="watch">What could the receiver see?</h2>
  <p>Both versions of the receiver watch the same physical movement here.
  Each field shows only that receiver's fresh observations and estimates from memory.
  {hint}</p>
  <noscript>Enable JavaScript to explore the recorded views.
  The tables below work without it.</noscript>
  <div class="panel">
    <div id="stories" class="controls" role="group" aria-label="Jump to an example"></div>
    <div class="controls browse">
      <label>Incoming situation<select id="case"></select></label>
      <div class="steps"><button id="back">Previous</button><button id="next">Next</button></div>
    </div>
    <div class="controls clock">
      <h3 id="scene" aria-live="polite"></h3>
      <div class="steps" role="group" aria-label="Time after receiving decision">
        <button data-at="start">Start</button><button data-at="first">50 ms</button><button data-at="later">250 ms</button>
      </div>
    </div>
    <label class="track">Follow a player<select id="track" aria-describedby="hint"></select></label>
    <small id="hint">Choose any player recorded in either view to compare what the receiver remembers.</small>
    <div class="legend">
      <span><i class="receiver"></i>Receiver and gaze</span>
      <span><i class="mate"></i>Teammate</span><span><i class="rival"></i>Rival</span>
      <span><i class="ball"></i>Ball</span><span><i class="stored"></i>Memory</span><span><i class="option"></i>Eligible</span>
    </div>
    <div class="pair" id="fields">
      {panel("parent", first_label)}
      {panel("glance", second_label)}
    </div>
    <div class="note" id="difference" aria-live="polite"></div>
  </div>
</section>{ranking}
<section aria-labelledby="live">
  <h2 id="live">What happened in play?</h2>
  <p>The two replays now follow their own decisions.
  Times start at the decision to receive.
  The observation buttons above leave these outcomes unchanged.
  A later control can fall outside the two-second limit for a direct reception.</p>
  <div class="panel" aria-live="polite">
    <div class="pair" id="results"></div>
    <div class="note" id="timing"></div>
  </div>
</section>
<section aria-labelledby="totals">
  <h2 id="totals">All incoming situations</h2>
  <div class="panel totals">
    {totals}
    {comparisons(result['press'])}
    <p>Time change is the mean delay {difference} across all opportunities.
    For this measure alone, a missing pass strike counts as three seconds.
    A negative value can reflect an extra strike.</p>
    <p>A paired seed has at least one situation with strikes in both replays.
    {coverage}
    The timing rule required six at each press.</p>
  </div>
  <details>
    <summary>How did we count a pass?</summary>
    <p>The first eligible receive for each player counts even if the ball never reaches that player.
    The first uncontested powered action within three seconds must be a pass.
    A different action, whistle or another player's intervention closes that opportunity.</p>
    <p>A direct reception requires a teammate to touch the pass at least two metres from the strike, then control it within two seconds of the strike without another player diverting it.
    The comparison tests the whole receiving policy, including any repeat glances.
    It does not isolate the effect of a particular defender.</p>
  </details>
</section>
<footer>Engine 356cf8e / Alternate receiver 4d02730 / Study 70f3876{revision} / Seeds {result['seeds'][0]} to {result['seeds'][-1]} /
Both sides, fixed plans / One low-priority CPU worker</footer>"""
    payload = json.dumps(rows, allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    script = f"const cases = {payload};\n" + (HERE / "view.js").read_text(encoding="utf-8")
    styles = (HERE / "view.css").read_text(encoding="utf-8")
    if scores:
        styles += (HERE / "values/view.css").read_text(encoding="utf-8")
        script += "\n" + (HERE / "values/view.js").read_text(encoding="utf-8")
    if windows:
        styles += (HERE / "windows/view.css").read_text(encoding="utf-8")
        script += "\n" + (HERE / "windows/view.js").read_text(encoding="utf-8")
    if execution:
        styles += (HERE / "execution/view.css").read_text(encoding="utf-8")
        script += "\n" + (HERE / "execution/view.js").read_text(encoding="utf-8")
    if delay:
        styles += (HERE / "delay/view.css").read_text(encoding="utf-8")
        script += "\n" + (HERE / "delay/view.js").read_text(encoding="utf-8")
    if sightings:
        styles += (HERE / "sightings/view.css").read_text(encoding="utf-8")
        script += "\n" + (HERE / "sightings/view.js").read_text(encoding="utf-8")
    page = document(subtitle, body, styles, script)
    return page.replace("<span>Experiment 002</span>", "<span>Pass timing</span>", 1)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folder", type=Path)
    parser.add_argument("--trace", type=Path, help="Original pilot trace for an option comparison")
    parser.add_argument("--choices", action="store_true", help="Include the first kick choice on the original path")
    detail = parser.add_mutually_exclusive_group()
    detail.add_argument("--scores", action="store_true", help="Include the native scores behind those choices")
    detail.add_argument("--windows", action="store_true", help="Compare earlier and later defender observations")
    detail.add_argument("--execution", action="store_true", help="Link actual choices, requests and strikes")
    detail.add_argument("--delay", action="store_true", help="Compare early and restricted inside glances")
    detail.add_argument("--sightings", action="store_true", help="Compare observations of the same opponent")
    args = parser.parse_args()
    if args.delay and (not args.trace or args.choices):
        parser.error("--delay requires the pilot --trace without --choices")
    if args.sightings and (not args.trace or args.choices):
        parser.error("--sightings requires the pilot --trace without --choices")
    if args.scores and not args.choices:
        parser.error("--scores requires --choices")
    if args.windows and not args.choices:
        parser.error("--windows requires --choices")
    if args.execution and not args.choices:
        parser.error("--execution requires --choices")
    if args.choices and not args.trace:
        parser.error("--choices requires --trace")
    page = render(args.folder, args.trace, args.choices, args.scores, args.windows, args.execution, args.delay, args.sightings)
    (args.folder / "report.html").write_text(page, encoding="utf-8")
