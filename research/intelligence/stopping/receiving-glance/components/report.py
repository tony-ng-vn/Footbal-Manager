"""Build an offline comparison of recorded and synthetic opponent estimates."""
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[3]))
from experiments.report import document, table


def pack(variant, recipient):
    bids = variant["bids"]
    carries = [b for b in bids if b["kick"]["action"] == "carry"]
    passes = [b for b in bids if b["receiver"] == recipient and recipient is not None]
    if len(passes) > 1:
        raise ValueError("Expected one kick per teammate")
    best = max(bids, key=lambda b: b["utility"])
    if best["receiver"] != variant["pick"]["receiver"] or best["kick"]["action"] != variant["pick"]["action"]:
        raise ValueError("The top score disagrees with the selected kick")
    return dict(fields=variant["fields"], pick=variant["pick"], route=variant["route"],
                winner=best["utility"], carry=max(carries, key=lambda b: b["utility"]),
                outlet=passes[0] if passes else None)


def choices(rows, saved):
    changes = {(r["index"], r["group"], r["count"]): r for r in saved["changed"]}
    for i, row in enumerate(rows, 1):
        for pair in row["pairs"]:
            if not (audit := pair["audit"]):
                continue
            a, b = pair["fixed"]["early"], pair["fixed"]["late"]
            variants = audit["variants"]
            if (variants[0]["pick"], variants[-1]["pick"]) != (a, b):
                raise ValueError("The fixed endpoints differ")
            recipient = b["receiver"] or a["receiver"]
            if not recipient:
                passes = [p for v in (variants[0], variants[-1]) for p in v["bids"] if p["receiver"]]
                if passes:
                    recipient = max(passes, key=lambda p: p["utility"])["receiver"]
            change = changes.get((i, pair["group"], pair["count"]))
            group = "switch" if change and (change["action"] or change["target"]) else "kick" if change else "same"
            swaps = [dict(id=s["id"], forward=s["forward"]["pick"], reverse=s["reverse"]["pick"])
                     for s in audit["individual"]]
            yield dict(index=i, player=row["player"], press=row["press"], seed=row["seed"], tick=row["tick"],
                       limit=row["limit"], count=pair["count"], group=pair["group"], kind=group,
                       rivals=pair["rivals"], swaps=swaps, recipient=recipient,
                       variants=[pack(v, recipient) for v in variants])


def render(rows, saved):
    cases = list(choices(rows, saved))
    total = saved["all"]
    if len(cases) != total["choices"]:
        raise ValueError("The choice count differs")
    distinct = len({c["index"] for c in cases})
    switches = [c for c in cases if c["kind"] == "switch"]
    added = sum(c["variants"][-1]["pick"]["receiver"] not in c["variants"][0]["pick"]["candidates"]
                for c in switches if c["variants"][-1]["pick"]["receiver"])
    body = f"""
    <section class="intro">
      <div>
        <h1>Carry or pass?</h1>
        <p>We kept the number of sightings fixed and changed when they happened.
        The list of available teammates changed in <strong>{total["menu"]} of {len(cases)} comparisons</strong>.
        In {total["menuOnly"]} of those, the player still chose exactly the same kick.</p>
      </div>
      <div class="decision">
        <strong>{total["action"]} changes of action and {total["target"]} changes of teammate between passes</strong>
        <p>Start with case 57.
        Both schedules offered the same seven teammates.
        Select All early, then check Age to change only how long ago the player saw Home 10.</p>
        <small>This examines the choice on a fixed path.
        No new pass was played or scored as a reception.</small>
      </div>
    </section>"""
    body += HERE.joinpath("panel.html").read_text(encoding="utf-8")
    groups = []
    for item in saved["groups"]:
        name = "Seen by both" if item["group"] == "earlier" else "Glance only"
        groups.append([name, item["count"], item["pairs"], item["choices"], item["menu"],
                       item["kick"], item["action"], item["target"]])
    body += '<section class="panel" id="groups">' + table("What changed on the recorded path?", [
        "Opponent", "Looks", "Pairs", "Choices", "Options", "Kick", "Action", "Teammate"
    ], groups) + f"""
    <p>Both schedules allowed the player to look immediately.
    The first group covers opponents also seen while waiting.
    The second covers opponents seen only with an immediate glance.
    The same approach can appear in several rows.</p>
    <p>The {len(cases)} comparisons with choices come from {distinct} different plays.
    In {added} of the {len(switches)} changes of action or teammate, the later choice was a pass to a newly available teammate.</p>
    <p>Of {saved["pairs"]} pairs from {saved["controls"]} approaches, only {len(cases)} had a new choice with a
    fresh ball at the comparison point.
    We compared {total["records"]} opponent records, including {total["missing"]} available on just one path.
    An expired track can only be removed or restored as a whole.</p>
    </section>
    <footer>One unfamiliar squad / Development openings 78700000 through 78700007 / Both sides / 50 ms per tick</footer>"""
    payload = json.dumps(cases, allow_nan=False, separators=(",", ":")).replace("<", "\\u003c")
    shared = HERE.parent / "omissions" / "paths.js"
    script = "const cases = " + payload + "\n" + shared.read_text(encoding="utf-8")
    script += "\n" + HERE.joinpath("view.js").read_text(encoding="utf-8")
    css = "\n".join((p / "view.css").read_text(encoding="utf-8") for p in (HERE.parent, HERE))
    page = document("What changed the kick?", body, css, script)
    return page.replace("<span>Experiment 002</span>", "<span>Pass timing</span>", 1)


def report(folder):
    raw = (folder / "alternatives.json").read_bytes()
    saved = json.loads(HERE.joinpath("results.json").read_bytes())
    if json.loads((folder / "components.json").read_bytes()) != saved:
        raise ValueError("The summary differs from the published choices")
    if hashlib.sha256(raw).hexdigest() != saved["digest"]:
        raise ValueError("The scores differ from the published choices")
    return render(json.loads(raw), saved)


if __name__ == "__main__":
    output = Path(sys.argv[1])
    page = report(output)
    with (output / "report.html").open("x", encoding="utf-8") as dest:
        dest.write(page)
