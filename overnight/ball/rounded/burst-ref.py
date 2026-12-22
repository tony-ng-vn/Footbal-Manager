from pathlib import Path
p=Path(__file__).parent
s=(p/'release.mjs').read_text()
s="import {sample as nearest} from './reference.mjs'\n"+s
i=s.index('      const gap=distance(p,foot)')
j=s.index("      if(phase==='retained'",i)
s=s[:i]+"""      const gap=nearest(p,foot).gap
      const outside=gap>give+1e-10
      const clear=gap>1e-6
"""+s[j:]
s=s.replace('distance(q.position,vecAt(start[i],end[i],u))-(c.normal.z?BR:D)','nearest(q.position,vecAt(start[i],end[i],u)).gap')
(p/'release3d.mjs').write_text(s)
s=(p/'burst-original.mjs').read_text()
s="import {separationObserver as spatial} from './release3d.mjs'\n"+s
s=s.replace('paths=separationObserver(m.observe,64)','flat=separationObserver(m.observe,64),paths=spatial(flat.observe,64)')
s=s.replace(" assert(ground&&m.loads.every(h=>h.z===0&&h.normal.z===0),'planar episodes require a ground tape')"," const maxZ=Math.max(...m.loads.map(h=>h.z))")
s=s.replace('input,ground,at1160','input,ground,maxZ,oldEpisodes:flat.summary(summary.peak),at1160')
s=s.replace("records:paths.records,jumps:paths.jumps","records:paths.records,planarRecords:flat.records,jumps:paths.jumps")
(p/'burst.mjs').write_text(s)
