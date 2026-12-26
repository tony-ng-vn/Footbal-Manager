"""Shared assertions for the independently loaded opening study test suites."""
import tempfile
from pathlib import Path
from unittest.mock import patch


def isolate(case, runner, signature=("locked", "local")):
    root = Path(case.enterContext(tempfile.TemporaryDirectory()))
    case.enterContext(patch.object(runner, "OUTPUT", root))
    case.enterContext(patch.object(runner, "RESULTS", root / "published"))
    case.enterContext(patch.object(runner, "signature", return_value=signature))
    runner.RESULTS.mkdir()
    return root


def require_review(case, runner):
    with patch.object(runner, "worker") as worker:
        for phase in ("validate", "evaluate", "replay"):
            with case.assertRaises(ValueError):
                runner.run(phase, float("inf"))
        runner.save(runner.RESULTS / "frozen.json", {"method": "different"})
        with case.assertRaisesRegex(ValueError, "method"):
            runner.run("validate", float("inf"))
        runner.save(runner.RESULTS / "frozen.json", {"method": runner.signature()[0]})
        with case.assertRaisesRegex(ValueError, "validation"):
            runner.run("evaluate", float("inf"))
        worker.assert_not_called()


def reject_changed_trace(case, runner, reservation):
    runner.save(runner.RESULTS / "frozen.json", {"method": runner.signature()[0]})
    runner.save(runner.RESULTS / "validation.json", {"trace": "original"})
    with patch.object(runner, "score", return_value={"trace": "altered"}) as score:
        with case.assertRaisesRegex(ValueError, "validation"):
            runner.run("evaluate", float("inf"))
        case.assertEqual(score.call_count, 1)
        case.assertEqual(score.call_args.args[0], "validation")
        reservation.assert_not_called()


def check_reservation(case, runner, expected_range):
    frozen = {"method": runner.signature()[0]}
    runner.save(runner.RESULTS / "frozen.json", frozen)
    runner.save(runner.RESULTS / "validation.json", dict(frozen=runner.digest(frozen), trace="validation"))
    order = []

    def score(stage, *args, **kwargs):
        order.append((stage, kwargs.get("cache", False)))
        return {"trace": stage}

    with (patch.object(runner, "score", side_effect=score),
          patch.object(runner, "check_gate", side_effect=lambda *a: order.append("gate")),
          patch.object(runner, "reserve", side_effect=lambda *a: order.append("reserve"))):
        result = runner.run("evaluate", float("inf"))
        case.assertEqual(order, [("validation", False), "gate", "reserve", ("confirmation", True)])
        case.assertEqual((result["claim"]["first"], result["claim"]["end"]), expected_range)
        runner.save(runner.RESULTS / "summary.json", result)
        order.clear()
        case.assertEqual(runner.run("replay", float("inf")), result)
        case.assertEqual(order, [("validation", False), "gate", ("confirmation", False)])
