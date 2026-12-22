"""Extract the published geometry methods only, never apply a foreign patch to the game."""
from pathlib import Path
import os,json,hashlib,re,sys
E=Path(os.environ['E']); L=Path(os.environ['L']); D=Path(os.environ['D'])
def fetch(group,name):
    text=(E/group/(group+'-increment.patch')).read_text()
    block=text.split('+++ b/research/phase1/'+group+'/'+name+'\n')[1].split('diff --git ')[0]
    assert block.startswith('@@ -0,0 ')
    return ''.join(l[1:] for l in block.splitlines(keepends=True) if l.startswith('+'))
def write(file,s):
    with (L/file).open('x') as f: f.write(s)
if __name__=='__main__':
    s=fetch('encounter','geometry.mjs').split('export function conflict')[0]
    s=s.replace("import { bodyRadius } from '../../../src/small-match/model.ts'\n",'').replace("import { DT, RADIUS } from '../../../src/physics/types.ts'\n",'')
    s=s.replace('const reach = RADIUS + bootRadius\n','').replace('export const epsilon = 1e-9\n','')
    s=re.sub(r'const centre = .*\n','',s)
    write('limits.mjs','// Reused from encounter/geometry.mjs. Only the chord and capsule tests are needed.\n'+s.rstrip()+'\n')
