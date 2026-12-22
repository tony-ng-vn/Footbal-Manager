from check import M, get, classify, geometry
import json
def evaluate():
    out=[]
    for e in get('endpoints'):
        name=e['name']
        r,rep=geometry(name)
        w=get(name+'-diagnostic')['first']
        assert rep['proof']=='unresolved'
        assert e['intervals']==r['coverage']['timeline'][rep['segment']:e['segment']+1]
        assert e['intervals'][-1][:4]==[w['k'],0,1,0]
        assert w['time']==e['to'] and e['from']==rep['strict']
        assert e['vertexCheck']['checked']==26902 and e['vertexCheck']['maxDifference']==0
        p=classify(e)
        assert p['result']=='posed crossing'
        assert p['witness']['edgeSide']==w['hit']['from'] and p['witness']['edge']==w['hit']['edge']
        assert abs(p['witness']['fraction']-w['hit']['fraction'])<1e-10
        report=dict(case=name,model='one chord per clipped interval',lower=e['from'],upper=e['to'],widthMs=e['widthMs'],
                    frozenResult=rep['proof'],endpoint=p)
        print(name,report['lower'],report['upper'],p['witness'])
        out.append(report)
    return out
if __name__=='__main__':
    content=(json.dumps(evaluate(),indent=2)+'\n').encode()
    p=M/'endpoints-proof.json'
    if p.exists():assert p.read_bytes()==content
    else:
        with p.open('xb') as f:f.write(content)
