"""The diagnostic should be able to tell a pass, a deflection, a loss and a censor apart."""
from retention import account, load, Tape
def e(time,kind="touch",player="away-9"):
 return dict(time=time,kind=kind,player=player,team=0 if player.startswith("home") else 1)
def p(time=1,player="away-9"):
 return dict(**e(time,"strike",player),action="pass")
def case(events, first, next_):
 rows=list(account(events))
 assert (rows[0]["first"],rows[0]["next"])==(first,next_),(rows[0],first,next_)
 return rows
case([p(),e(1.25,"touch","home-7"),e(1.65,"control","away-10")],"opp","mate")
case([p(),e(1.25),e(1.32,"touch","home-7"),e(1.65,"control","home-7")],"self","opp")
case([p(),e(1.25),e(1.65,"control")],"self","self")
case([p(),e(1.25,"touch","away-6"),e(1.65,"control","home-2")],"mate","opp")
rows=case([p(),p(1.50,"away-6"),e(2.0,"touch","home-8"),e(2.3,"control","home-8")],"mate","mate")
assert len(rows)==2 and rows[1]["next"]=="opp"
for events in [[p(),e(1,"touch","home-3")],[e(1,"touch","home-3"),p()]]:
 case(events,"contest","contest")
for events in [[p(),e(1.2,"touch","home-3"),e(1.2,"touch","away-2")],[p(),e(1.2,"touch","away-2"),e(1.2,"touch","home-3")]]:
 case(events,"contest","missing")
case([p(2698),e(2700.1,"strike","home-7")],"half","half")
case([p(),e(1.1,"out"),e(1.5,"strike","home-9")],"out","out")
case([p(),e(5.1,"touch","away-2")],"missing","missing")
case([p(5398),e(5399,"touch","away-2")],"mate","end")
case([p(),e(5,"strike","home-7")],"opp","opp")
case([p(),e(1.05,"control"),e(1.50,"touch","home-9")],"opp","self")
for key in ("control","strike"):
 example=[p(),e(2,"touch","home-3"),e(2.05,"strike","home-3"),e(2.4,"control","away-2")]
 row=next(account(example,decisive={key}))
 assert row["next"]==("mate" if key=="control" else "opp")
for seed,receiver,time in ((2201,"away-9",8.52),(2202,"home-10",14.155)):
 rows=list(account(Tape().events(seed,"base")))
 found=next(row for row in rows if row["first_actor"]==receiver and abs(row["first_time"]-time)<.005)
 print(seed, found)
print("all controls passed")
