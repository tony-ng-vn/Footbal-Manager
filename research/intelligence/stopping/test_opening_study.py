"""Keep validation, publication and replay separate for matched opening studies."""
import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

import opening_study as lab


class OpeningStudyTest(unittest.TestCase):
    def setUp(self):
        temp = TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        self.study = lab.Study(root / "small", 100000, "a", "b", 100, ("a", "b"), ())
        self.study.results.mkdir(parents=True)
        self.study.output = root / "out"
        self.study.output.mkdir()
        self.frozen = dict(method="method", trees=["fitted"])
        lab.save(self.study.results / "frozen.json", self.frozen)

    def test_unmatched_lock_and_missing_validation_cannot_reach_final_scoring(self):
        with patch.object(self.study, "score") as score, patch.object(lab, "seal") as seal:
            with self.assertRaisesRegex(ValueError, "frozen"):
                self.study.confirm(dict(self.frozen, trees=["different"]), 0, models={})
            with self.assertRaisesRegex(ValueError, "validation"):
                self.study.confirm(self.frozen, 0, models={})
            score.assert_not_called()
            seal.assert_not_called()

    def test_change_of_delay_alone_does_not_pass_the_confirmation_gate(self):
        pair = dict(won=0, lost=0, changed=640)
        groups = dict(intermediate=dict(versus=dict(b=pair)))
        with self.assertRaisesRegex(ValueError, "validation"):
            self.study.check_gate(groups)
        pair["lost"] = 1
        self.study.check_gate(groups)

    def test_replay_rejects_changed_choices_before_opening_any_starts(self):
        lab.save(self.study.results / "summary.json", dict(choices="original"))
        lab.save(self.study.results / "choices.json", {"altered": []})
        with patch.object(self.study, "score") as score, patch.object(lab, "seal") as seal:
            with self.assertRaisesRegex(ValueError, "choices"):
                self.study.confirm(self.frozen, 0)
            score.assert_not_called()
            seal.assert_not_called()

    def test_confirmation_reserves_first_and_retries_only_the_same_study(self):
        holdouts = self.study.output / "holdouts.json"
        groups = dict(intermediate=dict(versus=dict(b=dict(won=1, lost=0, ci95=[-.1, .2], p=1))))
        receipt = dict(frozen=lab.digest(self.frozen), groups=groups)
        actions = dict(opening=dict(a=[1], b=[0]))
        lab.save(self.study.results / "validation.json", receipt)
        with (patch.object(lab, "ledger", return_value=holdouts),
              patch.object(lab, "published_claims", return_value=[]),
              patch.object(self.study, "method", return_value="method"),
              patch.object(self.study, "validate", return_value=receipt),
              patch.object(self.study, "score", side_effect=[TimeoutError, (groups, actions), (groups, actions)])):
            with self.assertRaises(TimeoutError):
                self.study.confirm(self.frozen, 0, models={})
            claim, = lab.read(holdouts)
            self.assertEqual((claim["first"], claim["end"]), (140000, 160000))
            self.assertFalse((self.study.output / "summary.json").exists())
            result = self.study.confirm(self.frozen, 0, models={})
            lab.save(self.study.results / "summary.json", result)
            lab.save(self.study.results / "choices.json", actions)
            self.assertEqual(result, self.study.confirm(self.frozen, 0))
            self.assertEqual(lab.read(holdouts), [claim])

    def test_all_reactions_are_scored_on_the_same_choices_from_the_opening(self):
        views = [[.1], [.2]]
        choices = {"a": [1, 0], "b": [0, 0]}
        hit, miss = [1, True, False, True], [0, False, False, False]
        groups = [{name: dict(ticks=t, immediate=miss, a=play, b=miss)
                   for name, t in zip(lab.PANELS, [2, 1, 0])} for play in [hit, miss]]
        with patch.object(self.study, "simulate", side_effect=[views, groups]) as sim:
            def choose(models, seen):
                self.assertEqual(seen, views)
                return choices
            result, actions = self.study.score(300, 2, 70, models=({}, choose))
            self.assertEqual(actions, {"opening": choices})
            self.assertEqual(sim.call_count, 2)
            self.assertEqual(sim.call_args.kwargs["choices"], choices)
            self.assertEqual([g["versus"]["b"]["won"] for g in result.values()], [1, 1, 1])
