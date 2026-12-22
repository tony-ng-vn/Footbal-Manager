"""Score fixed screen-time offsets against hand-labelled local presentation frames."""
import csv
import gzip
import hashlib
import json
import math
from pathlib import Path
from statistics import mean
import subprocess
import sys


def read(revision, name, file="motion.json"):
    raw = subprocess.check_output(["git", "show", f"{revision}:research/human-motion/experiment-{name}/{file}"])
    return json.loads(gzip.decompress(raw) if file.endswith(".gz") else raw)


def check_movie(path):
    with open(path, "rb") as movie:
        if hashlib.file_digest(movie, "sha256").hexdigest() != "af0f712ba6a98c3ad9cf6025506fd1fdf48cf8386299fb28d9da1bdb48106a39":
            raise ValueError("Marks belong to a different movie")
    probe = json.loads(subprocess.check_output([
        "ffprobe", "-v", "error", "-select_streams", "v:0", "-show_entries",
        "stream=time_base,start_pts,width,height:packet=pts", "-of", "json", path]))
    stream = probe["streams"][0]
    assert (stream["time_base"], stream["start_pts"], stream["width"], stream["height"]) == ("1/600", 0, 3566, 1996)
    return {p["pts"] for p in probe["packets"]}


def score(rows, marks, shift):
    distances = [[], []]
    for t, face, ball in rows:
        target = t * 600 + shift
        pts = min(marks, key=lambda p: abs(p - target))
        assert abs(pts - target) < 30
        for errors, point, local in zip(distances, (face, ball), marks[pts]):
            if point is not None:
                errors.append(math.dist(point, local))
    return " ".join(f"{mean(ds):5.2f} ({len(ds)})" for ds in distances)


def main():
    pts = check_movie(sys.argv[1])
    with Path(__file__).with_name("marks.csv").open() as file:
        table = csv.reader(file)
        next(table)
        marks = {p: ((x, y), (u, v)) for p, x, y, u, v in (map(int, r) for r in table)}
    assert marks.keys() <= pts
    a = read("a5648f0", "a")
    old = read("b608eee", "a")
    def scaled(p):
        return (p[0], p[1] * 254 / 245) if p else None
    def observations(export):
        return [(r["time"], scaled(r["Head"]), scaled(r["ball"])) for r in export["observed"]["manualPixels"]]
    side = observations(a)
    assert side == observations(old)
    assert len(a["inferred"]["frames"]) == 52
    b = read("63548c6", "b")["frames"]
    raw = read("63548c6", "b", "detections.json.gz")["match.23"]["frames"]
    close = []
    for row, detection in zip(b, raw, strict=True):
        assert row["t"] == detection["t"]
        if not detection["accepted"]:
            assert row["hipUV"] is None
            continue
        l, r = detection["crop"]
        x, y = detection["image"][0][:2]
        nose = ((l + x * (r - l)) * 454 / detection["size"][0], y * 254)
        ball = row["ballUVR"]
        close.append((row["t"], nose, (454 * ball[0], 254 * ball[1]) if ball else None))
    assert len(close) == 17 and len(read("63548c6", "b", "drill.json")["frames"]) == 24
    for name, rows, split, offset, step in [("A", side, 6, -230, 48), ("B", close, 7, -120, 50)]:
        print(name, "offset ticks | early face, ball | later face, ball (mean px and count)")
        for shift in (0, offset - step, offset - 10, offset, offset + 10, offset + step):
            print(shift, score(rows[:split], marks, shift), score(rows[split:], marks, shift), sep=" | ")
            if name == "B":
                print("  later excluding last:", score(rows[split:-1], marks, shift))


if __name__ == "__main__":
    main()
