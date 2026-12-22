"""Create or compare delivery patches using only a disposable index and objects."""
from pathlib import Path
import hashlib, json, os, subprocess as sp, sys, tempfile

out = Path(__file__).resolve().parent
lab = Path("research/phase1/choice")
base = "fa0d8af952a83b95c6d4e3617247448be6d6aa90"
expected = "e512e3b397bc5f1c1ee56f41ac8f65bfc87c25de"
approved = "2229b05eca02ff3f4fadda3f88d706d28cdd19dec66a41ce63cac52c6974b224"
candidate = (out.parent / "candidate/candidate.patch").read_bytes()
save = sys.argv[1:] == ["--save"]
assert save or not sys.argv[1:]
def sha(data):
    return hashlib.sha256(data).hexdigest()
def git(*args, env=None, data=None):
    return sp.check_output(["git","-c","core.fsmonitor=false","-c","color.ui=never",*args],
                           input=data, env=env)
def live(*args):
    return git(*args).decode().strip()
def save_or_check(name, data):
    path = out / name
    if save:
        with path.open("xb") as f:
            f.write(data)
    else:
        assert path.read_bytes() == data, name

assert sha(candidate) == approved and candidate.endswith(b"\n")
assert live("rev-parse","HEAD") == base
assert live("rev-parse","--show-toplevel") == str(Path.cwd())
assert not live("diff","--cached","--name-only")
git("diff","--check",base)
new = sorted(str(f) for f in lab.iterdir())
assert len(new) == 22
for name in new:
    f = Path(name)
    assert f.is_file() and not f.is_symlink() and f.suffix in [".sh",".mjs",".ts",".md",".css",".html"]
    assert f.read_bytes().isascii() and f.stat().st_size < 50000, name
base_tree = live("rev-parse","HEAD^{tree}")
source_paths = set(live("diff","--name-only",base).splitlines())
source_paths.update(live("ls-files","--others","--exclude-standard","--","player.html","research/phase1").splitlines())
objects = live("rev-parse","--path-format=absolute","--git-path","objects")
with tempfile.TemporaryDirectory(dir=out, prefix="index-proof-") as tmp:
    local = Path(tmp) / "objects"
    local.mkdir()
    env = dict(os.environ, GIT_OPTIONAL_LOCKS="0", GIT_INDEX_FILE=tmp+"/index",
               GIT_OBJECT_DIRECTORY=str(local), GIT_ALTERNATE_OBJECT_DIRECTORIES=objects)
    def tmpgit(*args, data=None):
        return git(*args, env=env, data=data)
    def tree():
        return tmpgit("write-tree").decode().strip()
    def apply(block, reverse=False):
        flags = ["apply","--cached","--whitespace=error-all"]
        if reverse:
            flags.append("--reverse")
        tmpgit(*flags,"--check","-",data=block)
        tmpgit(*flags,"-",data=block)
    tmpgit("read-tree",base)
    apply(candidate)
    assert tree() == expected, "Unexpected Candidate tree"
    tmpgit("add","--force","--",*new)
    assert tmpgit("diff","--cached","--name-only",expected).decode().splitlines() == new
    tmpgit("diff","--cached","--check",base)
    inc = tmpgit("diff","--cached","--binary","--full-index","--no-ext-diff","--no-renames",
                 "--no-textconv","--src-prefix=a/","--dst-prefix=b/",expected,"--",str(lab))
    complete = candidate + inc
    assert inc.count(b"new file mode ") == len(new)
    for token in [b"/Users/",b"/private/tmp/",b"/var/folders/",b"Football-phase1.",b".entire/",b"GIT binary patch"]:
        assert token not in complete, token
    final = tree()
    changed = tmpgit("diff","--cached","--name-only",base).decode().splitlines()
    assert set(changed) == source_paths and len(changed) == 54+len(new)
    blobs = {name:line.split()[1] for line,name in
             (row.split("\t") for row in tmpgit("ls-files","--stage","--",*changed).decode().splitlines())}
    actual = tmpgit("hash-object","--no-filters","--",*changed).decode().splitlines()
    assert [blobs[name] for name in changed] == actual
    inventory = {name:sha(Path(name).read_bytes()) for name in changed}
    results = {}
    for name,raw,start,count in [("choice.patch",complete,base_tree,len(changed)),
                                 ("choice-after-candidate.patch",inc,expected,len(new))]:
        tmpgit("read-tree","--reset",start)
        assert tree() == start
        apply(raw)
        assert tree() == final
        tmpgit("diff","--cached","--check",start)
        git("apply","--reverse","--check","--whitespace=error-all","-",data=raw)
        apply(raw,True)
        assert tree() == start
        results[name] = dict(bytes=len(raw),sha256=sha(raw),paths=count,fromTree=start,toTree=final,
                             reverseToTree=start,liveReverseCheck=True)
    save_or_check("choice.patch",complete)
    save_or_check("choice-after-candidate.patch",inc)
assert not Path(tmp).exists()
assert not live("diff","--cached","--name-only") and live("rev-parse","HEAD")==base
summary = dict(base=base,baseTree=base_tree,candidateTree=expected,candidateSHA256=approved,
               tree=final,patches=results,liveBytesVerified=len(inventory),privateIndexRemoved=True,files=inventory)
save_or_check("checks/patch-check.json",(json.dumps(summary,indent=2)+"\n").encode())
print(json.dumps({k:v for k,v in summary.items() if k!="files"},indent=2))
