"""Separate contact from an action or the engine's diagnostic in previously measured matches."""
import sys, json, zipfile, hashlib, collections
from pathlib import Path
from json import loads as load
HERE=Path(__file__).resolve().parent
SEEDS=(83167,2201,2202,2203,2204,2205)
def hashbytes(b):
 return hashlib.sha256(b).hexdigest()
class Tape:
 def __init__(self):
  self.root=HERE.parents[1]/"Football-audit-fa0d8af"/"raw.zip"
  self.ref={e["result"]["seed"]:e["result"] for e in map(load,(HERE/"reference24.jsonl").read_text().splitlines()) if e.get("stage")=="reference" and e["result"].get("seconds")==5400}
  self.hashes={}
 def events(self,seed,arm):
  prefix=f"runs/{seed}-{arm}-"
  with zipfile.ZipFile(self.root) as z:
   raw=z.read(prefix+"events.json")
   header=load(z.read(prefix+"summary.json"))
  sha=hashbytes(raw)
  assert header["eventHash"]==sha,(prefix,sha,header["eventHash"])
  self.hashes[prefix]=sha
  if arm=="base": assert self.ref[seed]["eventHash"]==sha,seed
  events=load(raw)
  assert len(events)==header["events"]
  return events
EPS=1e-9
physical={"touch","strike"}
allowed=physical|{"control"}
def account(events,horizon=4,decisive=frozenset(("control","strike"))):
 def which(e,passer):
  return "self" if e["player"]==passer["player"] else "mate" if e["team"]==passer["team"] else "opp"
 def pick(group,passer):
  teams={e["team"] for e in group}
  if len(teams)>1:return "contest",None,group[0]["time"],"mixed"
  actors={e["player"] for e in group}
  if len(actors)>1:return ("opp" if passer["team"] not in teams else "joint"),None,group[0]["time"],"multiple"
  e=group[0]
  return which(e,passer),e["player"],e["time"],e["kind"]
 for i,p in enumerate(events):
  if p["kind"]!="strike" or p.get("action")!="pass":continue
  t=p["time"]
  right=min(t+horizon,2700.0 if t<2700 else 5400.0)
  censor="missing" if right==t+horizon else ("half" if t<2700 else "end")
  row=dict(index=i,time=t,team=p["team"],player=p["player"])
  j=i
  while j>0 and abs(events[j-1]["time"]-t)<=EPS:j-=1
  while j<len(events) and events[j]["time"]<=right+EPS and ("next" not in row or "first" not in row):
   start=j
   u=events[j]["time"]
   while j<len(events) and abs(events[j]["time"]-u)<=EPS:j+=1
   group=events[start:j]
   at_kick=start<=i<j
   if at_kick:
    if any(e["kind"] in physical and e["team"]!=p["team"] for e in group):
     for tag in ("first","next"):
      row.update({tag:"contest",tag+"_actor":None,tag+"_time":t,tag+"_kind":"mixed"})
    continue
   if u>=2700 and t<2700:
    censor="half";break
   for tag,kind in (("first",physical),("next",decisive)):
    selected=[e for e in group if e["kind"] in kind]
    if tag in row or not selected:continue
    label,actor,when,why=pick(selected,p)
    row.update({tag:label,tag+"_actor":actor,tag+"_time":when,tag+"_kind":why})
   if any(e["kind"] not in allowed for e in group):
    censor=next(e["kind"] for e in group if e["kind"] not in allowed)
    break
  for tag in ("first","next"):
   if tag not in row:row.update({tag:censor,tag+"_actor":None,tag+"_time":None,tag+"_kind":censor})
  yield row
def summary(rows):
 cross=collections.Counter(r["first"]+"/"+r["next"] for r in rows)
 def num(key,*values):return sum(r[key] in values for r in rows)
 before=sum(r['next_time'] is not None and r['first_time'] is not None and r['next_time']+EPS<r['first_time'] for r in rows)
 return dict(n=len(rows),action_before_contact=before,opp_first_ours_later=sum(r['first']=='opp' and r['next'] in ('mate','self','joint') and r['first_time']<=r['next_time']+EPS for r in rows),opp_touch=num("first","opp"),opp_action=num("next","opp"),
  opp_to_ours=sum(cross["opp/"+s] for s in ("mate","self","joint")),mate_to_opp=cross["mate/opp"],
  original_to_opp=cross["self/opp"],unknown=len(rows)-num("next","self","mate","opp","joint"),matrix=dict(sorted(cross.items())))
def evaluate(arm,variants,tape):
 groups={}
 for seed in SEEDS:
  es=tape.events(seed,arm)
  assert all(b["time"]+EPS>=a["time"] for a,b in zip(es,es[1:]))
  for name,h,dec in variants:
   rows=list(account(es,h,dec))
   assert len(rows)==sum(e["kind"]=="strike" and e.get("action")=="pass" for e in es)
   for r in rows:r["seed"]=seed
   groups.setdefault(name,[]).extend(rows)
 ret={}
 for name,rows in groups.items():
  record=dict(total=summary(rows),by_seed={seed:summary([r for r in rows if r["seed"]==seed]) for seed in SEEDS},
    team={team:summary([r for r in rows if r["team"]==team]) for team in (0,1)},
    initial=summary([r for r in rows if r["time"]<=30]),later=summary([r for r in rows if r["time"]>30]))
  ret[name]=record
  print(arm,name,{k:v for k,v in record["total"].items() if k!="matrix"})
  if name=="primary":
   ret["examples"]={comb:next((r for r in rows if r["first"]+"/"+r["next"]==comb and r["first_time"]<=r["next_time"]+EPS),None) for comb in ("opp/mate","opp/self","mate/opp","contest/contest")}
 for v,h,d in variants:
  if h==4:assert sum(1 for _ in groups[v])==len(groups["primary"]) and [r["first"] for r in groups[v]]==[r["first"] for r in groups["primary"]]
 return ret
if __name__=="__main__":
 base=[("primary",4,{"control","strike"})]
 jobs={"base":base+[("short",2,{"control","strike"}),("long",6,{"control","strike"}),("diagnostic",4,{"control"}),("strike",4,{"strike"})],"flip":base,"swap":base}
 tape=Tape()
 assert set(tape.ref)==set(SEEDS)
 chosen=sys.argv[1:]
 for arm in chosen:
  path=HERE/("retention-v2-"+arm+".json")
  if path.exists():raise ValueError("Retain previous evidence")
  study=evaluate(arm,jobs[arm],tape)
  path.write_text(json.dumps(dict(data=study,inputs={k:v for k,v in tape.hashes.items() if "-"+arm+"-" in k},source=hashbytes(Path(__file__).read_bytes())),indent=2)+"\n")
