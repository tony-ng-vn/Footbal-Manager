"""Exercise stage boundaries on tiny development data without opening real finals."""
import argparse
import contextlib
import io
import json
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import run
from protocol import PILOT, save, seal


class WorkflowTest(unittest.TestCase):
    def test_json_only_review_requires_the_exact_scores_but_no_page(self):
        with tempfile.TemporaryDirectory() as tmp:
            folder = Path(tmp)
            scores = dict(id="study")
            self.assertFalse(run.review_ready(folder, scores, "json"))
            save(folder / "validation.json", scores)
            self.assertTrue(run.review_ready(folder, scores, "json"))
            self.assertFalse(run.review_ready(folder, scores, "html"))
            with self.assertRaisesRegex(ValueError, "validation.json"):
                run.review_ready(folder, dict(id="changed"), "json")

    def test_archive_without_git_uses_its_local_reservations(self):
        with tempfile.TemporaryDirectory() as tmp, patch.object(run, "ROOT", Path(tmp)), \
                patch.object(run.subprocess, "run", side_effect=FileNotFoundError):
            self.assertEqual(run.ledger(), run.RUNS / "holdouts.json")
            Path(tmp, ".git").touch()
            with self.assertRaises(FileNotFoundError):
                run.ledger()

    def test_replay_requires_the_published_plan_and_exact_weights_without_training(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            plan = json.loads(PILOT.read_bytes())
            root = Path(tmp)
            store = root / plan["id"]
            store.mkdir()
            frozen = dict(model="committed weights")
            save(store / "frozen.json", frozen)
            groups = {name: dict(first=start, n=plan[name]) for name, start in (
                ("validation", 270000), ("primary", plan["first"]),
                ("unfamiliar", plan["first"] + plan["primary"]))}
            method = run.digest([run.signature(), "physics"])
            claim = seal(root / "claims.json", plan, run.digest(frozen), method=method)
            save(store / "summary.json", dict(groups=groups, claim=claim, data=dict(physics="physics")))

            def score(program, script, folder, **request):
                self.assertEqual((program, request["phase"]), ("node", "evaluate"))
                self.assertEqual(request["frozen"], frozen)
                return dict(first=request["first"], n=request["n"])

            with patch.object(run, "RESULTS", root), patch.object(run, "worker", side_effect=score) as calls:
                self.assertEqual(run.replay(plan, 99), store / "summary.json")
                with self.assertRaises(ValueError):
                    run.replay(dict(plan, first=plan["first"] + 1), 99)
                save(store / "frozen.json", dict(model="another fit"))
                with self.assertRaises(ValueError):
                    run.replay(plan, 99)
                self.assertEqual(calls.call_count, 3)

    def test_validation_resume_reuses_frozen_fit_and_checks_existing_summary(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            root = Path(tmp)
            config = root / "test.json"
            plan = json.loads(PILOT.read_bytes())
            plan.update(id="test", first=990000, train=4, selection=3, validation=2, primary=2, unfamiliar=2,
                        candidates=[dict(plan["candidates"][0], name="student", mode="imitate", cue="projected"),
                                    dict(plan["candidates"][0], name="control", mode="imitate", cue="current")],
                        control="control", epochs=1, workers=1)
            save(config, plan)
            folder = root / plan["id"]
            args = argparse.Namespace(config=config, resume=False, repeat=None, live=False, replay=False,
                                      validate_only=True, no_report=False, max_seconds=60)
            # The final two groups are stubs. Only development samples are simulated.
            with patch.object(run, "RUNS", root), patch.object(run, "ledger", return_value=root / "used.json"):
                def fail_checkpoint(path, value):
                    if path.name == "progress.json":
                        raise OSError("Checkpoint write failed")
                    save(path, value)

                with patch.object(run, "save", side_effect=fail_checkpoint), patch.object(run, "worker") as worker:
                    with self.assertRaisesRegex(OSError, "Checkpoint write"):
                        run.run(args)
                    worker.assert_not_called()
                self.assertTrue((folder / "run.json").is_file())
                self.assertFalse((folder / "progress.json").exists())
                args.resume = True
                args.validate_only = False
                with patch.object(run, "worker", side_effect=TimeoutError):
                    with self.assertRaises(TimeoutError):
                        run.run(args)
                # A bare resume after an interrupted validation must still stop for review.
                with patch.object(run, "seal", side_effect=AssertionError("Premature final evaluation")):
                    preview = run.run(args)
                    preview.unlink()
                    self.assertEqual(run.run(args), preview)
                    # Interruption after JSON export, before or during HTML rendering.
                    page = preview.with_suffix(".html")
                    self.assertFalse(page.exists())
                    with patch.object(run, "worker", side_effect=AssertionError("Unexpected work")), \
                            patch.object(sys, "argv", ["run.py", "--config", str(config), "--resume"]):
                        run.main()
                        complete = page.read_bytes()
                        self.assertIn(b"Validation only", complete)
                        page.write_bytes(complete[:80])
                        run.main()
                        self.assertEqual(page.read_bytes(), complete)
                self.assertEqual(preview, folder / "validation.json")
                validated = json.loads(preview.read_bytes())
                self.assertEqual(set(validated["groups"]), {"validation"})
                self.assertNotIn("claim", validated)
                self.assertFalse((folder / "summary.json").exists())
                self.assertFalse((root / "used.json").exists())
                before = (folder / "data.json").read_bytes()
                self.assertTrue(all(0 <= row["teacher"] <= 10 for row in json.loads(before)["train"]))
                frozen = json.loads((folder / "frozen.json").read_bytes())
                self.assertEqual(frozen["control"]["cue"], "current")
                self.assertEqual((frozen["model"]["mode"], len(frozen["model"]["weights"]["w1"][0])),
                                 ("direct", 7))
                # Check runtime and baseline before reserving final starts.
                with patch.object(run, "worker", side_effect=ValueError("changed simulator")):
                    with self.assertRaisesRegex(ValueError, "changed simulator"):
                        run.run(args)
                self.assertFalse((root / "used.json").exists())

                def fake(program, script, path, **request):
                    if request["phase"] == "check":
                        self.assertEqual(request["baseline"], validated["data"]["baseline"])
                        self.assertEqual(request["simulator"], validated["data"]["simulator"])
                        return True
                    self.assertEqual(request["phase"], "evaluate")
                    return dict(n=2, first=request["first"], scores=dict(selected=dict(
                        won=0, lost=0, received=1, ci95=None, p=1, delayed=0, expiry=0)))

                with patch.object(run, "worker", side_effect=fake) as calls:
                    target = run.run(args)
                    self.assertEqual(calls.call_count, 3)
                    result = json.loads(target.read_bytes())
                    self.assertEqual(result["resources"]["attempts"], 4)
                    self.assertEqual(result["resources"]["interrupted"], 2)
                    self.assertEqual(result["fingerprint"], validated["fingerprint"])
                    target.unlink()
                    self.assertEqual(run.run(args), target)
                    self.assertEqual(json.loads(target.read_bytes()), result)
                    self.assertEqual(calls.call_count, 3)
                    result["groups"]["primary"]["scores"]["selected"]["received"] = -42
                    save(target, result)
                    with self.assertRaisesRegex(ValueError, "summary"):
                        run.run(args)
                self.assertEqual(before, (folder / "data.json").read_bytes())

    def test_different_scoring_rules_cannot_reuse_a_frozen_policy(self):
        source = run.signature()
        for path in run.RESULTS.glob("*/summary.json"):
            saved = json.loads(path.read_bytes())
            physics = saved["data"]["physics"]
            method = saved["claim"]["method"]
            self.assertEqual(run.scoring_method(source, physics), method)
            self.assertNotEqual(run.scoring_method(source + "x", physics), method)
            self.assertNotEqual(run.scoring_method(source, physics + "x"), method)
        with tempfile.TemporaryDirectory() as tmp:
            plan = json.loads(PILOT.read_bytes())
            path = Path(tmp) / "ledger.json"
            seal(path, plan, "policy", method="same constraints")
            with self.assertRaisesRegex(ValueError, "already"):
                seal(path, plan, "policy", method="other constraints")

    def test_sparse_disagreements_do_not_establish_transfer(self):
        tiny = dict(scores=dict(selected=dict(won=4, lost=0, ci95=[.000109, .009891], p=.125)))
        decision, _ = run.interpretation(dict(primary=tiny, unfamiliar=tiny))
        self.assertNotIn("gained receptions", decision)


if __name__ == "__main__":
    unittest.main()
