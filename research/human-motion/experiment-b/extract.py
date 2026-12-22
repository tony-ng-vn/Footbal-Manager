"""Local video (PTS via ffprobe) or timestamp-named JPEG samples -> native detections."""

import argparse
import hashlib
import json
import resource
import subprocess
import time
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np


def frames(path, start, end, hz):
    if path.is_dir():
        for file in sorted(path.glob("*.jpg"), key=lambda f: float(f.stem)):
            t = float(file.stem)
            if start <= t < end:
                yield t, cv2.imread(str(file))
        return
    pts = json.loads(
        subprocess.check_output(
            [
                "ffprobe",
                "-v",
                "error",
                "-select_streams",
                "v:0",
                "-show_frames",
                "-show_entries",
                "frame=best_effort_timestamp_time",
                "-of",
                "json",
                str(path),
            ]
        )
    )
    video = cv2.VideoCapture(str(path))
    target = start
    for frame in pts["frames"]:
        t = float(frame["best_effort_timestamp_time"])
        if t >= end:
            break
        if not video.grab():
            raise ValueError("Decode failed")
        if t + 1e-6 >= target:
            ok, image = video.retrieve()
            if not ok:
                raise ValueError("Frame unavailable")
            yield t, image
            target += (1 + int((t + 1e-6 - target) * hz)) / hz
    video.release()


def candidate(image, radius):
    # White circle hypothesis only. Stripes, socks and boots also produce candidates.
    grey = cv2.cvtColor(image, cv2.COLOR_BGR2GRAY)
    circles = cv2.HoughCircles(
        cv2.GaussianBlur(grey, (5, 5), 1),
        cv2.HOUGH_GRADIENT,
        1.2,
        radius * 2,
        param1=90,
        param2=20,
        minRadius=int(0.8 * radius),
        maxRadius=int(1.2 * radius),
    )
    if circles is not None:
        h, w = grey.shape
        for x, y, r in circles[0]:
            theta = np.arange(0, 6.28, 0.2)
            rim = image[
                np.clip((y + 1.35 * r * np.sin(theta)).astype(int), 0, h - 1),
                np.clip((x + 1.35 * r * np.cos(theta)).astype(int), 0, w - 1),
            ].astype(float)
            if np.mean(rim[:, 1] > rim[:, 2] + 12) < 0.42:
                continue
            if y > 0.55 * h and grey[int(y), int(x)] > 125:
                return [float(x / w), float(y / h), float(r / h)]


def run(args):
    path = args.input
    source = {
        "name": args.name or path.name,
        "interval": [args.start, args.end],
        "sha256": None,
        "timeBasis": "sample labels",
    }
    if path.is_file():
        with path.open("rb") as f:
            source.update(
                sha256=hashlib.file_digest(f, "sha256").hexdigest(),
                timeBasis="ffprobe best_effort_timestamp_time",
            )
    started = time.perf_counter()
    rows = []
    x, y, width = args.roi
    cv2.setNumThreads(1)
    with mp.solutions.pose.Pose(static_image_mode=True, model_complexity=1) as model:
        for t, image in frames(path, args.start, args.end, args.hz):
            h, w = image.shape[:2]
            lo, hi = (
                max(0, round((x - width / 2) * w)),
                min(w, round((x + width / 2) * w)),
            )
            crop = image[:, lo:hi]
            result = model.process(cv2.cvtColor(crop, cv2.COLOR_BGR2RGB))
            row = {
                "t": t,
                "size": [w, h],
                "crop": [lo, hi],
                "accepted": False,
                "ball": None,
            }
            if args.radius:
                row["ball"] = candidate(image, args.radius * h / 540)
            if result.pose_landmarks:
                for key, data in [
                    ("image", result.pose_landmarks),
                    ("relative", result.pose_world_landmarks),
                ]:
                    row[key] = [[p.x, p.y, p.z, p.visibility] for p in data.landmark]
                u, v = np.mean(np.array(row["image"])[23:25, :2], axis=0)
                u = (lo + u * (hi - lo)) / w
                # Only advance the search window after a plausible hip association.
                if abs(u - x) < width * 0.32 and abs(v - y) < 0.24:
                    row["accepted"] = True
                    if width < 1:
                        x, y = u, v
            rows.append(row)
    if len(rows) < 2:
        raise ValueError("Need at least two samples")
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(
        json.dumps(
            {
                "source": source,
                "frames": rows,
                "seconds": time.perf_counter() - started,
                "peakKiB": resource.getrusage(resource.RUSAGE_SELF).ru_maxrss,
            }
        )
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("input", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("start", type=float)
    parser.add_argument("end", type=float)
    parser.add_argument("--hz", type=float, default=12)
    parser.add_argument("--name")
    parser.add_argument("--roi", nargs=3, type=float, default=[0.5, 0.5, 1])
    parser.add_argument(
        "--radius", type=float, help="expected ball radius at 540px height"
    )
    run(parser.parse_args())
