"""Rebuild review patches and verify them against the base using a private index only."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tempfile

folder = Path(os.environ["K"])
phase = Path(os.environ["D"])
sources = Path("research/phase1/keeper")
base = "fa0d8af952a83b95c6d4e3617247448be6d6aa90"
joint = (phase / "Joint.patch").read_bytes()
freeze = json.loads((phase / "receipts/joint-freeze.json").read_text())
digest = lambda data: hashlib.sha256(data).hexdigest()
assert digest(joint) == freeze["patch"] == "9807311a9cdc2d7d9c83647897669b70e5308f266b6550cdf909970b3ba1bad7"
assert freeze["base"] == base

def git(*args, env=None):
    return subprocess.check_output(["git", *args], env=env)

assert git("rev-parse", "HEAD").decode().strip() == base
git("diff", "--check", "HEAD", "--", "src", "tests")
assert sorted(git("diff", "--name-only", "HEAD", "--", "src", "tests").decode().splitlines()) == sorted(freeze["after"])
parts = []
scripts = sorted(sources.iterdir())
for path in scripts:
    assert path.is_file() and not path.is_symlink() and path.suffix in {".mjs", ".js", ".sh", ".html"}
    path.read_bytes().decode("ascii")
    result = subprocess.run(["git","diff","--no-index","--no-ext-diff","--binary","--","/dev/null",str(path)], stdout=subprocess.PIPE)
    assert result.returncode == 1 and result.stdout.startswith(b"diff --git a/research/phase1/keeper/")
    parts.append(result.stdout)
extra = b"".join(parts)
whole = joint + extra
assert b"/Users/" not in whole and b".entire" not in whole
expected = sorted([str(path) for path in scripts] + list(freeze["after"]))
for name, data in [("keeper-only.patch", extra), ("keeper.patch", whole)]:
    path = folder / name
    path.write_bytes(data)
    git("apply", "--reverse", "--check", "--whitespace=error-all", str(path))
    print(name, len(data), digest(data))

# Use temporary objects and a temporary index, with no working tree updates.
objects = git("rev-parse", "--path-format=absolute", "--git-path", "objects").decode().strip()
with tempfile.TemporaryDirectory(prefix="patch-check.",dir=folder) as tmp:
    work = Path(tmp)
    (work / "objects").mkdir()
    env = dict(os.environ, GIT_INDEX_FILE=str(work / "index"),
               GIT_OBJECT_DIRECTORY=str(work / "objects"),
               GIT_ALTERNATE_OBJECT_DIRECTORIES=objects)
    git("read-tree", base, env=env)
    path = str(folder / "keeper.patch")
    git("apply", "--cached", "--check", "--whitespace=error-all", path, env=env)
    git("apply", "--cached", "--whitespace=error-all", path, env=env)
    git("diff", "--cached", "--check", base, env=env)
    files = git("diff", "--cached", "--name-only", base, env=env).decode().splitlines()
    assert sorted(files) == expected
    checksums = []
    for name in expected:
        output = git("show", ":" + name, env=env)
        assert output == Path(name).read_bytes()
        if name in freeze["after"]:
            assert digest(output) == freeze["after"][name]
        checksums.append(digest(output) + "  " + name)
    (folder / "source.sha256").write_text("\n".join(checksums)+"\n")
    git("apply", "--cached", "--reverse", "--check", path, env=env)
    git("apply", "--cached", "--reverse", path, env=env)
    assert git("diff","--cached","--name-only",base,env=env) == b""
    print("Forward and reverse verified on", base)
    print("All",len(expected),"applied files matched this checkout byte for byte.")
    print("The first",len(joint),"bytes are Joint.patch.",len(scripts),"new study files follow.")
    print("The temporary index returned exactly to the reviewed tree.")
