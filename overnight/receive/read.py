import json,sys
from pathlib import Path
def load(filename):
 return json.loads(Path(__file__).with_name(filename+'.json').read_text())
def show(x):
 for key,g in x['groups'].items():
  if '/' in key and key.split('/')[0] not in ('close','early','eleven','three'):continue
  print(key,'n',g['attempts'],'gain/loss',g['chains']['gained'],g['chains']['lost'],' '.join(k+' '+str(round(g['base'][k],3))+'/'+str(round(g['test'][k],3)) for k in ('chains','strong','contacts','seconds','contested','travel','holds','runnerSpeed','delay') if k in g['base'] and k in g['test']))
 for r in x.get('rows',[]):
  if r['team']!=0 or (r['panel']!='close' and r['panel']!='early'):continue
  a,b=r['base'],r['test']
  if (r['seed']==9862003 and r.get('angle')==-1) or a['chain']!=b['chain']:
   print(r['seed'],r.get('angle'),r['panel'],a['outcome'],'to',b['outcome'],' '.join(k+' '+str(round(a.get(k,-1),2))+'/'+str(round(b.get(k,-1),2)) for k in ('runnerSpeed','holds','delay')),a.get('second',{}).get('action'),b.get('second',{}).get('action'))
if __name__=='__main__':
 for name in sys.argv[1:]:show(load(name))
