"""Exercise stage boundaries on tiny development data without opening real finals."""
import contextlib
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import run
from protocol import PILOT, save, seal


class WorkflowTest(unittest.TestCase):
    def test_validation_resume_reuses_frozen_fit_and_checks_existing_summary(self):
        with tempfile.TemporaryDirectory() as tmp, contextlib.redirect_stdout(io.StringIO()):
            root = Path(tmp)
            config = root / "test.json"
            plan = json.loads(PILOT.read_bytes())
            plan.update(id="test", first=990000, train=4, selection=3, validation=2, primary=2, unfamiliar=2,
                        candidates=plan["candidates"][:1], epochs=1, workers=1)
            save(config, plan)
            folder = root / plan["id"]
            args = run.argparse.Namespace(config=config, resume=False, repeat=None, live=False,
                                          validate_only=True, max_seconds=60)
            # The final two groups are stubs. Only development samples are simulated.
            with patch.object(run, "RUNS", root), patch.object(run, "ledger", return_value=root / "used.json"):
                self.assertIsNone(run.run(args))
                self.assertFalse((root / "used.json").exists())
                before = (folder / "data.json").read_bytes()
                args.resume = True
                args.validate_only = False

                def fake(program, script, path, **request):
                    self.assertEqual(request["phase"], "evaluate")
                    return dict(n=2, first=request["first"], scores=dict(selected=dict(
                        won=0, lost=0, received=1, ci95=None, p=1, delayed=0, expiry=0)))

                with patch.object(run, "worker", side_effect=fake) as calls:
                    target = run.run(args)
                    self.assertEqual(calls.call_count, 2)
                    result = json.loads(target.read_bytes())
                    self.assertEqual(result["resources"]["attempts"], 2)
                    target.unlink()
                    self.assertEqual(run.run(args), target)
                    self.assertEqual(json.loads(target.read_bytes()), result)
                    self.assertEqual(calls.call_count, 2)
                    result["groups"]["primary"]["scores"]["selected"]["received"] = -42
                    save(target, result)
                    with self.assertRaisesRegex(ValueError, "summary"):
                        run.run(args)
                self.assertEqual(before, (folder / "data.json").read_bytes())

    def test_different_scoring_rules_cannot_reuse_a_frozen_policy(self):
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
