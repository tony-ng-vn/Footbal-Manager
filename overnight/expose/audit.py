"""Independent audit of saved observations. This script never runs football."""
from collections import Counter, defaultdict
import csv, gzip, hashlib, io, json, math, statistics, sys
from fractions import Fraction as F
from pathlib import Path
from itertools import groupby

root = Path(__file__).resolve().parent
verify = sys.argv[1:] == ["--check"]
assert verify or sys.argv[1:] == []
def write(name, data):
    file = root / name
    if verify:
        assert file.read_bytes() == data.encode(), name
    else:
        file.write_bytes(data.encode())

def sha(data):
    return hashlib.sha256(data).hexdigest()

def load(name):
    return json.loads((root / name).read_bytes())

def hist(values):
    return dict(sorted(Counter("-" if x is None else str(x) for x in values).items()))

def span(series):
    a = [v for v in series if v is not None]
    return dict(n=len(a), min=min(a), median=statistics.median(a), max=max(a)) if a else dict(n=0)

def distance(a, b):
    return math.hypot(a['x'] - b['x'], a['y'] - b['y'])

def short(e):
    if e is None: return None
    return [e[k] for k in ('kind','time')] + [e.get('player'),e.get('action')]

def time(e):
    return e and e['time']

def player(e):
    return e and e.get('player')

def physical(e):
    return e['kind'] in ('strike','touch')

def stopped(e):
    return e['kind'] in ('goal','out','restart','offside','second-touch')

counter = Counter()
deltas = defaultdict(list)
def sign(reading, label, genuine=False, masked=False):
    data = reading['inputs']
    assert data['depth'] > 0 and data['front'] >= data['depth']
    assert data['line'] == reading['line'] and not reading['travelling']
    assert bool(reading.get('offer')) == masked
    assert reading['old'] == (data['x'] > float(data['line']) - 1.0) == True
    x = {k:F(v) for k,v in data.items() if isinstance(v, (int, float))}
    a = data['adjustment']
    if isinstance(a, dict):
        mean = sum(map(F, a['backs'])) / len(a['backs'])
        adjustment = (1-F(a['release'])) * F(a['weight']) * x['half'] * (mean-F(a['slot']))
    else:
        adjustment = F(a)
    origin = x['shift'] + x['slide'] * x['forward']
    room = max(F(0), x['line'] - 1 - origin)
    exact = origin + adjustment + x['depth'] * min(x['half'], room / x['front'])
    diff = exact - (x['line'] - 1)
    assert (diff > 0) == reading['fixed'] == genuine
    deltas[label].append(float(diff))
    counter[label + ' signs'] += 1
    return float(diff)

EPS = 1e-8
runner = 'home-9'
def check_time(e, category):
    if not e or not physical(e): return
    assert 0 <= e['fraction'] <= 1
    assert e['time'] == (e['step'] + e['fraction']) / 120
    assert e['decisionTick'] == e['step'] // 6
    if 'substep' in e: assert e['substep'] == e['step'] % 6
    counter[category + ' impulse clocks'] += 1

def rescore(arm):
    # Derive outcomes from the actual time-ordered event stream, independently
    # of the JavaScript classifier, including ties and the two time horizons.
    events = arm['detail']['events']
    assert all(a['time'] <= b['time']+EPS for a,b in zip(events,events[1:]))
    for e in events:
        check_time(e, 'constructed')
    if not events:
        assert not arm['launch']
        return
    kick = events[0]
    assert physical(kick) and short(kick) == short(arm['launch'])
    if arm['target'] != runner:
        assert not arm['received'] and not arm['action']
        return
    assert kick['player'] == 'home-8' and kick['kind'] == 'strike' and kick['action'] == 'pass'
    assert kick['requested'] > 0 and kick['loaded'] > 0
    assert arm['detail']['launchCommand']['reason'].startswith('Lead home-9 by ')
    assert arm['detail']['requests'][-1]['choice'] == kick['chosenAt']
    assert arm['detail']['requests'][-1]['end'] == kick['decisionTick']
    first = next((e for e in events[1:] if physical(e) or stopped(e)), None)
    assert short(first) == short(arm['first'])
    response = arm['response']
    counter['directed pass ledgers'] += 1
    if not first or time(first) > time(kick) + 2.5 + EPS:
        assert response['first'] == 'none' and not arm['received']
        assert not arm['control'] and not arm['action']
        return
    t = time(first)
    group = [e for e in events[1:] if abs(time(e) - t) <= EPS]
    dead = next((e['kind'] for e in group if stopped(e)), None)
    shared = len({player(e) for e in group if physical(e)}) > 1 or abs(t-time(kick)) <= EPS
    who = dead or ('shared' if shared else player(first))
    assert who == response['first']
    assert (who == runner) == response['firstRunner'] == arm['received']
    for w in arm['detail']['windows']:
        until = t + w['time']
        window = [e for e in events[1:] if time(e) <= until + EPS]
        stop = next((e for e in window if stopped(e)), None)
        active = window if stop is None else window[:window.index(stop)]
        other = next((e for e in active if physical(e) and player(e) != runner), None)
        barrier = min([time(e) for e in [stop,other] if e] or [math.inf])
        own = [e for e in active if player(e) == runner and t+EPS < time(e) < barrier-EPS] if who == runner else []
        control = next((e for e in own if e['kind']=='control'), None)
        action = next((e for e in own if e['kind']=='strike' and e['action'] in ('carry','shoot','pass')
            and e['command']==e['action'] and e['requested'] > 0 and e['loaded'] > 0
            and (t+EPS)*20 < e['chosenAt'] <= e['decisionTick']), None)
        assert w['action'] == time(action) and w['control'] == time(control)
        assert w['censored'] == (not stop and until > 5+EPS)
        counter['response windows'] += 1
        if w['time'] != 1.5: continue
        assert short(control) == short(response['control']) and short(action) == short(response['action'])
        assert bool(control)==arm['control'] and bool(action)==arm['action']
        assert arm['both'] == bool(action and control and time(control)<time(action))
        assert short(stop) == short(response['stop']) and not w['censored']
        assert short(other if who == runner else None) == short(response['lostTo'])
        for kind,name in [('control','opponentControl'),('strike','opponentStrike')]:
            opponent = next((e for e in active if e['kind']==kind and e['team'] != kick['team']), None)
            assert short(opponent) == short(response[name])
        assert short(next((e for e in active if e['kind']=='strike'),None)) == short(response['nextStrike'])

def audit_case(r, block):
    late = block == 'late'
    allowed = [p for p in r['opportunity']['after' if late else 'before']
        if p['status']=='exposed' and p['seen'] and (not late or p['speed'] >= 2)]
    assert (r['cut'] or {}).get('tick') == (allowed[0]['tick'] if allowed else None)
    assert r['window']['requested'] == len(r['opportunity']['before'])
    b, a = r['fixed'], r['old']
    rescore(b)
    if not r['cut']:
        assert a is None and r['motion'] is None
        return
    rescore(a)
    tick = r['cut']['tick']
    assert a and r['cut']['id'] == runner
    reading = r['reading']
    sign(reading, 'late' if late else 'primary')
    assert reading['self']['id'] == runner and reading['ball']['age'] == 0
    assert len(reading['visible']) >= 2 and 'away-4' in reading['freshMoving']
    sight = b['detail']['sight']
    assert sight['now']['id'] == sight['previous']['id'] == 'away-4'
    assert sight['now']['age'] == sight['previous']['age'] == 0
    assert distance(sight['now'],sight['previous']) > 0
    closing = distance(sight['runner'],sight['previous']) - distance(reading['self'],sight['now'])
    assert closing > 0 and abs(closing - sight['closing']) < 1e-12
    assert reading['marker'] == sight['now'] and reading['ball'] == sight['privateBall']
    assert a['detail']['sight']['privateRivals'] == sight['privateRivals']
    assert set(reading['visible']) == {p['id'] for p in sight['privateRivals'] if p['age']==0}
    pref = r['prefix']
    assert pref['before']['action'] == pref['after']['action'] == 'support'
    assert pref['before']['reason'].startswith('Check my run')
    assert pref['physical'] == any(pref['before'][k] != pref['after'][k] for k in ('facing','target'))
    assert r['sameKick'] == (a['target'] == b['target'] == runner and a['launch'] == b['launch'])
    if r['sameKick']:
        assert a['detail']['launchCommand'] == b['detail']['launchCommand']
        tb = r['motion']['firstBall']
        tfirst = min([time(u['first']) for u in [a,b] if u['first']] or [5])
        assert tb is None or tb + EPS >= tfirst
    for arm in [a,b]:
        d = arm['detail']
        if late:
            assert time(arm['launch']) < tick/20 and math.hypot(sight['worldVelocity']['x'],sight['worldVelocity']['y']) >= 2
            assert arm['first'] is None or time(arm['first'])+EPS >= tick/20
        else:
            q = d['requestAtCut']
            assert q and q['choice'] == reading['request']['chosenAt'] <= q['onset'] <= tick <= q['end']
            assert d['deliveredRequest'] == bool(arm['target']==runner and q==d['requests'][-1])
            assert tick / 20 <= time(arm['launch']) + EPS
    def pos(arm,step):
        return next(q for q in arm['detail']['achieved'] if q['step']==step)
    assert abs(distance(pos(a,6*tick+6),pos(b,6*tick+6)) - r['motion']['nextMetres']) < 1e-12
    if not pref['physical']:
        assert a['detail']['events'] == b['detail']['events']
        assert r['motion']['maxMetres']==0 and r['motion']['firstBall'] is None
    counter['verified pairs'] += 1

def exact(r):
    return bool(r['cut'] and r['sameKick'] and r['prefix']['physical'])

def same_request(r):
    return bool(r['cut'] and r['sameKick'] and r['old']['detail']['deliveredRequest'] and r['fixed']['detail']['deliveredRequest'])

def response(a, key):
    return (a.get('response') or {}).get(key)

def window(a,t):
    return next(w for w in a['detail']['windows'] if w['time'] == t)

def rows_of(rows, side):
    return [r[side] for r in rows]

def counts(rows, pred):
    outcomes = [(bool(pred(r['old'])),bool(pred(r['fixed']))) for r in rows]
    return dict(old=sum(a for a,b in outcomes), fixed=sum(b for a,b in outcomes),
                gain=sum(b and not a for a,b in outcomes), loss=sum(a and not b for a,b in outcomes))

def labels(r):
    c = r['config']
    return [c['seed'],c['opponent'],'reverse' if c['reversed'] else 'normal']

def first_field(a):
    return response(a,'first')

def action_type(a):
    return (response(a,'action') or {}).get('action')

def last_owner(a):
    return a['final']['control']

def post_action(a):
    return player(a['detail']['nextAfterAction'])

def diff(rows, pred):
    return [labels(r)+[pred(r['old']),pred(r['fixed'])] for r in rows if pred(r['old']) != pred(r['fixed'])]

def result(rows):
    paired = {'n':len(rows),'seeds':len(set(r['config']['seed'] for r in rows))}
    for flag in ['received','control','action','both','collision']:
        paired[flag] = counts(rows, lambda a: a[flag])
    for flag in ['opponentControl','opponentStrike','lostTo','stop']:
        paired[flag] = counts(rows, lambda a: response(a,flag))
    paired['bumpAfterCut'] = counts(rows,lambda a:a['detail']['bumpAfterCut'])
    paired['bumpDuringPass'] = counts(rows,lambda a:a['detail']['firstBodyContact'])
    paired['actionsByWindow'] = {str(t):dict(counts(rows, lambda a:window(a,t)['action']),
        censored=sum(window(a,t)['censored'] for r in rows for a in [r['old'],r['fixed']])) for t in (1,1.5,2)}
    paired['first'] = {s:hist(first_field(r[s]) for r in rows) for s in ['old','fixed']}
    paired['play'] = {s:hist(action_type(r[s]) for r in rows) for s in ['old','fixed']}
    paired['changes'] = {k:diff(rows,p) for k,p in [
        ('first', first_field), ('control',lambda a:a['control']),('action',action_type),
        ('interruptedBy',lambda a:player(response(a,'lostTo'))),('nextAfterAction',post_action),
        ('opponentControl',lambda a:player(response(a,'opponentControl'))),
        ('opponentStrike',lambda a:player(response(a,'opponentStrike'))),
        ('firstBump',lambda a:(a['detail']['bumpAfterCut'] or {}).get('other')),
        ('controlAtEnd', last_owner)]}
    return paired

def funnel(rows, key):
    all_samples = [e for r in rows for e in r['opportunity'][key]]
    n = lambda pred:sum(any(pred(e) for e in r['opportunity'][key]) for r in rows)
    return dict(ticks=len(all_samples),starts=n(lambda e:True),
        statuses=hist(e['status'] for e in all_samples),offers=sum(e['offer'] for e in all_samples),
        withSight=hist(e['status'] for e in all_samples if e['seen']),
        exposedStarts=n(lambda e:e['status']=='exposed'),
        maskedStarts=n(lambda e:e['status']=='masked'),
        qualifiedStarts=n(lambda e:e['status']=='exposed' and e['seen'] and (key=='before' or e['speed']>=2)))

def summary(rows):
    pairs = [r for r in rows if exact(r)]
    changes = [r for r in rows if r['cut']]
    physical_cuts = [r for r in changes if r['prefix']['physical']]
    targets = [r for r in rows if r['fixed']['target']==runner]
    receipts = [r for r in pairs if r['old']['received'] and r['fixed']['received']]
    starts = lambda rr:sorted(set(r['config']['seed'] for r in rr))
    missed = [r for r in pairs if not r['fixed']['received']]
    old_first = lambda r:time(r['old']['first'])
    new_first = lambda r:time(r['fixed']['first'])
    strike = lambda r:time(r['fixed']['launch'])
    shots = lambda p:sum(p(r) for r in rows)
    def clearance(arm):
        q = arm['detail']['minBootClearanceBeforeFirst']
        return q and q['metres']
    return dict(n=len(rows),seeds=len(starts(rows)), clean=shots(lambda r:r['clean']),
        launches=hist((r['fixed']['target'] or (r['fixed']['launch'] or {}).get('action')) for r in rows),
        directedStartSeeds=starts(targets),firstAmongPasses=hist(first_field(r['fixed']) for r in targets),
        before=funnel(rows,'before'),after=funnel(rows,'after'),
        cuts=len(changes),cutSeeds=starts(changes),changedRequests=len(physical_cuts),
        noMatchedKick=[labels(r) for r in changes if not r['sameKick']],
        reasonOnly=[labels(r) for r in changes if not r['prefix']['physical']],
        pairSeeds=starts(pairs),originalRequests=sum(same_request(r) for r in pairs),
        cutTick=hist(r['cut']['tick'] for r in changes),
        kickAfterCutSeconds=span(strike(r)-r['motion']['start'] for r in pairs),
        contactAfterKickSeconds=span(new_first(r)-strike(r) for r in receipts),
        firstReceiptDifferenceSeconds=span(new_first(r)-old_first(r) for r in receipts),
        earlier=sum(new_first(r)<old_first(r) for r in receipts),
        later=sum(new_first(r)>old_first(r) for r in receipts),
        visibleAtCut=span(len(r['reading']['visible']) for r in pairs),
        freshMovingAtCut=span(len(r['reading']['freshMoving']) for r in pairs),
        seenMarkerClosingMetres=span(r['fixed']['detail']['sight']['closing'] for r in pairs),
        nearestBeforeReceiptMetres=span(r['fixed']['detail']['nearest'][1] for r in receipts),
        interceptPreContactSampledBootGapMetres=span(clearance(r['fixed']) for r in missed),
        initialPostKick=hist(r['fixed']['detail']['initial']['assignment'] for r in targets),
        privateAbsXSpeedFirstPostKick=span(abs(v['vx']) for r in targets if (v:=r['fixed']['detail']['initial'].get('private'))),
        timestampFromKick=span(r['fixed']['detail']['initial']['delay'] for r in targets),
        changedBodyByNext=span(r['motion']['nextMetres'] for r in pairs),
        firstBootLagSeconds=span(r['motion']['firstBoot']-r['motion']['start'] for r in pairs if r['motion']['firstBoot']),
        firstBodyLagSeconds=span(r['motion']['firstBody']-r['motion']['start'] for r in pairs if r['motion']['firstBody']),
        otherActorFirstChanges=hist(player(r['motion']['firstOther']) for r in pairs),
        changedBall=sum(r['motion']['firstBall'] is not None for r in pairs),
        preContactBumps=counts(pairs,lambda a:a['detail']['firstBodyContact']),
        pairs=result(pairs),allCuts=result([r for r in changes if r['sameKick']]),
        nextWindowedMarker=hist(r['fixed']['pressure']['who'] for r in pairs))

def pair_detail(r):
    def arm(a):
        d = a['detail']
        return dict(choice=a['choice'], onset=a['onset'], requests=d['requests'],launchStep=a['launch']['step'],
          actualFlight=time(a['first']) - time(a['launch']) if a['first'] else None,first=short(a['first']),
          subjectFirst=a['received'],nearest=d['nearest'],assigned=a['firstReceive'], actionWindows=d['windows'],
          actualAction=short(response(a,'action')), lostTo=short(response(a,'lostTo')),
          actualControl=short(response(a,'control')), opponentControl=short(response(a,'opponentControl')),
          opponentStrike=short(response(a,'opponentStrike')),nextAfterAction=short(d['nextAfterAction']),
          firstBump=d['bumpAfterCut'],earliestRunnerContact=short(d['anyRunnerContact']),
          firstAssignment=d.get('firstAssignmentAfterSupport'),last=a['final'],
          laterEvents=[short(e) for e in d['events'] if e['kind']!='touch'])
    return dict(case=labels(r),kind=r['config']['kind'],tick=r['cut']['tick'],physical=r['prefix']['physical'],
        sameKick=r['sameKick'],sameRequest=same_request(r),oldTarget=r['prefix']['before']['target'],
        correctedTarget=r['prefix']['after']['target'],privateLine=r['reading']['line'],
        privateBall=r['reading']['ball'],worldVelocity=r['fixed']['detail']['sight']['worldVelocity'],
        markerClosing=r['fixed']['detail']['sight']['closing'],visibility=r['reading']['visible'],
        motion=r['motion'],old=arm(r['old']),fixed=arm(r['fixed']))

def csv_record(r,block):
    a,b = r['old'] or {},r['fixed']
    m = r['motion'] or {}
    def compact(p):
        return str(p['time']) + ' ' + p.get('player','-') + ' ' + (p.get('action') or p['kind']) if p else ''
    columns = dict(block=block,seed=r['config']['seed'],opponent=r['config']['opponent'],
        reversed=r['config']['reversed'],powered_ticks=len(r['opportunity']['before']),
        masked_ticks=r['window']['masked'],cut=(r['cut'] or {}).get('tick'),
        changed=(r['prefix'] or {}).get('physical'),identical_directed_kick=r['sameKick'] if a else None,
        same_request=same_request(r) if a and block!='late' else None,
        change_50ms_m=m.get('nextMetres'),first_boot_s=m.get('firstBoot'),first_ball_s=m.get('firstBall'),
        first_other=m.get('firstOther',{}).get('player') if m.get('firstOther') else None)
    for label,arm in [('old',a),('corrected',b)]:
        fields = dict(choice=arm.get('choice'),onset=arm.get('onset'),kick=compact(arm.get('launch')),
          directed=arm.get('target'),first=first_field(arm),first_s=time(arm.get('first')),
          first_receive_tick=arm.get('firstReceive'),control_s=time(response(arm,'control')),
          action=compact(response(arm,'action')),interrupted=compact(response(arm,'lostTo')),
          opposition_control=compact(response(arm,'opponentControl')),opposition_strike=compact(response(arm,'opponentStrike')),
          collision=(arm.get('collision') or {}).get('other'),owner_at_5s=(arm.get('final') or {}).get('control'))
        columns.update({label+'_'+k:v for k,v in fields.items()})
    return columns

def ordinary(data):
    rows = data['rows']
    requests = [q for r in rows for q in r['requests']]
    kicks = [q for r in rows for q in r['kicks']]
    trials = [t for r in rows for t in r['trials']]
    for r in rows:
        assert r['clean']
        chosen = {}
        for c in r['possibilities']:
            chosen.setdefault((c['from'],c['choice']),c)
        assert list(chosen.values()) == [t['cut'] for t in r['trials']]
        for t in r['trials']:
            c = t['cut']
            a,b = t['old'],t['fixed']
            assert c['closing'] and len(b['fresh']) >= 2 and b['ball']['age']==0
            sign(b['reading'],'ordinary')
            assert a['reading']==b['reading']
            assert bool(a.get('pass') and a['pass']==b.get('pass')) == t['sameKick']
            for arm in [a,b]:
                if arm.get('pass'):
                    assert arm['pass']['chosenAt']==c['choice'] and player(arm['pass']) == c['from']
                    check_time(arm['pass'],'ordinary')
                    check_time(arm.get('first'),'ordinary')
    def phases(entries):
        samples = [s for q in entries for s in q['observations']]
        return dict(n=len(entries),ticks=len(samples),statuses=hist(s['status'] for s in samples),
            offers=sum(s['offer'] for s in samples),
            exposed=sum(any(s['status']=='exposed' for s in q['observations']) for q in entries),
            qualified=sum(any(s['status']=='exposed' and s['closing'] for s in q['observations']) for q in entries))
    return dict(before=phases(requests),after=phases(kicks),clean=len(rows),
        matched=sum(t['sameKick'] for t in trials), trials=len(trials),first=hist(q['outcome']['first'] for q in kicks),
        independentChoices=sum('strike' in q for q in requests),
        controls=sum(bool(q['outcome']['control']) for q in kicks), actions=sum(bool(q['outcome']['action']) for q in kicks),
        launches=sum(r['all'] for r in rows),restarters=sum(r['restartKicks'] for r in rows),
        results=[dict(seed=r['config']['seed'],cut=t['cut'],same=t['sameKick'],gap=t['gap'],
            old=t['old'].get('response'),fixed=t['fixed'].get('response')) for r in rows for t in r['trials']])

token = '0b6e0fec5ab08c2a53ac0d2eda6a35939c06258df017c62ca60b3d3a0eea071b'
assert sha((root / 'frozen.json').read_bytes()) == token
seal = load('frozen.json')['signature']
assert sha((root/'PANEL.md').read_bytes()) == seal['protocol']
data,hashes = {},{}
for block,plan in seal['blocks'].items():
    raw = (root/(block+'.json.gz')).read_bytes()
    hashes[block] = sha(raw)
    assert hashes[block] in (root/('run-'+block+'.log')).read_text()
    if verify: assert hashes[block] in (root/('verify-'+block+'.log')).read_text()
    obj = data[block] = json.loads(gzip.decompress(raw))
    if block != 'controls':
        assert [r['config'] for r in obj['rows']] == plan
    else:
        assert [(r['config']['seed'],r['test']) for r in obj['rows']] == [
            (seed,test) for seed in range(plan['first'],plan['first']+plan['count']) for test in ['masked','genuine','disabled']]
        for r in obj['rows']:
            if 'gate' in r:
                assert r['gate']['markerSeen'] and r['again']==r['hash']
                sign(r['gate']['c'],r['test'],genuine=r['test']=='genuine',masked=r['test']=='masked')
            if r['test']=='disabled':
                assert r['clean'] and r['eligible']==0 and not r.get('gate')
        continue
    if block=='ordinary': continue
    for r in obj['rows']:
        audit_case(r, block)
        r['block'] = block

primary = [r for k in ('crossA','crossB','live') for r in data[k]['rows']]
late = data['late']['rows']
conditions = defaultdict(list)
for r in primary:
    conditions[tuple(labels(r)[1:])].append(r)

def compare_plans(rows):
    ref = {(r['config']['seed'],r['config']['reversed']):r for r in rows if r['config']['opponent']=='reference'}
    compare = [(ref[r['config']['seed'],r['config']['reversed']],r) for r in rows if r['config']['opponent']=='compact']
    assert len(compare)*2 == len(rows) and all(a['opening']==b['opening'] for a,b in compare)
    return dict(pairs=len(compare),commands=sum(a['opposition']!=b['opposition'] for a,b in compare),
                motion=sum(a['rivalMotion']!=b['rivalMotion'] for a,b in compare),
                firstActor=sum(first_field(a['fixed'])!=first_field(b['fixed']) for a,b in compare),
                sameCut=sum(bool(a['cut']) and bool(b['cut']) for a,b in compare),
                sameExposure=sum(exact(a) and exact(b) for a,b in compare))

def audit_development():
    for k in ['trial','sighted','sprint','cross','rolling','phase']:
        for r in load(k+'.json'):
            if r['cut']: sign(r['reading'],'early')
    for r in load('controls.json')['rows']:
        if 'gate' in r:
            sign(r['gate']['c'],'early '+r['test'],genuine=r['test']=='genuine',masked=r['test']=='masked')
    for r in load('recommit.json'):
        for trial in r['trials']:
            sign(trial['fixed']['reading'],'early kickoff')
            for a in ('old','fixed'):
                for key in ('pass','first'): check_time(trial[a].get(key),'early kickoff')
    old = load('historical-9860124.json')
    assert len(old['unaltered'])==2 and len(old['neighborLabels'])==6
    assert all(e['seed']==9860124 for e in old['unaltered'])
    assert sha((root/old['source']).read_bytes()) == old['sha256']

audit_development()
ordinary_result = ordinary(data['ordinary'])
audit = dict(seal=token,hashes=hashes,checks=dict(counter),exactMetresFromMargin={k:span(v) for k,v in deltas.items()},
    primary=summary(primary),crossing=summary(primary[:96]),originalPressure=summary(primary[96:]),
    byContext={' '.join(k):summary(v) for k,v in conditions.items()},late=summary(late),
    planComparison=compare_plans(primary),latePlans=compare_plans(late),
    controls=data['controls']['summary'],ordinary=ordinary_result)
write('audit.json',json.dumps(audit,indent=2,allow_nan=False)+'\n')
write('pairs.json',json.dumps([pair_detail(r) for r in primary+late if r['cut']],indent=2,allow_nan=False)+'\n')
records = [csv_record(r,r['block']) for r in primary+late]
with io.StringIO() as output:
    writer = csv.DictWriter(output,fieldnames=records[0],lineterminator='\n')
    writer.writeheader()
    writer.writerows(records)
    write('cases.csv',output.getvalue())
print('Audited',dict(counter))
print('Primary pairs',audit['primary']['pairSeeds'],'on original request',audit['primary']['originalRequests'])
print('Fresh kickoff trials',ordinary_result['trials'],'matched',ordinary_result['matched'])
print('Exact checks complete' if verify else 'Wrote audit.json, pairs.json and cases.csv')
