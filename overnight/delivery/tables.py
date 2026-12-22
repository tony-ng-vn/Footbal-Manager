"""Render small, offline reading tables from the pinned reports. No engine import."""
from pathlib import Path
import json
from collections import Counter
D=Path(__file__).resolve().parent
def src(path):
    return json.loads((D/path).read_text())
res=src('confirmation-result.json')
strict=src('strict-result.json')
audit=src('audit.json')
dev=src('validation-final.json')
order=['low','equal']
arms=['reference','turf','forecast','both']
comparisons=['forecast-reference','both-turf']
people={'0':'home','1':'away','all':'both teams'}
def panel(data,o,t='0',w='primary'):
    return data['panels'][o][t][w]
def allrows(data=res,teams=('0','1')):
    for o in order:
        for t in teams:
            for a in arms:
                yield [o,people[t],a],panel(data,o,t)['counts'][a]
def comparisons_for(data=res,teams=('0',),both=False,window='primary'):
    for o in order:
        for t in teams:
            contrasts=panel(data,o,t,window)['contrasts']
            for c in (contrasts.keys() if both else comparisons):
                yield [o,people[t],c],contrasts[c]
def f(n):
    return ('%+.2f'%n).replace('-0.00','0.00')
def bands(v):
    return '['+', '.join(map(f,v))+']'
def est(d):
    return f(d['delta'])+' '+bands(d['ci'])
def pick(d,fields):
    return [d[k] for k in fields.split()]
def line(*cells):
    return '| '+' | '.join(map(str,cells))+' |'
def table(head,rows):
    labels=head.split('|')
    parts=['',line(*labels),line(*(['---']*len(labels)))]
    for row in rows:
        assert len(labels)==len(row),(labels,row)
        parts.append(line(*row))
    text.extend(parts+[''])
def say(s):
    text.append(s.strip())
def metrics(names):
    return [*names.split()]
def comparetable(data,header,keys,teams=('0',),both=False):
    table('Plan|Side|Difference|'+header,
          [r+[est(d[k]) for k in metrics(keys)] for r,d in comparisons_for(data,teams,both)])
def outcome_counts(header,keys):
    table('Plan|Side|Arm|'+header,[r+pick(d,keys) for r,d in allrows()])
text=[]
say("""# The recorded minutes

[Decision and scope](HANDOFF.md) | [Frozen rule](PROTOCOL.md) | [Individual pass index](passes.csv) | [Independent recount](recount.json)

The same 16 starts appear throughout unless the table says otherwise.
Every opponent and arm has 16 full minutes.
Low is the intensity opponent with press 0.35 and line -3.
Equal gives the away side the possession plan with its own original player profiles.
Home has the unchanged possession plan.
Each intervention applies to both sides.
In a difference, the first arm is compared with the second.
The interaction is both minus turf minus forecast plus reference.
Rates use the number of actual in-minute releases, including restarts.
Rate differences are percentage points (pp).
Distances are attacking metres per minute, unless specified otherwise.
The bracketed intervals are approximate two-sided 95 percent paired intervals, except for explicitly labeled bounds and omission ranges.
The same seeds, all passes and both teams stay together when dropping a start.
No multiplicity adjustment or assumption of independent passes was used.

## Outcomes for each arm

The next requested strike by a teammate counts as completion unless an opponent or the original passer has already settled the ball.
An opponent's next requested strike or award of a restart before that action counts as a loss.
A control alone is a diagnostic.
An unresolved action counts in the denominator with no assumed completion or loss.""")
table('Plan|Side|Arm|Passes|Lost|Completed|Unresolved|Net m/min|Forward m/min|Open m/min',
      [r+[x['passes']]+[f"{x[k]} ({100*x[k]/x['passes']:.1f}%)" for k in ['loss','complete']]+[x['unresolved']]+
       [f"{x[k]/16:.2f}" for k in ('metres','forward','openMetres')] for r,x in allrows()])
say("""## Is the forecast better, and does it depend on the turf?

The home table includes the two other main comparisons, combined change and interaction.
Away is shown for the forecast contrasts to check the safety limit on the other team.""")
comparetable(res,'Loss pp|Completed pp|Net m/min','loss complete metres',both=True)
comparetable(res,'Loss pp|Completed pp|Net m/min','loss complete metres',teams=('1',))
say("""## Short links, space and attack

A relay is a completed reception within 13 m followed by a deliberate pass.
The linked subset requires that second pass to start within the minute and complete.
Forward chains have positive signed progress over the two passes.
Open uses more than 4 m to the nearest opposing body at the next 20 Hz sample.
Wide also requires at least 17 m from the center line laterally at receipt.
Locations can be observed up to 50 ms after impact for the separation test.
Net distance itself uses the ball at contact, before any subsequent carry.
Visits are new spells of control or deliberate striking within 20 m of goal.
All entries in the next table are counts.""")
outcome_counts('Clean|Intended|Open|One-touch|Relays|Linked|Forward chains|Visits|Shots|Goals',
               'clean intended open oneTouch relay linked forwardChains visits shots goals')
comparetable(res,'Positive-only m/min|Open m/min|Wide and open m/min|Linked per minute','forward openMetres wideMetres linked')
say("""## What happened after contact?

Next foot, next control, any powered contact and next deliberate strike are independent searches from the same release.
Some controls occur after a new strike and some precede a new foot.
A signal is the earlier of control or deliberate strike.
The first table counts opponents at each event, before adding awards.
A lost award occurs when an opponent gets the restart before any deliberate strike.
Unknown means no decisive action or whistle by four seconds.
Censored means the tape or half ended first.
Mixed simultaneous actions account for the remaining unresolved rows.""")
outcome_counts('Passes|Opp foot|Opp control|Opp power|Opp signal|Opp action|Lost award|Exits|Unknown|Censored',
               'passes oppFoot oppSettled oppPower oppSignal oppAct awardedLoss out unknown censored')
say("""The first four outcome columns after Opp foot condition on an opponent first contacting the ball.
Kept graze requires a passive opposing first contact, our next action and no intervening settled interception.
Regained requires opposing control before our next action.
A dead ball, unresolved contest or residual swing can leave a remainder.
Mate lost means a teammate touched first and the pass was lost.
Settled lost means a teammate controlled before a loss.
Self first is an immediate same-passer touch.
Retouch includes any further touch by the passer through the next action.
These diagnostic columns can overlap.""")
outcome_counts('Opp foot|Lost|Kept graze|Regained|Unknown|Mate lost|Settled lost|Self first|Retouch|Self acts|Deflected complete',
               'oppFoot oppFootLost oppFootGrazeKept oppFootRegain oppFootUnknown lost settledLost selfFoot retouch selfAct deflectedComplete')
say("""## Would a different endpoint change the conclusion?

These are the home contrasts only.
Signal loss also includes an opponent award before any signal.
Signal metres use a teammate's first control or deliberate strike, with a qualifying contact for distance.
Foot and control here exclude restart awards.""")
comparetable(res,'Foot pp|Control pp|Signal loss pp|Next action pp|Signal m/min','oppFoot oppSettled signalLoss oppAct signalMetres')
say("""### Action windows and direction

Short and long use the same 2 s or 6 s follow-up for every release.
Primary uses 4 s.
Live excludes passes taken from restarts.
Plus and minus each use eight different starts, with four kickoffs per team.
An orientation difference here can reflect seed composition.
The earlier validation crossed both ends on the very same two starts.
The last column gives unresolved counts in the order of subtraction.""")
view=[]
for o in order:
    for contrast in comparisons:
        for w in ('short','primary','long','live','plus','minus'):
            v=panel(res,o,'0',w)
            d=v['contrasts'][contrast]
            u=' / '.join(str(v['counts'][a]['unresolved']) for a in contrast.split('-'))
            view.append([o,contrast,dict(short='2 s',primary='4 s',long='6 s').get(w,w)]+
                        [est(d[k]) for k in ('loss','complete','metres')]+[u])
table('Plan|Difference|Window|Loss pp|Completed pp|Net m/min|Unresolved',view)
say("""### Missing evidence and influence

Bounds put every unresolved case on each side at the most favorable or adverse extreme.
They describe missing evidence within the sample and exclude sampling uncertainty.
Omission ranges show the lowest and highest estimate after removing one entire paired start.
The exact extreme seed IDs are in [audit.json](audit.json).""")
table('Plan|Side|Difference|Loss bounds pp|Loss omission pp|Net omission m/min|Open omission m/min',
    [r+[bands(d['lossBounds'])]+[bands(d[k]['omit']) for k in ('loss','metres','openMetres')]
     for r,d in comparisons_for(res,('0','1'))])
say("""### The unopened subset after the link repair

These 12 starts, 9865504 through 9865515, are contained in the planned 16.
They cover 96 minutes.
The first batch was excluded from this diagnostic before continuing the experiment.
See [the repair record](REPAIR.md) and [the totals](strict-table.txt).""")
comparetable(strict,'Loss pp|Completed pp|Net m/min|Open m/min','loss complete metres openMetres',teams=('0','1'))
def decisions(header,keys):
    table('Plan|Input from|'+header,[[o,a]+pick(res['panels'][o]['all']['decisions'][a],keys) for o in order for a in arms])
say("""## Identical private inputs

Each row of this section uses observations generated within one free-running arm, for both teams.
At each commitment the two selectors received the same current private view, learned run estimates, preferences, pitch and value function.
The counts are repeated decisions and options.
They are descriptive and do not add independent starts.
Inputs from reference and turf give a diagnostic on the original policies.
Inputs from forecast and both show the reverse check on states the revised policies actually encounter.
Do not subtract two of these rows to claim the effect of a technique.

### Ideal delivery

An independent, stationary, centered dry strike at the requested swing speed supplies the ground-truth roll for this limited comparison.
An old or new hit means the direct arrival estimate is within 0.25 s on a reachable target.
False times are finite direct estimates when this roll stops short.
Come short counts unavailable direct targets retained with a nearer meeting.
Declined refers to the entire route after that search.
A late meeting either cannot be reached on this roll or beats the projected runner plus 0.2 s to the ball.
This includes the controller's direct fallback.
It does not verify a moving strike or an actual player's arrival.""")
decisions('Options|Reachable|Old hits|New hits|Old false|New false|Come short|Declined|Old late|New late',
          'passOptions reachable oldHits newHits oldImpossible newImpossible cameShort declined oldLate newLate')
say("""### Tactical choices

Moved means a priced meeting shifted by over one micrometre.
Short is up to 13 m from believed ball to aim.
To and from short include switches to or from other actions.
Changed pass covers any change involving a pass, including a changed target.
Either counts choices where at least one selector wanted to pass.
Same moved is an unchanged kick with a changed expected meeting point.""")
decisions('Choices|Either|Changed pass|New pass|Left pass|Changed target|To short|From short|Same moved',
          'choices passEither changedPass toPass fromPass switchedMate toShort fromShort sameMoved')
decisions('Moved|Short options|Short moved|Short declined|Native short|Eligible to fork',
          'moved shortOptions shortMoved shortDeclined issuedShort eligible')
say("""### From plan to ball

Chosen counts pass commitments, active counts those that issued a positive boot command, and struck counts those with a physical pass including follow-up.
Releases counts the individual in-minute strikes, which can be multiple per commitment.
Changed and same moved now refer to the decisions behind those releases.
Recipient first means the intended player was the next foot.
Within 1 m also requires that contact to be close to the native predicted meeting.
Every actual release was linked to a choice.
No prospective selection was replaced.""")
decisions('Chosen|Active|Struck|Releases|Changed|Same moved|Recipient first|Within 1 m|No link',
          'passChoice active struck withinMinute releasedChanged differentMeeting matchedRecipient withinOneMetre unpairedRelease')
say("""Short requests below are actual releases aimed within 13 m on the private estimate.
They can travel farther or shorter.
Short relay and linked require the actual first receipt to meet the 13 m limit as well.
The last column includes losses and unresolved passes.""")
table('Plan|Arm|Short requests struck|Short relay|Linked|No completed reception',
      [[o,a]+pick(audit['shortActions'][o+'/'+a],'short shortNextPass shortTwoPasses shortNotReceived') for o in order for a in arms])
say("""## Validation before confirmation

The stock pair uses 9865000 and 9865001.
The changed opponents reuse 9865200 and 9865201.
Every seed runs both orientations and four arms.
Numbers here are descriptive, with only two independent starts per comparison.
Loss uses the four-second endpoint.
Each row has four first minutes.""")
table('Opponent|Arm|Home lost / releases|Home completed|Home net m/min|Away lost / releases|Away completed|Away net m/min',
      [[o,a]+sum(([str(d['loss'])+' / '+str(d['passes']),d['complete'],f"{d['metres']/4:.2f}"]
                  for d in [panel(dev,o,t)['counts'][a] for t in ('0','1')]),[])
       for o in ('stock','low','equal') for a in arms])
say("""The separate paired substitutions use only the first qualifying changed choice per validation fixture.
A selection must produce the first commanded action within two seconds with the original player, choice tick and action.
The alternative changes one request, then both squads respond normally.
Both includes any two executed choices.
Two passes is the subset where both alternatives were passes.
These rows exclude the separate, execution-selected sensitivity in [CHALLENGE.md](CHALLENGE.md).""")
table('Plan / end|Minutes|Eligible|Tested|Old only|New only|Neither|Both|Two passes',
    [[k]+[v.get(x,0) for x in ('fixtures','eligible','tested','oldOnly','newOnly','neither','both','passes')]
     for k,v in sorted(audit['branch'].items())])
say("""## Independent inspection

The [CSV](passes.csv) covers 2,366 pass strikes from all primary historical, development, validation and confirmation tapes.
Filter file to final-0 through final-3 for the 1,578 confirmation attempts.
File is a relative path and event is the zero-based pass strike index in that file.
Choice and decision are 20 Hz ticks.
Times are in seconds, positions in metres and speeds in metres per second.
Empty event fields have no timed event of that type.
The side field gives the reason when a search ends.
An empty outcome-specific field is inapplicable.
File plus event locates the exact native recording for case.mjs.
The gzip files also include intermediate contacts, requested swings, the first post-impact sample, and the uninterrupted segment at five-tick spacing.
A later impulse before that first frame leaves no uninterrupted sample.
Use the actual event positions and speeds in that case.
No out-of-window action is imputed.
The [audit script](verify-results.py) regenerates the CSV and checks both sets of intervals.
The frozen Python recount is independent of the JavaScript adjudicator.""")
(D/'EVIDENCE.md').write_text('\n'.join(text)+'\n',encoding='ascii')

