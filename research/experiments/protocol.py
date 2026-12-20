"""Controls shared by the CPU sweep and its held-out evaluation."""
import hashlib
import json
import re
from contextlib import contextmanager
from fcntl import LOCK_EX, LOCK_NB, flock
from pathlib import Path

PILOT = Path(__file__).with_name("pilot.json")
VALIDATION_FIRST = 270000


def encode(value):
    return json.dumps(value, sort_keys=True, separators=(",", ":"), allow_nan=False).encode()


def digest(value):
    return hashlib.sha256(encode(value)).hexdigest()


def save(path, value):
    # The caller holds the run or ledger lock. Readers see only complete files.
    temp = path.with_suffix(".tmp")
    temp.write_bytes(encode(value) + b"\n")
    temp.replace(path)


@contextmanager
def exclusive(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("a") as handle:
        try:
            flock(handle, LOCK_EX | LOCK_NB)
        except BlockingIOError:
            raise ValueError(f"Another run owns {path}. Retry when it finishes.") from None
        yield


def identifier(name):
    if not isinstance(name, str) or not re.fullmatch("[a-z0-9][a-z0-9-]{0,47}", name):
        raise ValueError("Use a short lowercase name with letters, digits or hyphens")
    return name


def integer(name, value, low, high):
    if type(value) is not int or not low <= value <= high:
        raise ValueError(f"Expected {name} between {low} and {high}")


def check(plan):
    # Reserve the published 002 training and selection pools for development.
    # Fresh audit starts in 270000..279999 never enter the checkpoint selector.
    limits = dict(train=4000, selection=800, validation=10000, primary=10000, unfamiliar=10000,
                  workers=4, maxSeconds=3600, epochs=100, batch=4096)
    fields = set(limits) | {"id", "hypothesis", "first", "candidates"}
    if not isinstance(plan, dict) or set(plan) - {"validationFirst", "validationOnly", "control"} != fields:
        raise ValueError("Expected the fields in pilot.json, with no unknown settings")
    if type(plan.get("validationOnly", False)) is not bool:
        raise ValueError("Expected validationOnly to be true or false")
    for name, limit in limits.items():
        integer(name, plan[name], 1, limit)
    integer("validationFirst", plan.get("validationFirst", VALIDATION_FIRST), VALIDATION_FIRST,
            280000 - plan["validation"])
    integer("first", plan["first"], 300000, 1000000 - plan["primary"] - plan["unfamiliar"])
    identifier(plan["id"])
    if not isinstance(plan["hypothesis"], str) or not plan["hypothesis"].strip():
        raise ValueError("State a hypothesis before running")
    candidates = plan["candidates"]
    if not isinstance(candidates, list) or not 1 <= len(candidates) <= 12:
        raise ValueError("Specify one to twelve candidate settings")
    names = set()
    for c in candidates:
        if not isinstance(c, dict) or set(c) - {"cue"} != {"name", "seed", "hidden", "lr", "mode"}:
            raise ValueError("Expected name, seed, hidden, lr and mode per candidate")
        if "cue" in c and (c["cue"] not in ("current", "projected")
                           or c["mode"] not in ("direct", "change", "imitate")):
            raise ValueError("Only opening policies can add a current or projected distance cue")
        name = identifier(c["name"])
        if name in names or c["mode"] not in ("direct", "change", "imitate", "snapshot", "repeated"):
            raise ValueError("Use distinct candidate names and a supported timing mode")
        names.add(name)
        integer("seed", c["seed"], 0, 2**32 - 1)
        integer("hidden", c["hidden"], 1, 128)
        if type(c["lr"]) not in (float, int) or not 0 < c["lr"] <= 1:
            raise ValueError("Expected a learning rate in (0, 1]")
    if "control" in plan and identifier(plan["control"]) not in names:
        raise ValueError("The matched control must name a candidate")


def choose(candidates):
    # Epoch loss breaks ties within a fit. Comparing losses across objectives
    # would reward the easiest prediction target.
    return max(candidates, key=lambda c: (c["received"], -c["lost"]))


def reservation(plan, policy_hash, method):
    if plan.get("validationOnly"):
        raise ValueError("This study ends at validation")
    first = plan["first"]
    end = first + plan["primary"] + plan["unfamiliar"]
    return dict(first=first, end=end, id=plan["id"], policy=policy_hash, method=method,
                plan=digest({k: v for k, v in plan.items() if k not in ("workers", "maxSeconds")}))


def seal(path, plan, policy_hash, *, method, published=()):
    """Claim the whole final range before either condition is opened."""
    claim = reservation(plan, policy_hash, method)
    with exclusive(path.with_suffix(".lock")):
        existing = json.loads(path.read_bytes()) if path.exists() else []
        for prior in [*published, *existing]:
            if max(claim["first"], prior["first"]) < min(claim["end"], prior["end"]) and claim != prior:
                raise ValueError(f"Final seeds already used by {prior['id']}. Choose a fresh range and run id "
                                 "or use --replay with the published configuration and weights.")
        if claim not in existing:
            save(path, [*existing, claim])
    return claim
