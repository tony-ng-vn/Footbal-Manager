import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import study


class StudyTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        root = Path(temp.name)
        self.enterContext(patch.object(study, "OUTPUT", root))
        self.enterContext(patch.object(study, "RESULTS", root / "saved"))
        self.enterContext(patch.object(study, "signature", return_value=("method", "machine")))
        study.RESULTS.mkdir()

    def test_recover_whole_episodes_and_ignore_invalid_blocks(self):
        calls = []
        interrupt = True

        def play(first, n):
            nonlocal interrupt
            calls.append(first)
            if interrupt and len(calls) == 2:
                interrupt = False
                raise TimeoutError
            return [first + 16 * j for j in range(n)]

        def read(key):
            return list(study.batches(10, 5, 2, play, key, study.OUTPUT))

        with self.assertRaises(TimeoutError):
            read("one")
        expected = [10, 26, 42, 58, 74]
        self.assertEqual(read("one"), expected)
        self.assertEqual(calls, [10, 42, 42, 74])
        first = study.OUTPUT / "10-2.json"
        data = json.loads(first.read_bytes())
        data["rows"][0] += 1
        first.write_text(json.dumps(data))
        calls.clear()
        self.assertEqual(read("one"), expected)
        self.assertEqual(calls, [10])
        calls.clear()
        self.assertEqual(read("two"), expected)
        self.assertEqual(calls, [10, 42, 74])

    @patch("study.worker")
    def test_no_validation_or_final_simulation_before_review(self, worker):
        for mode in ("validate", "evaluate", "replay"):
            with self.assertRaises(ValueError):
                study.run(mode, float("inf"))
        study.save(study.RESULTS / "frozen.json", {"method": "different"})
        with self.assertRaisesRegex(ValueError, "method"):
            study.run("validate", float("inf"))
        study.save(study.RESULTS / "frozen.json", {"method": "method"})
        with self.assertRaisesRegex(ValueError, "validation"):
            study.run("evaluate", float("inf"))
        worker.assert_not_called()

    @patch("study.score")
    @patch("study.seal")
    def test_modified_validation_cannot_reserve_or_open_a_final_episode(self, seal, score):
        study.save(study.RESULTS / "frozen.json", {"method": "method"})
        study.save(study.RESULTS / "validation.json", {"trace": "wrong"})
        score.return_value = {"trace": "new"}
        with self.assertRaisesRegex(ValueError, "validation"):
            study.run("evaluate", float("inf"))
        self.assertEqual(score.call_count, 1)
        self.assertEqual(score.call_args.args[0], "validation")
        seal.assert_not_called()

    @patch("study.score")
    @patch("study.seal")
    @patch("study.check_gate")
    def test_replay_requires_a_published_claim_and_skips_cache_and_ledger(self, gate, seal, score):
        frozen = {"method": "method", "development": "dev"}
        validation = {"frozen": study.digest(frozen), "trace": "val"}
        study.save(study.RESULTS / "frozen.json", frozen)
        study.save(study.RESULTS / "validation.json", validation)
        with self.assertRaisesRegex(ValueError, "summary"):
            study.run("replay", float("inf"))
        score.assert_not_called()
        result = dict(claim=study.reservation(study.PLAN, study.digest(frozen), "method"),
                      frozen=study.digest(frozen), validation=study.digest(validation), trace="final")
        study.save(study.RESULTS / "summary.json", dict(result, validation="changed"))
        score.side_effect = [{"trace": "val"}, {"trace": "val"}, {"trace": "final"}]
        with self.assertRaisesRegex(ValueError, "validation"):
            study.run("replay", float("inf"))
        self.assertEqual(score.call_count, 1)
        study.save(study.RESULTS / "summary.json", result)
        self.assertEqual(study.run("replay", float("inf")), result)
        gate.assert_called_with(validation)
        self.assertEqual([c.args[0] for c in score.call_args_list], ["validation", "validation", "confirmation"])
        self.assertFalse(score.call_args.kwargs["cache"])
        seal.assert_not_called()
