"""Exercise the report without the trainer, browser or a simulation cache."""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path


class OfflineReport(unittest.TestCase):
    def test_interval_can_show_one_reception_in_twenty_thousand(self):
        from report import interval
        pair = dict(won=1, lost=0, delta=.00005, ci95=[-.00005, .00015])
        detail = interval(pair, .01, digits=3)
        self.assertIn("+0.005 pp", detail)
        self.assertIn("[-0.005, +0.015]", detail)
        self.assertIn("+1.00 pp", interval(dict(pair, delta=.01), .02))

    def summary(self):
        now = dict(received=3, clean=3, delayed=0, expiry=0, won=0, lost=0, delta=0, ci95=None)
        fewer = dict(now, received=2, clean=2, delayed=1, expiry=1, lost=1,
                     delta=-.05, ci95=[-.148, .048])
        forecast = dict(now, received=5, delayed=3, won=2, delta=.10, ci95=[-.035, .235], p=.5)
        scores = dict(immediate=now, wait=now, fixed=now, forecast=forecast, selected=fewer)
        example = dict(seed=21, runTicks=4, slot=11, immediate=True, selected=False,
                       forecastSlot=3, forecast=True)
        history = [dict(epoch=0, received=1, bce=.7, gradient=None),
                   dict(epoch=1, received=3, bce=.6, gradient=.2)]
        candidate = dict(name="go", mode="repeated", seed=1, hidden=4, lr=.02, batch=8,
                         epoch=1, received=3, lost=0, history=history)
        groups = dict(primary=dict(n=20, first=21, scores=scores, examples=[example]),
                      validation=dict(n=20, first=1, scores=dict(scores, selected=now), examples=[]),
                      unfamiliar=dict(n=20, first=41, scores=scores, examples=[]))
        result = dict(id="test", hypothesis="a <script> or b", selected="go", fixedSlot=0,
                      train=8, selection=4, candidates=[candidate, dict(candidate, name="alt")], groups=groups,
                      data=dict(seconds=0, simulated=0, reusedRows=12, workers=0),
                      resources=dict(seconds=1, cpuSeconds=.5, peakMiB=20, attempts=2, interrupted=1),
                      decision="Keep testing.", next="Try again.", fingerprint="abc")
        return result

    def report(self, result):
        with tempfile.TemporaryDirectory() as directory:
            source = Path(directory, "summary.json")
            source.write_text(json.dumps(result))
            subprocess.run([sys.executable, Path(__file__).with_name("report.py").resolve(), source],
                           cwd=directory, check=True, stdout=subprocess.DEVNULL)
            page = source.with_name("report.html").read_text()
            self.assertEqual(json.loads(source.read_text()), result)
            return page

    def test_render_saved_summary_with_expiry_and_no_new_simulations(self):
        page = self.report(self.summary())
        self.assertNotIn("<script>", page)
        self.assertIn("&lt;script&gt;", page)
        overview = page.split("</summary>", 1)[0]
        self.assertIn("Frozen forecast", overview)
        self.assertIn("+23.50", overview)
        self.assertIn('data-label="Forecast start">300 ms</td>', page)
        self.assertIn("2 models tied", page)
        self.assertIn("1 interrupted", page)
        self.assertIn("-5.00", page)
        self.assertIn("-14.80", page)
        self.assertIn('data-label="Model start">Expired</td>', page)

    def test_validation_only_never_displays_a_final_result(self):
        result = self.summary()
        result["groups"] = {"validation": result["groups"]["validation"]}
        scores = result["groups"]["validation"]["scores"]
        scores["selected"] = dict(scores["selected"], delayed=7)
        scores["control"] = scores["wait"]
        result["control"] = "matched-model"
        result["groups"]["validation"]["vsControl"] = dict(wins=3, losses=2, delta=.05, ci95=[-.01, .11])
        result["candidates"][0]["cue"] = "projected"
        result["opportunities"] = dict(misses=3, recoverable=2, multiple=1)
        result["candidates"][0].update(won=1, delayed=2, expiry=1, tried=1, agreed=3)
        result.update(decision="Final sets remain closed.", next="Review this validation check.")
        page = self.report(result)
        self.assertIn("Validation only", page)
        self.assertIn("7 of 20 validation starts", page)
        self.assertNotIn("test starts", page)
        self.assertNotIn("Primary test", page)
        self.assertNotIn("Unfamiliar reactions", page)
        self.assertIn("1 rescued, 0 lost", page)
        self.assertIn("2 delayed, 1 expired", page)
        self.assertIn("1 of 2 recoverable misses", page)
        self.assertIn("3 of 4 demonstrations", page)
        self.assertIn("matched-model", page)
        self.assertIn("rescued 3 and lost 2", page)
        self.assertIn("projected distance", page)

    @unittest.skipUnless(shutil.which("node"), "The optional replay needs Node")
    def test_contact_report_covers_every_start_and_run_on_three_development_plays(self):
        folder = Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory, "contacts.html")
            subprocess.run([sys.executable, folder / "report.py", "--contacts", "--out", target],
                           cwd=directory, check=True, stdout=subprocess.DEVNULL)
            page = target.read_text()
            self.assertIn("script-src 'sha256-", page)
            self.assertNotIn("<script src", page)
            raw = page.split('<script id="data" type="application/json">')[1].split("</script>")[0]
            cases = json.loads(raw)["cases"]
            self.assertEqual([c["seed"] for c in cases], [110463, 110033, 110413])
            for case in cases:
                self.assertEqual(len(case["grid"]), 11)
                self.assertTrue(all(len(group) == 9 for group in case["grid"]))
                start = case["grid"][0][0]["frames"][0]
                self.assertTrue(all(p["frames"][0] == start for group in case["grid"] for p in group))
            grid = cases[0]["grid"]
            self.assertEqual([[row[j]["received"] for j in (3, 4, 6)] for row in grid[:3]],
                             [[True, True, False], [False, False, True], [True, False, True]])

    @unittest.skipUnless(shutil.which("node"), "The optional replay needs Node")
    def test_replay_published_examples_and_refuse_stale_evidence(self):
        folder = Path(__file__).resolve().parent
        with tempfile.TemporaryDirectory() as directory:
            target = Path(directory, "plays.html")
            command = [sys.executable, folder / "report.py", "--with-plays", "--out", target]
            for name, policy, rescue, loss in [
                ("timing-pilot", "Frozen forecast", 300016, 300028),
                ("project-distance", "Selected model", 720106, 720362),
            ]:
                source = folder / "results" / name / "summary.json"
                subprocess.run([*command, source], cwd=directory, check=True, stdout=subprocess.DEVNULL)
                page = target.read_text()
                self.assertIn(f"{policy} vs immediate", page)
                self.assertIn(f"Rescue / Seed {rescue}", page)
                self.assertIn(f"Loss / Seed {loss}", page)
                self.assertEqual(page.count('<svg role="img"'), 4)
                self.assertNotIn("<script", page)
            source = folder / "results/project-distance/summary.json"
            copied = Path(directory, "summary.json")
            copied.write_bytes(source.read_bytes())
            subprocess.run([*command, copied], cwd=directory, check=True, stdout=subprocess.DEVNULL)
            fallback = target.read_text()
            self.assertIn("The selected weights are unavailable.", fallback)
            self.assertIn("Frozen forecast vs immediate", fallback)
            self.assertIn("Rescue / Seed 720040", fallback)

            def refuse(result, reason):
                copied.write_text(json.dumps(result))
                failed = subprocess.run([*command, copied], cwd=directory, capture_output=True, text=True)
                self.assertNotEqual(failed.returncode, 0)
                self.assertIn(reason, failed.stderr.lower())
                self.assertEqual(target.read_text(), fallback)

            result = json.loads(source.read_bytes())
            refuse(dict(result, data=dict(result["data"], baseline="wrong")), "forecast fingerprint")
            copied.with_name("frozen.json").write_bytes(source.with_name("frozen.json").read_bytes())
            refuse(dict(result, data=dict(result["data"], physics="wrong")), "physics")
            refuse(dict(result, fingerprint="wrong"), "selected fingerprint")
            example = next(e for e in result["groups"]["primary"]["examples"] if e["seed"] == 720106)
            example["slot"] += 1
            refuse(result, "slot")
            example["slot"] -= 1
            example["selected"], example["immediate"] = False, True
            refuse(result, "outcome")

    def test_history_compares_full_fingerprints_and_seed_ranges(self):
        def run(first, fingerprint, **changes):
            def group(seed):
                return dict(first=seed, n=10, scores=dict(selected=dict(received=6, delta=-.1)))
            claim = dict(first=first, end=first+20, policy=fingerprint, id="trial", method="m", plan="p")
            claim.update(changes)
            return dict(id="trial", selected="go", candidates=[dict(name="go", epoch=1)], train=40,
                        selection=10, claim=claim, fingerprint=fingerprint,
                        groups=dict(primary=group(first), unfamiliar=group(first+10), validation=group(1)),
                        data=dict(seconds=.1, reusedRows=50), resources=dict(seconds=3))

        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            key = "a" * 64
            for index, record in enumerate([run(100, key), run(100, key), run(100, key[:-1]+"b"),
                                            run(119, key), run(139, key), run(100, key, plan="q"),
                                            run(100, key, method="n"), run(100, key, method=None),
                                            run(100, key, method=None)]):
                folder = root / str(index)
                folder.mkdir()
                (folder / "summary.json").write_text(json.dumps(record))
            partial = self.summary()
            partial["groups"] = {"validation": partial["groups"]["validation"]}
            (root / "summary.json").write_text(json.dumps(partial))
            target = root / "history.html"
            compare = [sys.executable, Path(__file__).with_name("report.py").resolve(), "--history"]
            single = subprocess.run([*compare, root / "summary.json", root / "0/summary.json"],
                                    cwd=root, capture_output=True, text=True)
            self.assertNotEqual(single.returncode, 0)
            self.assertIn("at least two completed final evaluations", single.stderr)
            subprocess.run([*compare, root, root / "0/summary.json", "--out", target],
                           cwd=root, check=True, stdout=subprocess.DEVNULL)
            page = target.read_text()
            self.assertEqual(page.count("Repeat of run"), 1)
            self.assertIn("Repeat of run 1", page)
            self.assertEqual(page.count("Same policy and starts as run 1"), 4)
            self.assertIn("Different policy", page)
            self.assertIn("Overlaps run 1", page)
            self.assertIn("Distinct final starts", page)
            self.assertEqual(page.count("-10.00 pp"), 27)


if __name__ == "__main__":
    unittest.main()
