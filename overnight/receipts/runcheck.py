"""Compare travel of the receiving body and the contact position without inferring intention."""
from runline import *
def addrow(record,one,two,q,receiver,when,release,ok,previous=None,**extra):
    d=(two-one)/abs(two-one)
    record.update(speed=abs(two-one)/(when-release),strain=dot(q-receiver,d),complete=bool(ok),**extra)
    if previous!=None:record['early']=dot(previous-receiver,d)
    return record
def analyze(rs):
    def panel(ps):
        def brief(v):
            return dict(ahead=sum(u>=1 for u in v),behind=sum(u<=-1 for u in v),
               forward2=sum(u>=2 for u in v),back2=sum(u<=-2 for u in v),med=round(median(v),5) if v else None)
        cols=['lead','strain']+(['early'] if ps and 'early' in ps[0] else [])+(['intent'] if ps and 'intent' in ps[0] else [])
        state={k:brief([r[k] for r in ps]) for k in cols}
        state.update(n=len(ps),starts_with=sum(r['start']=='with' for r in ps),ends_with=sum(r['end']=='with' for r in ps))
        return state
    short=lambda r:8<=r['length']<=16
    narrow=lambda r:short(r) and 6<=r['speed']<=14
    checks=dict(all=rs,complete=[r for r in rs if r['complete']],short=[r for r in rs if short(r)],both=[r for r in rs if narrow(r) and r['complete']],
         slower=[r for r in rs if short(r) and r['speed']<10],with0=[r for r in rs if r['start']=='with'],
         against0=[r for r in rs if r['start']=='against'],across0=[r for r in rs if r['start']=='across'],
         slow0=[r for r in rs if r['start']=='slow'])
    if 'intent' in rs[0]:
        others=[r for r in rs if r['named']]
        checks.update(named=others,aim_behind=[r for r in others if r['intent']<=-1],
            aim_ahead=[r for r in others if r['intent']>=1],aim_close=[r for r in others if -1<r['intent']<1],
            sameway=[r for r in others if r['start']=='with'],named_fast=[r for r in others if narrow(r)])
    return {k:panel(v) for k,v in checks.items()}
