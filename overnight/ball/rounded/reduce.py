from pathlib import Path
p=Path(__file__).parent
s=(p/'summarize.py').read_text()
s=s.replace("save('reproduced',same)","""if same:
 assert len(same)==48
 save('reproduced',same)
else:
 same=get('reproduced')
 assert all(sha(p/f)==digest for f,digest in same.items())""")
(p/'summarize.py').write_text(s)
s=p/'cases/src'
if s.is_symlink()and s.resolve()==Path.cwd()/'src':s.unlink()
