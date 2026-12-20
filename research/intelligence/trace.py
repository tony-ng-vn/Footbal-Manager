"""Replay the selected CPU fit and export every epoch for the browser lesson."""
import json
from pathlib import Path

import train

root = Path(__file__).parent
records = []
evaluate = train.evaluate


def capture(model, valid, epoch):
    metrics = evaluate(model, valid, epoch)
    records.append(dict(**metrics, weights=train.export(model)))
    return metrics


if __name__ == "__main__":
    train.evaluate = capture
    train.main()
    if len(records) != 61:
        raise ValueError("Run one complete 60-epoch fit without resume")
    for i, name in [(0, "untrained"), (1, "early"), (55, "best")]:
        if records[i]["weights"] != json.loads((root / "checkpoints" / f"{name}.json").read_text()):
            raise ValueError(f"Different weights at epoch {i}")
    train.write(root / "results" / "epochs.json", records)
