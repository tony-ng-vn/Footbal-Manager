import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import study


class Checkpoints(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.folder = Path(directory.name)
        self.enterContext(patch.object(study, "OUTPUT", self.folder))
        self.enterContext(patch.object(study, "RESULTS", self.folder / "results"))
        self.enterContext(patch.object(study, "signature", return_value=("method", "runtime")))
        self.frozen = dict(method="method", counts={"motion": []})

    @patch("study.worker")
    def test_resume_reuses_only_matching_complete_episodes(self, worker):
        worker.return_value = [{"flip": 4}, {"flip": 6}]

        def run(key="runtime"):
            return study.block(100, 2, self.frozen, key, float("inf"), True)

        self.assertEqual(run(), worker.return_value)
        self.assertEqual(run(), worker.return_value)
        self.assertEqual(worker.call_count, 1)
        path, = self.folder.rglob("*.json")
        data = json.loads(path.read_bytes())
        data["rows"][0]["flip"] = 5
        path.write_text(json.dumps(data))
        self.assertEqual(run(), worker.return_value)
        self.assertEqual(worker.call_count, 2)
        self.frozen["counts"]["motion"].append(1)
        self.assertEqual(run(), worker.return_value)
        self.assertEqual(worker.call_count, 3)
        worker.return_value = [{"flip": 4}]
        with self.assertRaisesRegex(ValueError, "Incomplete"):
            run("new runtime")

    @patch("study.worker")
    def test_confirmation_needs_reviewed_validation_and_identical_calibration(self, worker):
        study.RESULTS.mkdir()
        study.save(study.RESULTS / "frozen.json", self.frozen)
        worker.return_value = self.frozen["counts"]
        with self.assertRaisesRegex(ValueError, "validation"):
            study.run("evaluate", float("inf"))
        self.assertTrue(all(c.kwargs["phase"] == "practice" for c in worker.call_args_list))
        worker.return_value = {"motion": [1]}
        with self.assertRaisesRegex(ValueError, "frozen"):
            study.run("validate", float("inf"))
        self.assertTrue(all(c.kwargs["phase"] == "practice" for c in worker.call_args_list))

    @patch("study.worker")
    def test_replay_requires_a_published_result_before_any_simulation(self, worker):
        with self.assertRaisesRegex(ValueError, "published"):
            study.run("replay", float("inf"))
        worker.assert_not_called()

    @patch("study.score")
    @patch("study.worker")
    def test_a_different_validation_trace_cannot_reach_confirmation(self, worker, score):
        study.RESULTS.mkdir()
        study.save(study.RESULTS / "frozen.json", self.frozen)
        worker.return_value = self.frozen["counts"]
        pair = dict(won=1, lost=0)
        stable = dict(versus=dict(neutral=pair))
        score.return_value = dict(groups=dict(intermediate=dict(persistent=stable)), trace="current")
        study.save(study.RESULTS / "validation.json", dict(score.return_value, trace="reviewed"))
        with self.assertRaisesRegex(ValueError, "reviewed validation"):
            study.run("evaluate", float("inf"))
        self.assertEqual([c.args[:2] for c in score.call_args_list], [(76030000, 512)])
