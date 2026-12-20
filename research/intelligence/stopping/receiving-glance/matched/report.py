"""Show the same opponent at two times and both resulting live plays."""
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[3]))
from experiments.report import document, table

SHARED = HERE.parent / "omissions"


def comparisons(data):
    performance, positions, openings = [], [], []

    def name(group):
        return "Seen by both" if group["group"] == "earlier" else "Glance only"

    def cm(value):
        return "No pair" if value is None else f"{100 * value:.1f}"

    for block in data["press"]:
        press = block["pressure"]
        for group in block["groups"]:
            live, fixed = group["live"], group["fixed"]
            first, impact = live["timing"]["firstRequest"], live["timing"]["sameTarget"]
            performance.append([press, name(group), group["count"], group["approaches"], first["same"],
                                first["earlier"], first["later"], impact["cases"], impact["earlier"], impact["later"]])
            for key, label in (("remembered", "Remembered"), ("absent", "No track")):
                stats = fixed[key]
                positions.append([press, name(group), group["count"], label, stats["paired"], stats["records"],
                                  cm(stats["early"]["metres"]), cm(stats["late"]["metres"])])
        for opening in block["openings"]:
            for g in opening["groups"]:
                openings.append([opening["seed"], press, name(g), g["count"], g["opportunities"],
                                 g["strike"]["gained"], g["strike"]["lost"], g["changedTarget"],
                                 g["direct"]["gained"], g["direct"]["lost"]])
    return table("Live timing for passes to the same intended teammate", [
        "Press", "Rivals", "Looks", "Approaches", "Requests", "Earlier ask", "Later ask", "Strikes",
        "Earlier strike", "Later strike"
    ], performance) + """
    <p>Each row compares two schedules on the same approaches.
    Earlier and later count changes with the earlier sightings.
    The remaining paired actions occurred at the same time.
    An approach can appear in several rows.</p>
    <details><summary>Position error by prior memory</summary>""" + table(
        "Mean error in centimetres on the fixed path, for rival tracks present in both versions",
        ["Press", "Rivals", "Looks", "At the start", "Paired", "Total", "Early", "Late"], positions
    ) + """</details>
    <details><summary>Passes gained, lost or redirected in each opening</summary>""" + table(
        "Gains and losses with earlier sightings",
        ["Seed", "Press", "Rivals", "Looks", "Approaches", "Extra strike", "Lost strike",
         "Changed target", "Extra reception", "Lost reception"], openings
    ) + "</details>"


def render(rows, saved):
    for row in rows:
        del row["control"]
        for pair in row["pairs"]:
            for name in ("early", "late"):
                del pair[name]["observed"]["evidence"]
    main = saved["groups"][0]
    fixed, live = main["fixed"]["all"], main["live"]
    strikes = live["timing"]["sameTarget"]
    examples = [
        {"text": "Two looks at Home 10", "key": "exclusive-2", "id": 57},
        {"text": "One look at Home 10", "key": "exclusive-1", "id": 57},
        {"text": "One lost strike", "key": "earlier-2", "id": 47},
        {"text": "Missed sightings", "key": "earlier-1", "id": 35},
        {"text": "A changed carry", "key": "earlier-1", "id": 12},
    ]
    body = f"""
    <section class="intro">
      <div>
        <h1>When should the receiver look?</h1>
        <p>Compare the first and last available look at each hidden opponent.
        At the end of the fixed comparison window, {fixed["missingEarly"]} of {fixed["records"]} early records had expired.
        On the {fixed["paired"]} still available in both versions, the average position error fell from
        <strong>{fixed["early"]["metres"]:.2f} m</strong> with the early look to
        <strong>{fixed["late"]["metres"]:.2f} m</strong> with the late one.</p>
      </div>
      <div class="decision">
        <strong>{main["approaches"]} approaches with one scheduled look per rival</strong>
        <p>All {strikes["cases"]} passes struck on both paths left at exactly the same time for the same teammate.
        In a separate comparison with two looks per rival, one extra pass left the boot on the later path.
        It did not reach a teammate directly.</p>
        <small>One unfamiliar squad on previously inspected openings.
        These timings cannot establish a general advantage.</small>
      </div>
    </section>
    <p class="key"><b>Seen by both</b> covers hidden rivals spotted sooner with an immediate glance than after waiting.
    <b>Glance only</b> covers rivals that only the immediate glance revealed during this window.
    Both replays keep the glance.
    Two looks use the same gap between sightings.
    Select a situation to compare the same recorded view first, then see what happened when play continued.</p>"""
    body += HERE.joinpath("panel.html").read_text(encoding="utf-8")
    body += '<section id="groups" class="panel">' + comparisons(saved) + "</section>"
    body += "<footer>Development openings 78700000 through 78700007 / Both sides / 50 ms per tick</footer>"
    payload = json.dumps([rows, examples], allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    script = "const [cases, examples] = " + payload + "\n" + SHARED.joinpath("paths.js").read_text(encoding="utf-8")
    script += "\n" + HERE.joinpath("view.js").read_text(encoding="utf-8")
    css = "\n".join((folder / "view.css").read_text(encoding="utf-8") for folder in (HERE.parent, SHARED, HERE))
    page = document("Timing a look", body, css, script)
    return page.replace("<span>Experiment 002</span>", "<span>Pass timing</span>", 1)


def report(folder):
    raw = (folder / "pairs.json").read_bytes()
    saved = json.loads(HERE.joinpath("results.json").read_bytes())
    if json.loads((folder / "matched.json").read_bytes()) != saved:
        raise ValueError("The summary differs from the published comparison")
    if hashlib.sha256(raw).hexdigest() != saved["digest"]:
        raise ValueError("The paired observations differ from the published comparison")
    return render(json.loads(raw), saved)


if __name__ == "__main__":
    output = Path(sys.argv[1])
    page = report(output)
    with (output / "report.html").open("x", encoding="utf-8") as dest:
        dest.write(page)
