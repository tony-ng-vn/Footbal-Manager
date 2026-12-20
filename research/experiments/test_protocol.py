"""Protect the pilot's evaluation boundary before spending any simulation time."""
import json
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory

from protocol import check, seal, choose


class PilotProtocol(unittest.TestCase):
    def setUp(self):
        self.plan = json.loads(Path(__file__).with_name("pilot.json").read_bytes())

    def test_reject_aliases_ambiguous_models_and_unbounded_runs(self):
        plan = self.plan
        check(plan)
        for changes in [dict(first=240000), dict(first=2**32), dict(workers=True), dict(epochs=-1),
                        dict(maxSeconds=0), dict(train=4001), dict(id="../outside"), dict(epoch=4),
                        dict(validationOnly=1),
                        dict(candidates=plan["candidates"] * 2),
                        dict(candidates=[dict(plan["candidates"][0], lr=float("nan"))])]:
            with self.subTest(changes=changes), self.assertRaises(ValueError):
                check(dict(plan, **changes))

    def test_reopen_only_the_frozen_policy_and_detect_partial_overlap(self):
        with TemporaryDirectory() as tmp:
            ledger = Path(tmp) / "used.json"
            plan = self.plan
            with self.assertRaisesRegex(ValueError, "ends at validation"):
                seal(ledger, dict(plan, validationOnly=True), "model-a", method="a")
            self.assertFalse(ledger.exists())
            used = seal(ledger, plan, "model-a", method="a")
            self.assertEqual(used, seal(ledger, plan, "model-a", method="a"))
            with self.assertRaisesRegex(ValueError, "already"):
                seal(ledger, plan, "model-b", method="a")
            other = dict(plan, id="another", first=plan["first"] + plan["primary"] - 1)
            with self.assertRaisesRegex(ValueError, "already"):
                seal(ledger, other, "model-a", method="a")
            other["first"] = plan["first"] + plan["primary"] + plan["unfamiliar"]
            seal(ledger, other, "model-b", method="a")
            with self.assertRaisesRegex(ValueError, "already"):
                seal(Path(tmp) / "fresh.json", plan, "model-b", method="a", published=[used])
            self.assertEqual(len(json.loads(ledger.read_bytes())), 2)

    def test_paired_plan_uses_a_separate_validation_pool(self):
        plan = json.loads(Path(__file__).with_name("paired.json").read_bytes())
        check(plan)
        check(json.loads(Path(__file__).with_name("imitation.json").read_bytes()))
        projection = json.loads(Path(__file__).with_name("projection.json").read_bytes())
        check(projection)
        with self.assertRaises(ValueError):
            check(dict(projection, control="unknown"))
        with self.assertRaises(ValueError):
            check(dict(plan, candidates=[dict(plan["candidates"][0], cue="actual")]))
        for first in (110000, 279999, 300000):
            with self.assertRaises(ValueError):
                check(dict(plan, validationFirst=first))

    def test_select_by_receptions_then_losses_then_declared_order(self):
        fits = [dict(received=7, lost=0), dict(received=8, lost=2),
                dict(received=8, lost=1), dict(received=8, lost=1)]
        self.assertIs(choose(fits), fits[2])


if __name__ == "__main__":
    unittest.main()
