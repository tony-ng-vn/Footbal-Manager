from pathlib import Path
d=Path(__file__).parent
s=(d/'ceiling.mjs').read_text()
s=s[:s.index('for(const style')] + """for(const style of ['centred','moving'])for(const angle of [0,.03,.08,.14])for(const speed of [2,4,6,8])for(const gapMM of [2,6,12,22]){
  const b=ball(v(style==='moving'?-1.5*speed:0))
  b.position.z=.005
  const axial=D+gapMM/1000,c=Math.cos(angle),sn=Math.sin(angle)
  const feet=[f(-D,0,0,speed),f(axial*c,axial*sn,0,-speed*c,-speed*sn,Math.PI+angle,'B')]
""" + s[s.index('  const args=setup'):]
s=s.replace('{style,speed,gapMM','{style,speed,gapMM,angle').replace("['centred','moving','third']","['centred','moving']")
(d/'oblique.mjs').write_text(s)
(d/'oblique').write_text((d/'ceiling').read_text().replace('ceiling','oblique'))
