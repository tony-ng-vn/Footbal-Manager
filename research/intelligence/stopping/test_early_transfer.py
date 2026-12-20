"""Check the paired analysis and the guard in front of final simulation."""
import unittest
from unittest.mock import patch

import early_transfer as study


def play(ticks, early, current, backcast):
    return dict(run=ticks, early=early, current=current, backcast=backcast,
                first=[2, False, False], now=[0, True, True], recent=current, forecast=current)


class TransferTest(unittest.TestCase):
    def test_paired_outcomes_keep_both_directions_and_timing_only_changes(self):
        start = [2, True, False]
        wait = [3, False, False]
        clean = [4, True, True]
        group = study.summarize(110000, [play(2, start, wait, wait), play(6, wait, clean, wait),
                                         play(6, clean, start, clean), play(2, clean, clean, start)])
        self.assertEqual(group["scores"]["early"], dict(received=3, clean=2, delayed=3, won=0, lost=1))
        pair = group["versus"]["current"]
        self.assertEqual((pair["won"], pair["lost"], pair["delta"], pair["changed"], pair["p"]),
                         (1, 1, 0, 3, 1))
        self.assertEqual(group["examples"]["lost"],
                         dict(seed=110001, runMs=300, currentMs=400, earlyMs=300))
        self.assertEqual([r["backcastChanged"] for r in group["runs"]], [2, 0])
        self.assertEqual([r["backcastWon"] for r in group["runs"]], [1, 0])
        self.assertEqual([r["backcastLost"] for r in group["runs"]], [0, 0])
        self.assertEqual([r["n"] for r in group["runs"]], [2, 2])

    def test_transfer_requires_both_unfamiliar_groups_to_clear_both_thresholds(self):
        passed = dict(versus=dict(current=dict(ci95=[.001, .005], p=.04)))
        sparse = dict(versus=dict(current=dict(ci95=[.001, .005], p=.125)))
        self.assertIn("both unfamiliar", study.decision(dict(intermediate=passed, odd=passed)))
        self.assertNotIn("both unfamiliar", study.decision(dict(intermediate=passed, odd=sparse)))
        self.assertIn("did not establish", study.decision(dict(intermediate=sparse, odd=passed)))

    def test_changed_inputs_or_saved_choices_are_refused_before_evaluation(self):
        frozen = dict(method="same", trees={"early": "fit"}, inputs="same")
        with patch.object(study, "worker") as worker, patch.object(study, "seal") as seal:
            for changed in (dict(method="drift"), dict(trees={"early": "drift"}), dict(inputs="drift")):
                with self.assertRaisesRegex(ValueError, "frozen"):
                    study.evaluate(frozen, frozen | changed)
            with self.assertRaisesRegex(ValueError, "choices"):
                study.evaluate(frozen, frozen, choices={"early": [2]}, published={"choices": "drift"})
            worker.assert_not_called()
            seal.assert_not_called()


if __name__ == "__main__":
    unittest.main()
