"""Generate the compact tables directly from the sealed JSON and independently retallied rows."""
from pathlib import Path
import csv,sys,json
out=Path(__file__).resolve().parent
read=lambda name:json.loads((out/name).read_text())
summary=read('totals.json')
groups=['validation','broad','return','open']
raw={g:read(f'frozen/{g}.json') for g in groups}
arms=list(csv.DictReader((out/'arms.csv').open()))
head=[]
def say(s=''):
 head.extend(s.strip().splitlines() if s else [])
 head.append('')
def table(names,rows):
 def line(r):return '| '+' | '.join(str(v) if v!=None else '-' for v in r)+' |'
 head.extend([line(names),line(['---']*len(names))])
 for r in rows:
  assert len(r)==len(names)
  head.append(line(r))
 head.append('')
def pair(g,k):
 z=summary[g]['paired'][k]
 return [g,z['n'],z['current'],z['base'],len(z['gains']),len(z['losses']),round(100*z['net']/z['n'],3)]
say("""# What changed under pressure

The initial comparison uses a private launch by A against a private B, versus a fixed request by A at 0.20 s against the same private B.
Both start with one ball and the same positions and private observation prefix.
The imposed clock only requests a launch.
It cannot override the shared admission check.
The main criterion is a completed, supported A strike which stays out of a reachable B's way on both mirrors.
See [the selection](selection.md), [the complete paired table](paired.csv) and [each differing side](differences.csv).

## Independent starting positions

The denominator is a physical draw.
A draw succeeds only when its two mirrors both pass.
Gain and loss require a difference on the same draw.
Net is in percentage points of the denominator shown.""")
keys=[('main','Primary'),('longer','Longer support'),('valid','Both paths complete'),('sharedOpportunity','Opportunity in both'),('bothReach','Both reach in isolation'),('bothLaunched','Both A commands launch'),('bothLaunchedAndOpportunity','Both launch and opportunity'),('contact','A touches first'),('supported','Supported A first'),('unopposed','Supported A alone'),('passive','Supported A escape vs stride')]
table(['Measure','Block','Draws','Private','Clock','Gains','Losses','Net pp'],
 [[name]+pair(g,k) for k,name in keys for g in groups[:2]])
say("""Primary includes failed or stopped paths with zero credit.
The common complete subset requires both main arms clean on both mirrors.
The next subset also requires that B independently reach the unaltered ball and make the same motor start, including continuing on stride.
The stricter isolation check additionally requires each corresponding isolated A to reach cleanly with the same start.
The two common-launch rows are post-result explanations of the difference.
The unopposed and stride rows have no B opportunity requirement.
The B-only control removes A, so its view can differ.
We require the same motor choice and launch tick for the opportunity label.
No change of B launch between the active and its B-only control occurred in the two pressure blocks.

All four paired gains were motor refusals at tick 4 versus admissions at tick 5.
The three validation draws were 9868500, 9868508 and 9868524.
The wider gain was 9868818.
A's isolated fixed path misses on all eight differing sides by 48.323 to 88.767 mm.
The fixed path of 9868508 also becomes physically unreliable in the duel, so it drops out of the common-clean comparison.
There is one longer-support loss on 9868515 and the wider gain does not sustain longer support.
No paired advantage remains when both A commands launch.
The pressure gate, including a positive common-opportunity net and nonnegative longer-support net, admits a replication only.
The wider margin is a single draw.
The contrast does not isolate a perceptual advantage over an equally admissible clock.

## Conditions and outcomes

Here each row counts individual sides.
Each pressure condition has 64 observations and each response condition has 32.
A first, B first, A escape, B escape and two actors count completed credible paths only.
Escape counts separation even without a genuine opponent opportunity or an intentional strike.
A path with no contact or with an unresolved ending contributes to no conclusion.
A clean launch with no touch by that player is a miss.
LateA and late substitute six ticks of transport delay.
FirstA and firstB instead omit the first four captures.
A near miss by B means no B touch and a positive minimum sphere gap of at most 50 mm on a complete path.
The opportunity and paired credit fields only apply to active and fixed in pressure blocks.""")
for g in groups:
 say('### '+g.capitalize())
 rr=[r for r in arms if r['group']==g]
 table(['Arm','Clean','Invalid','Stop','No conclusion','A first','B first','A escape','B escape','Two actors','B near miss'],
 [[r[k] for k in ('arm','clean','invalid','stop','noConclusion','Afirst','Bfirst','Aescape','Bescape','exchange','nearMissB')] for r in rr])
 def activity(r,p):
  if r[p+'_attempts']=='0':return ['-']*5
  v=r[p+'_firstDeliveryMedian']
  received=round(float(v)*1000) if v else 'none'
  return [received]+[r[p+'_'+k] for k in ['launches','cleanMiss','credit','long']]
 table(['Arm','A sight ms','A launches','A misses','A transfer','A long','B sight ms','B launches','B misses','B transfer','B long'],
 [[r['arm']]+activity(r,'A')+activity(r,'B') for r in rr])
say("""Sight is median time of first delivered observation among players seeing the ball.
The fixed and stride arms still record observations, which cannot change their requests.
The near, away and rotated cases keep B's initial root fixed.
The away condition has no sight for B on either block.
The inward and outward controls change the same starting separation to an approach and a departure in the lateral direction.

## Who intervened

The registered intervention requires full equality of A's pose and pre-commitment decisions, clean active and stride paths and a B touch absent or differently timed on stride.
The intervention need not be the first touch.
The count of held launches is stricter than equal choices that include declines.
In both pressure blocks A retained its whole pose and decision record on all 64 sides between active and stride.""")
table(['Block','Same A poses','Held A launches','Interventions','With A launched','B first gained','B first lost'],
 [[g]+[raw[g]['choice'][k] for k in ['heldAll','heldLaunch','interventions','intervenedLaunch','Bgain','Bloss']] for g in groups[:2]])
say("""The broad sample has six interventions but none against a launched A in the paired comparison.
These are real touches with a weaker interpretation.
In validation, B on the active arm touched first on 16 clean sides.
Deferring B's first frame or adding six ticks of transport reduces that to zero, even though some delayed commands launch.
Moving A's first capture to tick 4 reduces A's clean first touches from 44 to 28.
Changing A's transport instead to six ticks reduces them to 10.
These comparisons measure the effect of delivery and available motion.
No learning is involved.

## Responsive choices

The new facing-runner trials are independent of the pressure gate.
The first set uses a scheduled camera opening, with no feedback about the actual initial touch.
The second starts with both cameras open and a very early incidental deflection.
The open group requires a pre-contact image and subsequent evidence.
The first contact there is not an intentional transfer.
Both groups require a subsequent active toe action, at least two post-contact observations by the choice, a different contact from stride and no go when B acts alone.
Clean response controls matter because an invalid stride cannot establish a counterfactual.
An ordinary passive contact is never itself a response.""")
table(['Block','View or choice','Sides','Paired draws'],[[g,k,raw[g]['choice'][k]['sides'],raw[g]['choice'][k]['pairs']]
 for g,ks in [('return',['changed','responds','both','long']),('open',['early','causal','credit','long'])] for k in ks])
say("""Return has 12 B launches, all at tick 13, and 10 clean two-actor paths.
Eight clean B actions followed fresh evidence, with three satisfying all of the counterfactual comparisons.
Two sides pass sustained support for both actors.
All 32 B-alone paths decline.
The first frame at tick 13 or the extra delivery tick eliminates launches, but stride still touches on five complete sides in those arms.
In the open group all 32 sides receive an early observation.
There are 15 later B contacts, of which seven are genuine later launches with credit.
Twelve later contacts also occur in the no-swing and blind controls.
No active pressure path contains a post-deflection decision leading to a later strike.
The nearby exchange happens after the two initial decisions.
The [external deadline test](VIEWER.md) explains why the delayed pair says nothing about a human reaction threshold.

## Credibility and support

This table pools matched conditions only to audit work and failure rates.
The rows are correlated and do not increase the number of independent starts.
Each unresolved path appears once with its earliest reason in [the failure record](failures.csv).
Additional columns keep the original chord, first 2 mm crossing, limb risk and any stop independently.""")
table(['Block','Paths','Complete','Missed residual','Ball and limb','Body stops','Raw impulses','Clean impulses','Repeat raw','Repeat clean','No conclusion'],
 [[g,z['n'],z['clean'],z['causes'].get('missed residual entry',0),z['causes'].get('ball and limb bounds',0),z['stops'],z['raw'],z['cleanHits'],z['rawRepeat'],z['cleanRepeat'],z['noConclusion']] for g,z in summary.items()])
say("""The 14 stops all come from conservative limb envelopes.
None of the registered paths ended at a simultaneous entry, boot conflict or root crossing.
Constructed tests exercise those categories, and the close preliminary controls include unsupported symmetries.
Of 2,528 paths, 2,272 complete, 242 are invalid and 14 stop.
The 795 without a conclusion include 539 clean no-contact paths.
The articulated ball veto alone removes 65 formerly complete paths.
There are 82 ball and limb bounds warnings, of which 74 are the first failure.
The full chord reaches 2 mm of overlap in 64 paths, while 78 raw applied events exceed 2 mm of absolute gap error and 100 have zero fractional time.
A repeat means a player touches again in the same run.
A rapid event means adjacent contacts within 100 ms, including different players.
There are 230 rapid runs before exclusion and 114 among complete runs.
There are 211 clean exchanges involving both actors, and 23 instances of a later launched toe action after new evidence across all conditions, including repeated controls.
The [surface classification](residuals.csv) identifies 162 missed returns to the same landmark and six entries on the opposing runner in the frozen arms.
All six opposing entries are different conditions or mirrors of 9868816.
The additional sensitivity rows in that file stay outside the registered count.

The 4,544 player attempts have 2,258 requests, 2,124 admissions, 134 refusals, 2,284 declines including no-swing controls and two stops before a decision.
There are 305 launched misses on complete runs.
A raw miss after an invalid cutoff has no credit and stays out of that miss count.
Of 1,964 clean applied events, 1,439 pass immediate support and 525 fail.
Of these events, 1,015 pass the longer screen and 128 have insufficient history for that screen.
A total of 306 launched players lack through-contact support at their first contact on otherwise complete paths.
These contacts include incidental contacts and do not all arise during an active kick.
There are 1,134 qualifying transfer events, but only 1,132 player attempts earn transfer on their own first contact.
The long screen passes for 767 credited events.
The [player rows](attempts.csv.gz), [impact rows](contacts.csv.gz) and [arm totals](arms.csv) retain both definitions.

## Movement cost

The first screen follows the same material vertex within 3 mm of the turf with at most 5 mm horizontal span on the two samples bracketing impact.
The second keeps the same anchor and tests eight samples from k-3 through k+4 spanning 58.333 ms.
Marker motion during a rolling plant is a separate diagnostic and can greatly exceed the same-vertex span.
A missing vertex in the longer span fails that test if enough history exists.
The following distributions are over qualifying transfer events in all arms with a measurable value.
Braking uses each credited player's first contact.""")
z=summary['overall']
table(['Quantity','N','Minimum','Median','Maximum'],[[name,z[k]['n']]+[f"{z[k][v]:.4f}" for v in ['min','median','max']]
 for k,name in [('material','Same vertex through impact, mm'),('longDrift','Same vertex over longer span, mm'),('near','Near toe or heel drift, mm'),('toe','Whole-plant toe drift, mm'),('heel','Whole-plant heel drift, mm'),('marker','Endpoint chord marker disagreement, mm'),('brake','Exit toe braking, m/s^2')]])
say("""Every credited player attempt exceeds the 130 m/s^2 exit braking warning.
This includes all 44 side-specific primary clearances, which range from 140.778 to 177.735 m/s^2.
The value is a finite difference of toe velocity during the frozen exit window.
It cannot establish force, fatigue, balance or injury risk.
A credit establishes only the specified kinematic screen.

The [post-evaluation skin check](skin-audit.json) replays every primary clearance and verifies its trajectory fingerprint.
All 21,208 opponent boot pieces retain more than 141.4 mm of conservative clearance for a skin interpolated between the two actual endpoint poses.
The bound covers the original bind vertices using the maximum weighted bone radius, half the distance between Foot and ToeBase, the 0.11 m ball radius and a 0.05 mm numerical allowance.
The visible striking boot is a different issue.
At the exact proxy impact, 32 skinned boots have a gap above 2 mm and eight penetrate by more than 2 mm.
Only four are within 2 mm.
The range is -6.813 to +16.277 mm.
The frozen proxy itself has a worst absolute gap below 0.009 mm on those same hits.
No position, time, scoring threshold or outcome was changed after this audit.
This additional check cannot certify arbitrary interpolated animation, contact loading or the rest of the body.""")
text='\n'.join(head)
path=out/'MEASUREMENTS.md'
if '--check' in sys.argv:assert path.read_text()==text
else:path.write_text(text,encoding='ascii')
print(len(head),'lines')
